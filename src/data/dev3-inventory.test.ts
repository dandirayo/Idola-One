// Development 3H — Inventory, Conversion, Opname, Reconciliation & Zero-Regression Tests (Section 35–38)
// Menggunakan data sintetis terisolasi; tanpa backend/database produksi.

import { describe, expect, it } from 'vitest'
import { encodeDocumentEscPos } from '@/lib/escpos'
import { balance } from '@/lib/finance'
import {
  convertToBaseUnit,
  inventoryCsv,
  movementsCsv,
  reconcileInventoryItem,
  roundStockQty,
  stockHealth,
  summarizeInventoryByUnit,
} from '@/lib/inventory'
import { addInventoryItem, updateInventoryItem } from './admin'
import { hydrateState } from './persist'
import { serviceByName } from './seed-services'
import {
  addPayment,
  adjustStock,
  buyStock,
  consumeStock,
  createOrder,
  getState,
  reverseStockMovement,
  setInventoryItemActive,
  submitStockOpname,
} from './store'

const itemOf = (id: string) => getState().inventory.find((i) => i.id === id)!

describe('Development 3 — Smart Inventory & Unit Conversion (Section 18, 20, 35)', () => {
  it('konversi satuan presisi (liter->ml, kg->gram, pack->pcs) dan perubahan faktor tidak mengubah histori lama', () => {
    expect(convertToBaseUnit(1, 5000)).toBe(5000) // 1 jeriken 5L -> 5000 ml
    expect(convertToBaseUnit(1, 10000)).toBe(10000) // 1 karung 10kg -> 10000 gram
    expect(convertToBaseUnit(1, 100)).toBe(100) // 1 pack -> 100 pcs
    expect(roundStockQty(0.1 + 0.2)).toBe(0.3)

    const id = addInventoryItem('Detergen Cair Uji', 'ml', 1000, {
      category: 'Bahan Cuci',
      purchaseUnit: 'jeriken',
      conversionFactor: 5000,
    })

    // Beli 1 jeriken = +5000 ml, pakai 125 ml -> 4875 ml
    const cashBefore = balance(getState().cash)
    buyStock(id, 1, 85000, 'cash', 'Supplier A', { usePurchaseUnit: true, idempotencyKey: 'buy-det-1' })
    // Double submit dengan kunci sama -> 1 mutasi & 1 kas keluar saja!
    buyStock(id, 1, 85000, 'cash', 'Supplier A', { usePurchaseUnit: true, idempotencyKey: 'buy-det-1' })
    expect(itemOf(id).stock).toBe(5000)
    expect(balance(getState().cash)).toBe(cashBefore - 85000)

    const mvBuy = getState().movements.find((m) => m.itemId === id && m.type === 'IN')!
    expect(mvBuy.inputQty).toBe(1)
    expect(mvBuy.inputUnit).toBe('jeriken')
    expect(mvBuy.conversionFactor).toBe(5000)

    consumeStock(id, 125, 'Cuci pagi', { reason: 'usage', idempotencyKey: 'use-det-1' })
    consumeStock(id, 125, 'Cuci pagi', { reason: 'usage', idempotencyKey: 'use-det-1' })
    expect(itemOf(id).stock).toBe(4875)

    // Ubah faktor konversi menjadi 4000 ml -> histori lama tetap mencatat 5000!
    updateInventoryItem(id, 'Detergen Cair Uji', 'ml', 1000, {
      category: 'Bahan Cuci',
      purchaseUnit: 'jeriken',
      conversionFactor: 4000,
    })
    const histMv = getState().movements.find((m) => m.id === mvBuy.id)!
    expect(histMv.qty).toBe(5000)
    expect(histMv.conversionFactor).toBe(5000)
  })

  it('fixture rekonsiliasi Section 20: 5000 + 10000 - 125 - 250 - 25 + 100 = 14.700 ml (balanced)', () => {
    const id = addInventoryItem('Detergen Rekon Uji', 'ml', 2000, {
      category: 'Bahan Cuci',
      purchaseUnit: 'jeriken',
      conversionFactor: 5000,
    })
    adjustStock(id, 5000, 'Saldo awal')
    buyStock(id, 2, 160000, 'transfer', 'Restock', { usePurchaseUnit: true }) // +10000 ml
    consumeStock(id, 125, 'Pemakaian 1', { reason: 'usage' })
    consumeStock(id, 250, 'Pemakaian 2', { reason: 'usage' })
    consumeStock(id, 25, 'Tumpah', { reason: 'waste' })
    adjustStock(id, 100, 'Koreksi fisik')

    expect(itemOf(id).stock).toBe(14700)
    const rec = reconcileInventoryItem(itemOf(id), getState().movements, 0)
    expect(rec.expectedBalance).toBe(14700)
    expect(rec.actualStock).toBe(14700)
    expect(rec.discrepancy).toBe(0)
    expect(rec.balanced).toBe(true)
  })

  it('stock opname menghitung selisih benar, idempotent, wajib alasan, dan menolak konflik saat ada mutasi bersamaan', () => {
    const det = addInventoryItem('Opname Detergen', 'ml', 500)
    const pew = addInventoryItem('Opname Pewangi', 'ml', 500)
    const pls = addInventoryItem('Opname Plastik', 'pcs', 20)
    adjustStock(det, 5000, 'Awal')
    adjustStock(pew, 3000, 'Awal')
    adjustStock(pls, 100, 'Awal')

    // Simulasi konflik: stok plastik berkurang setelah snapshot diambil
    expect(() =>
      submitStockOpname([
        { itemId: pls, physicalQty: 98, expectedSystemStock: 105, reason: 'Opname mingguan' },
      ]),
    ).toThrow(/berubah selama opname/)

    // Opname valid dengan snapshot cocok
    const opKey = 'opn-key-1'
    const res = submitStockOpname(
      [
        { itemId: det, physicalQty: 4800, expectedSystemStock: 5000, reason: 'Opname akhir pekan' },
        { itemId: pew, physicalQty: 3100, expectedSystemStock: 3000, reason: 'Opname akhir pekan' },
        { itemId: pls, physicalQty: 98, expectedSystemStock: 100, reason: 'Opname akhir pekan' },
      ],
      { idempotencyKey: opKey },
    )
    expect(res.adjustedCount).toBe(3)
    expect(itemOf(det).stock).toBe(4800)
    expect(itemOf(pew).stock).toBe(3100)
    expect(itemOf(pls).stock).toBe(98)

    // Approval / submit opname dua kali dengan kunci sama -> 0 adjustment ganda
    const dup = submitStockOpname(
      [{ itemId: det, physicalQty: 4800, reason: 'Opname akhir pekan' }],
      { idempotencyKey: opKey },
    )
    expect(dup.adjustedCount).toBe(0)
    expect(itemOf(det).stock).toBe(4800)
  })

  it('reversal immutable mengoreksi saldo tepat satu kali dan menolak pembalikan ganda', () => {
    const id = addInventoryItem('Pewangi Rev Uji', 'ml', 500)
    adjustStock(id, 2000, 'Awal')
    consumeStock(id, 500, 'Salah input', { reason: 'usage' })
    expect(itemOf(id).stock).toBe(1500)

    const wrongMv = getState().movements.find((m) => m.itemId === id && m.type === 'OUT')!
    const rev = reverseStockMovement(wrongMv.id, 'Salah ketik jumlah pemakaian')
    expect(rev.reason).toBe('reversal')
    expect(rev.referenceId).toBe(wrongMv.id)
    expect(itemOf(id).stock).toBe(2000)

    // Tidak bisa membalik mutasi yang sama dua kali
    expect(() => reverseStockMovement(wrongMv.id, 'Coba balik lagi')).toThrow(/sudah pernah dibalik/)
    // Histori asli tetap ada
    expect(getState().movements.some((m) => m.id === wrongMv.id)).toBe(true)
  })

  it('nonaktifkan barang menjaga histori, menolak mutasi baru, 5 status kesehatan, dan ringkasan tidak mencampur satuan', () => {
    const id = addInventoryItem('Plastik Nonaktif Uji', 'pcs', 50)
    adjustStock(id, 50, 'Awal')
    expect(stockHealth(itemOf(id))).toBe('low')

    consumeStock(id, 30, 'Pakai')
    expect(stockHealth(itemOf(id))).toBe('critical') // 20 <= 25

    consumeStock(id, 20, 'Habis')
    expect(stockHealth(itemOf(id))).toBe('out')

    setInventoryItemActive(id, false)
    expect(stockHealth(itemOf(id))).toBe('inactive')
    expect(() => consumeStock(id, 1, 'Coba pakai')).toThrow(/nonaktif/)
    expect(getState().movements.some((m) => m.itemId === id)).toBe(true)

    // Ringkasan per satuan memisahkan satuan berbeda
    const byUnit = summarizeInventoryByUnit(getState().inventory)
    expect(byUnit.some((u) => u.unit.toLowerCase() === 'pcs')).toBe(true)
    expect(byUnit.some((u) => u.unit.toLowerCase() === 'liter')).toBe(true)

    // CSV aman
    expect(inventoryCsv(getState().inventory).split('\r\n')[0]).toContain('Nama Barang,Kategori,Stok')
    expect(movementsCsv(getState().movements, getState().inventory).split('\r\n')[0]).toContain('Waktu,Barang,Tipe')
  })

  it('transaksi pesanan, DP, pelunasan, cetak nota & cetak ulang TIDAK mengurangi atau mengubah stok (auto-deduction OFF)', () => {
    const stockSnap = JSON.stringify(getState().inventory)
    const moveCount = getState().movements.length

    const order = createOrder({
      customerId: 'c1',
      items: [{ serviceId: serviceByName('Cuci Setrika Reguler').id, name: 'Cuci Setrika Reguler', unit: 'kg', qty: 4, price: 8000 }],
      skipMinKg: false,
      note: 'Uji tanpa auto deduct',
      initialPayment: { amount: 15000, method: 'cash' },
    })
    addPayment(order.id, 17000, 'qris')
    encodeDocumentEscPos('receipt', order, getState().shop)
    encodeDocumentEscPos('receipt', order, getState().shop)

    expect(JSON.stringify(getState().inventory)).toBe(stockSnap)
    expect(getState().movements.length).toBe(moveCount)
  })

  it('kompatibilitas data stok historis tanpa kategori/konversi/active (Section 37)', () => {
    const seed = getState()
    const raw = JSON.stringify({
      version: 2,
      state: {
        inventory: [{ id: 'i-old', name: 'Sabun Lama', unit: 'kg', stock: 5, min: 2 }],
        movements: [{ id: 'm-old', itemId: 'i-old', type: 'IN', qty: 5, note: null, at: '2025-12-01T00:00:00.000Z' }],
      },
    })
    const hydrated = hydrateState(raw, seed)
    expect(hydrated.inventory[0]).toMatchObject({ id: 'i-old', name: 'Sabun Lama', stock: 5, active: true })
    expect(hydrated.movements[0]).toMatchObject({ id: 'm-old', note: '' })
  })
})
