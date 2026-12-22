// Development 4L & 4N — Large-Data Performance, PWA Manifest & Cross-Module Regression Tests
// Menguji skalabilitas pada fixture sintetis besar (5.000–10.000 record) secara terisolasi.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { summarizeAttendance } from '@/lib/attendance-summary'
import { computeKpis } from '@/lib/dashboard'
import { balance, summarize, type CashEntry } from '@/lib/finance'
import { reconcileInventoryItem } from '@/lib/inventory'
import { orderReport, paymentReport, type ReportOrder } from '@/lib/reports'
import { matches } from '@/lib/search'
import type { AttendanceRecord, Employee, InventoryItem, StockMovement } from './store'

describe('Development 4 — Large-Data Performance Benchmarks (Section 46)', () => {
  it('pencarian 5.000 pelanggan sintetis selesai < 200 ms', () => {
    const customers = Array.from({ length: 5000 }, (_, i) => ({
      name: `Pelanggan Sintetis ${i + 1}`,
      phone: `0812${String(10000000 + i).slice(-8)}`,
    }))
    const t0 = performance.now()
    const found = customers.filter((c) => matches('4999', [c.name], [c.phone]))
    const elapsed = performance.now() - t0
    expect(found.length).toBeGreaterThanOrEqual(1)
    expect(elapsed).toBeLessThan(200)
  })

  it('agregasi 10.000 pesanan & 10.000 baris kas (KPI + OrderReport + PaymentReport + Balance) selesai < 500 ms', () => {
    const baseTime = new Date(2026, 10, 15, 9, 0).getTime()
    const orders: ReportOrder[] = Array.from({ length: 10_000 }, (_, i) => {
      const at = new Date(baseTime + i * 60_000).toISOString()
      const cancelled = i % 25 === 0
      return {
        number: `IDL-20261115-${String(i + 1).padStart(5, '0')}`,
        customerName: `Pelanggan ${i}`,
        createdAt: at,
        status: cancelled ? 'cancelled' : i % 3 === 0 ? 'picked_up' : 'received',
        total: 30000,
        paid: cancelled ? 0 : i % 2 === 0 ? 30000 : 15000,
        items: [{ name: 'Cuci Setrika Reguler', unit: 'kg', qty: 3.5, price: 8000 }],
        payments: cancelled ? [] : [{ id: `p${i}`, amount: i % 2 === 0 ? 30000 : 15000, method: 'cash', at }],
      }
    })
    const cash: CashEntry[] = Array.from({ length: 10_000 }, (_, i) => ({
      id: `c${i}`,
      at: new Date(baseTime + i * 60_000).toISOString(),
      direction: i % 5 === 0 ? 'out' : 'in',
      amount: i % 5 === 0 ? 10000 : 20000,
      method: 'cash',
      category: i % 5 === 0 ? 'Operasional' : 'Pembayaran',
      description: `Tx ${i}`,
    }))

    const range = { from: new Date(2026, 10, 1), to: new Date(2026, 11, 1) }
    const t0 = performance.now()
    const kpi = computeKpis(orders, cash, [], new Date(2026, 10, 15, 12, 0))
    const rep = orderReport(orders, range)
    const pay = paymentReport(orders, range)
    const bal = balance(cash)
    const sum = summarize(cash)
    const elapsed = performance.now() - t0

    expect(rep.count).toBe(9600) // 10.000 - 400 cancelled
    expect(pay.count).toBe(9600)
    expect(kpi.unpaidCount).toBeGreaterThan(0)
    expect(bal).toBe(sum.in - sum.out)
    expect(elapsed).toBeLessThan(500)
  })

  it('rekap 5.000 absensi & rekonsiliasi 10.000 mutasi stok selesai < 400 ms', () => {
    const employees: Employee[] = Array.from({ length: 20 }, (_, i) => ({
      id: `em${i}`,
      name: `Staf ${i}`,
      position: 'Cuci',
      weeklySalary: 300000,
      active: true,
    }))
    const baseMs = new Date(2026, 5, 1, 8, 0).getTime()
    const records: AttendanceRecord[] = Array.from({ length: 5000 }, (_, i) => ({
      id: `at${i}`,
      employeeId: `em${i % 20}`,
      date: '2026-06-01',
      checkIn: new Date(baseMs + i * 60_000).toISOString(),
      checkOut: new Date(baseMs + i * 60_000 + 8 * 3_600_000).toISOString(),
      lateMinutes: i % 7 === 0 ? 15 : 0,
      source: 'selfie',
      note: '',
    }))
    const item: InventoryItem = { id: 'i-perf', name: 'Detergen Perf', unit: 'ml', stock: 100_000, min: 5000, active: true }
    const moves: StockMovement[] = Array.from({ length: 10_000 }, (_, i) => ({
      id: `m${i}`,
      itemId: 'i-perf',
      type: i % 2 === 0 ? 'IN' : 'OUT',
      qty: i % 2 === 0 ? 30 : 10,
      note: '',
      at: '2026-06-01T08:00:00.000Z',
    }))

    const t0 = performance.now()
    const attSum = summarizeAttendance(
      records,
      employees,
      [],
      [],
      { from: new Date(2026, 0, 1), to: new Date(2027, 0, 1) },
      new Date(2026, 5, 2, 10, 0),
    )
    const rec = reconcileInventoryItem(item, moves, 0)
    const elapsed = performance.now() - t0

    expect(attSum.presentCount).toBe(5000)
    expect(rec.expectedBalance).toBe(100_000)
    expect(rec.balanced).toBe(true)
    expect(elapsed).toBeLessThan(400)
  })
})

describe('Development 4 — PWA Manifest & Accessibility Token Verification', () => {
  it('public/manifest.webmanifest valid JSON dengan metadata installability lengkap', () => {
    const raw = readFileSync(resolve(process.cwd(), 'public/manifest.webmanifest'), 'utf8')
    const manifest = JSON.parse(raw) as Record<string, unknown>
    expect(manifest.name).toBe('Idola One')
    expect(manifest.display).toBe('standalone')
    expect(manifest.start_url).toBe('./')
    expect(manifest.scope).toBe('./')
    expect(manifest.theme_color).toBe('#1e1e2d')
    expect(Array.isArray(manifest.icons)).toBe(true)
  })
})
