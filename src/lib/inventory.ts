// Domain stok presisi: konversi satuan, status kondisi 5 level, rekonsiliasi ledger non-destruktif,
// ringkasan per satuan (tidak pernah mencampur satuan berbeda), dan ekspor CSV aman.

import { toCsv } from '@/lib/reports'
import type { InventoryItem, StockMovement } from '@/data/store'

export type StockHealthStatus = 'inactive' | 'out' | 'critical' | 'low' | 'ok'

export type StockMovementReason =
  | 'purchase'
  | 'usage'
  | 'waste'
  | 'damaged'
  | 'opname'
  | 'reversal'
  | 'adjustment'

export const STOCK_CATEGORIES = ['Bahan Cuci', 'Kemasan', 'Perlengkapan', 'Bahan Baku'] as const

export const stockHealthLabel: Record<StockHealthStatus, string> = {
  inactive: 'Nonaktif',
  out: 'Habis',
  critical: 'Kritis',
  low: 'Menipis',
  ok: 'Aman',
}

export const movementReasonLabel: Record<StockMovementReason, string> = {
  purchase: 'Pembelian',
  usage: 'Pemakaian operasional',
  waste: 'Terbuang / tumpah',
  damaged: 'Barang rusak',
  opname: 'Stock opname',
  reversal: 'Pembalikan',
  adjustment: 'Penyesuaian',
}

/** Membulatkan qty ke presisi 4 desimal agar bebas galat floating-point IEEE-754 (misal 0.1 + 0.2 = 0.3). */
export function roundStockQty(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.round((value + Number.EPSILON) * 10_000) / 10_000
}

/** Memvalidasi faktor konversi satuan beli -> satuan dasar (harus > 0 dan terhingga). */
export function validateConversion(purchaseUnit?: string, conversionFactor?: number): {
  purchaseUnit?: string
  conversionFactor?: number
} {
  const unit = purchaseUnit?.trim()
  if (!unit && (conversionFactor === undefined || conversionFactor === null)) {
    return {}
  }
  if (!unit) throw new Error('Isi nama satuan pembelian bila memakai faktor konversi.')
  if (conversionFactor === undefined || !Number.isFinite(conversionFactor) || conversionFactor <= 0) {
    throw new Error('Faktor konversi harus angka lebih dari nol.')
  }
  return { purchaseUnit: unit, conversionFactor: roundStockQty(conversionFactor) }
}

/** Mengonversi jumlah dari satuan pembelian ke satuan dasar dengan presisi tetap. */
export function convertToBaseUnit(inputQty: number, conversionFactor: number): number {
  if (!Number.isFinite(inputQty) || inputQty <= 0) throw new Error('Jumlah harus lebih dari nol.')
  if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
    throw new Error('Faktor konversi tidak valid.')
  }
  return roundStockQty(inputQty * conversionFactor)
}

/** Klasifikasi 5 level kondisi stok tanpa mengubah nilai stok. */
export function stockHealth(item: Pick<InventoryItem, 'stock' | 'min' | 'active'>): StockHealthStatus {
  if (item.active === false) return 'inactive'
  if (item.stock <= 0) return 'out'
  if (item.min > 0 && item.stock <= item.min * 0.5) return 'critical'
  if (item.stock <= item.min) return 'low'
  return 'ok'
}

export interface StockReconciliationRow {
  itemId: string
  itemName: string
  unit: string
  openingStock: number
  totalIn: number
  totalOut: number
  totalAdj: number
  expectedBalance: number
  actualStock: number
  discrepancy: number
  balanced: boolean
}

/**
 * Menghitung rekonsiliasi saldo ledger secara non-destruktif (read-only):
 * Expected = openingStock + sum(IN) - sum(OUT) + sum(ADJ).
 * Tidak pernah mengubah saldo secara otomatis.
 */
export function reconcileInventoryItem(
  item: InventoryItem,
  movements: StockMovement[],
  openingStock = 0,
): StockReconciliationRow {
  const related = movements.filter((m) => m.itemId === item.id)
  let totalIn = 0
  let totalOut = 0
  let totalAdj = 0
  for (const m of related) {
    if (m.type === 'IN') totalIn = roundStockQty(totalIn + m.qty)
    else if (m.type === 'OUT') totalOut = roundStockQty(totalOut + m.qty)
    else totalAdj = roundStockQty(totalAdj + m.qty)
  }
  const expectedBalance = roundStockQty(openingStock + totalIn - totalOut + totalAdj)
  const actualStock = roundStockQty(item.stock)
  const discrepancy = roundStockQty(actualStock - expectedBalance)
  return {
    itemId: item.id,
    itemName: item.name,
    unit: item.unit,
    openingStock,
    totalIn,
    totalOut,
    totalAdj,
    expectedBalance,
    actualStock,
    discrepancy,
    balanced: Math.abs(discrepancy) < 1e-6,
  }
}

export interface UnitStockSummary {
  unit: string
  itemCount: number
  totalStock: number
}

/**
 * Merangkum stok per satuan yang kompatibel saja — TIDAK pernah menjumlahkan satuan berbeda
 * (misal 5 liter + 100 pcs tidak pernah digabung menjadi 105).
 */
export function summarizeInventoryByUnit(items: InventoryItem[]): UnitStockSummary[] {
  const map = new Map<string, UnitStockSummary>()
  for (const item of items) {
    if (item.active === false) continue
    const key = item.unit.trim().toLowerCase()
    const row = map.get(key) ?? { unit: item.unit, itemCount: 0, totalStock: 0 }
    row.itemCount += 1
    row.totalStock = roundStockQty(row.totalStock + item.stock)
    map.set(key, row)
  }
  return [...map.values()].sort((a, b) => a.unit.localeCompare(b.unit))
}

export function inventoryCsv(items: InventoryItem[]): string {
  const header = ['Nama Barang', 'Kategori', 'Stok', 'Satuan Dasar', 'Minimum', 'Satuan Beli', 'Konversi', 'Kondisi', 'Status']
  const rows = items.map((i) => [
    i.name,
    i.category ?? '',
    roundStockQty(i.stock),
    i.unit,
    i.min,
    i.purchaseUnit ?? '',
    i.conversionFactor ?? '',
    stockHealthLabel[stockHealth(i)],
    i.active === false ? 'Nonaktif' : 'Aktif',
  ])
  return toCsv([header, ...rows])
}

export function movementsCsv(movements: StockMovement[], items: InventoryItem[]): string {
  const nameOf = (id: string) => items.find((i) => i.id === id)?.name ?? id
  const unitOf = (id: string) => items.find((i) => i.id === id)?.unit ?? ''
  const header = ['Waktu', 'Barang', 'Tipe', 'Alasan', 'Jumlah Dasar', 'Satuan Dasar', 'Input Awal', 'Catatan']
  const rows = movements.map((m) => [
    m.at,
    nameOf(m.itemId),
    m.type,
    m.reason ? movementReasonLabel[m.reason] : m.type,
    roundStockQty(m.qty),
    unitOf(m.itemId),
    m.inputQty && m.inputUnit ? `${m.inputQty} ${m.inputUnit}` : '',
    m.note,
  ])
  return toCsv([header, ...rows])
}
