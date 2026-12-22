import { describe, expect, it } from 'vitest'
import { canOpen } from '@/lib/access'
import { classifyAttendanceRecord } from '@/lib/attendance-summary'
import { encodeDocumentEscPos } from '@/lib/escpos'
import { balance, OPENING_CATEGORY, summarize, type CashEntry } from '@/lib/finance'
import { orderTotal, paymentStatus } from '@/lib/orders'
import { PrinterError, PrintJobManager, type PrintTransportAdapter } from '@/lib/printer'
import { assertAuthorizedScope, IdempotencyRegistry, type AuthPrincipal } from '@/lib/security'
import { workDurationMinutes } from '@/lib/shifts'
import { addInventoryItem } from './admin'
import { checkIn, checkOut, correctAttendance } from './attendance'
import { backupJson, createBackupWithManifest, reconcileStates, restoreBackup, verifyBackupIntegrity } from './backup'
import { hydrateState } from './persist'
import {
  addCustomer,
  addEmployee,
  addExpense,
  addPayment,
  adjustStock,
  buyStock,
  consumeStock,
  createOrder,
  getState,
  setOrderStatus,
  setServiceActive,
  submitStockOpname,
  updateService,
} from './store'

const SYNTH_SELFIE = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='

describe('Development 6 — Route & Role Coverage Matrix (Section 10)', () => {
  it('memverifikasi seluruh rute utama terhadap 4 kombinasi role:kind', () => {
    const ownerLaundryRoutes = [
      '/dashboard', '/orders', '/orders/new', '/orders/o1', '/customers', '/customers/c1',
      '/services', '/inventory', '/cashbook', '/reports', '/requests/review', '/employees',
      '/shifts', '/attendance', '/payroll', '/projects', '/audit', '/trash', '/backup',
      '/businesses/manage', '/settings/shop', '/notifications', '/profile',
    ]
    for (const r of ownerLaundryRoutes) {
      expect(canOpen(r, 'owner', 'laundry'), `owner:laundry -> ${r}`).toBe(true)
    }
    for (const r of ['/attendance/me', '/shifts/me', '/requests/me', '/requests/new']) {
      expect(canOpen(r, 'owner', 'laundry'), `owner denied ${r}`).toBe(false)
      expect(canOpen(r, 'employee', 'laundry'), `employee allowed ${r}`).toBe(true)
    }
    for (const r of ['/cashbook', '/reports', '/audit', '/trash', '/backup', '/payroll', '/employees', '/settings/shop']) {
      expect(canOpen(r, 'employee', 'laundry'), `employee denied ${r}`).toBe(false)
    }
    expect(canOpen('/pos', 'owner', 'beverage')).toBe(true)
    expect(canOpen('/pos/cashier', 'employee', 'beverage')).toBe(true)
    expect(canOpen('/orders', 'owner', 'beverage')).toBe(false)
    expect(canOpen('/cashbook', 'employee', 'beverage')).toBe(false)
  })
})

describe('Development 6 — Independent Transaction Calculation & Immutability (Section 13)', () => {
  it('memverifikasi perhitungan kiloan, desimal, min 3kg, skipMinKg, campuran, penolakan negatif & imutabilitas harga historis', () => {
    const snap = backupJson()
    const st = getState()
    const customer = st.customers[0]
    const kiloSvc = st.services.find((s) => s.unit === 'kg' && s.active)!
    const pcsSvc = st.services.find((s) => s.unit === 'pcs' && s.active)!

    const pKg = kiloSvc.price
    const pPcs = pcsSvc.price
    // Expected dihitung independen dengan aturan pembulatan ke atas kelipatan Rp500 (BL-04) & min 3 kg (BL-03)
    const ceil500 = (n: number) => Math.ceil(n / 500) * 500
    expect(orderTotal([{ serviceId: kiloSvc.id, name: kiloSvc.name, unit: 'kg', qty: 1, price: pKg }])).toBe(ceil500(3 * pKg))
    expect(orderTotal([{ serviceId: kiloSvc.id, name: kiloSvc.name, unit: 'kg', qty: 2.5, price: pKg }])).toBe(ceil500(3 * pKg))
    expect(orderTotal([{ serviceId: kiloSvc.id, name: kiloSvc.name, unit: 'kg', qty: 3, price: pKg }])).toBe(ceil500(3 * pKg))
    expect(orderTotal([{ serviceId: kiloSvc.id, name: kiloSvc.name, unit: 'kg', qty: 4.2, price: pKg }])).toBe(ceil500(Math.round(4.2 * pKg)))
    expect(orderTotal([{ serviceId: kiloSvc.id, name: kiloSvc.name, unit: 'kg', qty: 1.5, price: pKg }], true)).toBe(ceil500(Math.round(1.5 * pKg)))

    const mixedExpected = ceil500(3 * pKg + 2 * pPcs)
    expect(
      orderTotal([
        { serviceId: kiloSvc.id, name: kiloSvc.name, unit: 'kg', qty: 2, price: pKg },
        { serviceId: pcsSvc.id, name: pcsSvc.name, unit: 'pcs', qty: 2, price: pPcs },
      ]),
    ).toBe(mixedExpected)

    expect(() =>
      createOrder({
        customerId: customer.id,
        customerName: customer.name,
        customerPhone: customer.phone,
        items: [{ serviceId: pcsSvc.id, name: pcsSvc.name, unit: 'pcs', qty: -1, price: pPcs }],
        note: '',
      }),
    ).toThrow()

    const historical = createOrder({
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      items: [{ serviceId: pcsSvc.id, name: pcsSvc.name, unit: 'pcs', qty: 2, price: pPcs }],
      note: 'Uji imutabilitas',
    })
    const originalTotal = historical.total
    updateService(pcsSvc.id, pcsSvc.name, pPcs + 15000, pcsSvc.unit)
    setServiceActive(pcsSvc.id, false)

    const reloaded = getState().orders.find((o) => o.id === historical.id)!
    expect(reloaded.total).toBe(originalTotal)
    expect(reloaded.items[0].price).toBe(pPcs)

    restoreBackup(snap)
  })
})

describe('Development 6 — Payment, DP, Settlement & Financial Reconciliation (Sections 14 & 20–22)', () => {
  it('memverifikasi skenario DP Rp30.000 -> Bayar ke-2 Rp20.000 -> Pelunasan Rp50.000 pada transaksi Rp100.000', () => {
    const snap = backupJson()
    const st = getState()
    const customer = st.customers[0]
    const svc = st.services.find((s) => s.unit === 'pcs' && s.active)!
    const invBefore = st.inventory.map((i) => ({ id: i.id, stock: i.stock }))

    const order = createOrder({
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      items: [{ serviceId: svc.id, name: 'Paket Uji 100k', unit: 'pcs', qty: 1, price: 100_000 }],
      note: '',
    })
    expect(order.total).toBe(100_000)
    expect(paymentStatus(order.total, 0)).toBe('unpaid')

    addPayment(order.id, 30_000, 'cash')
    let cur = getState().orders.find((o) => o.id === order.id)!
    let paid = cur.payments.reduce((s, p) => s + p.amount, 0)
    expect(paid).toBe(30_000)
    expect(cur.total - paid).toBe(70_000)
    expect(paymentStatus(cur.total, paid)).toBe('partial')

    addPayment(order.id, 20_000, 'transfer')
    cur = getState().orders.find((o) => o.id === order.id)!
    paid = cur.payments.reduce((s, p) => s + p.amount, 0)
    expect(paid).toBe(50_000)
    expect(cur.total - paid).toBe(50_000)
    expect(paymentStatus(cur.total, paid)).toBe('partial')

    addPayment(order.id, 50_000, 'qris')
    cur = getState().orders.find((o) => o.id === order.id)!
    paid = cur.payments.reduce((s, p) => s + p.amount, 0)
    expect(paid).toBe(100_000)
    expect(cur.total - paid).toBe(0)
    expect(paymentStatus(cur.total, paid)).toBe('paid')

    expect(() => addPayment(order.id, 1000, 'cash')).toThrow()

    const escpos = encodeDocumentEscPos('receipt', cur, getState().shop)
    expect(escpos.length).toBeGreaterThan(20)
    expect(getState().inventory.map((i) => ({ id: i.id, stock: i.stock }))).toEqual(invBefore)

    restoreBackup(snap)
  })

  it('memverifikasi rekonsiliasi buku kas exact fixture Section 20 & batas tanggal kabisat', () => {
    const entries: CashEntry[] = [
      { id: '1', direction: 'in', category: OPENING_CATEGORY, description: 'Saldo awal', amount: 500_000, method: 'cash', at: '2028-02-28T07:00:00+07:00' },
      { id: '2', direction: 'in', category: 'Pembayaran', description: 'Tunai', amount: 150_000, method: 'cash', at: '2028-02-28T10:00:00+07:00' },
      { id: '3', direction: 'in', category: 'Pembayaran', description: 'DP Tunai', amount: 50_000, method: 'cash', at: '2028-02-28T12:00:00+07:00' },
      { id: '4', direction: 'in', category: 'Pembayaran', description: 'Transfer', amount: 200_000, method: 'transfer', at: '2028-02-29T00:05:00+07:00' },
      { id: '5', direction: 'in', category: 'Pembayaran', description: 'QRIS', amount: 100_000, method: 'qris', at: '2028-02-29T09:00:00+07:00' },
      { id: '6', direction: 'in', category: 'Pembayaran', description: 'Pelunasan Tunai', amount: 75_000, method: 'cash', at: '2028-02-29T15:00:00+07:00' },
      { id: '7', direction: 'out', category: 'Operasional', description: 'Pengeluaran Tunai', amount: 80_000, method: 'cash', at: '2028-02-29T18:00:00+07:00' },
    ]
    const s = summarize(entries)
    expect(s.in).toBe(575_000)
    expect(s.out).toBe(80_000)
    expect(s.byMethod.cash.in).toBe(275_000)
    expect(s.byMethod.transfer.in + s.byMethod.qris.in).toBe(300_000)
    expect(balance(entries)).toBe(995_000)
    expect(balance(entries.filter((e) => e.method === 'cash'))).toBe(695_000)
  })
})

describe('Development 6 — Attendance Duration, Inventory Ledger & Concurrency (Sections 23–27)', () => {
  it('memverifikasi durasi kerja 08:10 -> 17:15 (9j5m kotor / 8j5m bersih) & overnight shift', () => {
    const gross = workDurationMinutes('2026-12-22T08:10:00+07:00', '2026-12-22T17:15:00+07:00')
    expect(gross).toBe(545)
    expect(gross! - 60).toBe(485)
    expect(workDurationMinutes('2026-12-22T22:00:00+07:00', '2026-12-23T06:00:00+07:00')).toBe(480)

    const cls = classifyAttendanceRecord({
      id: 'a1',
      employeeId: 'em1',
      employeeName: 'Rina',
      date: '2026-12-22',
      shift: '08:00–17:00',
      checkIn: '2026-12-22T08:10:00+07:00',
      checkOut: '2026-12-22T17:15:00+07:00',
      lateMinutes: 0,
      source: 'selfie',
      note: '',
    })
    expect(cls.sessionStatus).toBe('CHECKED_OUT')
    expect(cls.punctuality).toBe('ON_TIME')
    expect(cls.durationMinutes).toBe(545)
  })

  it('memverifikasi exact fixture inventory Section 25 (+5000+10000-125-250-25+100 = 14700 ml) & concurrency anti-negatif Section 26', () => {
    const snap = backupJson()
    const id = addInventoryItem('Detergen Cair Uji', 'ml', 1000)
    adjustStock(id, 5000, 'Stok awal')
    buyStock(id, 10000, 150_000, 'cash', 'Pembelian 10L')
    consumeStock(id, 125, 'Pemakaian 1', { reason: 'usage' })
    consumeStock(id, 250, 'Pemakaian 2', { reason: 'usage' })
    consumeStock(id, 25, 'Barang terbuang', { reason: 'waste' })
    adjustStock(id, 100, 'Adjustment')

    expect(getState().inventory.find((i) => i.id === id)!.stock).toBe(14700)

    const concId = addInventoryItem('Parfum Uji Concurrency', 'ml', 200)
    adjustStock(concId, 1000, 'Awal')
    consumeStock(concId, 600, 'Staff A', { reason: 'usage' })
    expect(getState().inventory.find((i) => i.id === concId)!.stock).toBe(400)
    expect(() => consumeStock(concId, 600, 'Staff B', { reason: 'usage' })).toThrow()
    expect(getState().inventory.find((i) => i.id === concId)!.stock).toBe(400)

    restoreBackup(snap)
  })
})

describe('Development 6 — Full Business Day, 7-Day Simulation & Printer Failure (Sections 18, 30–31)', () => {
  it('menjalankan simulasi 1 hari penuh (5 sesi) + gangguan printer/double-tap/stok + simulasi 7 hari + rekonsiliasi 0 selisih', async () => {
    const snap = backupJson()
    const st = getState()
    const emp = addEmployee('Karyawan Simulasi Dev6', 'Kasir', 2_000_000)
    const svc = st.services.find((s) => s.unit === 'kg' && s.active)!
    const invId = addInventoryItem('Detergen Simulasi', 'ml', 300)
    adjustStock(invId, 2000, 'Stok awal')

    // Sesi 1: Pembukaan & Absen Masuk (double tap ditolak)
    const att = checkIn(emp.id, SYNTH_SELFIE, new Date('2026-12-22T08:05:00+07:00'))
    expect(() => checkIn(emp.id, SYNTH_SELFIE, new Date('2026-12-22T08:06:00+07:00'))).toThrow()

    // Sesi 2 & 3: Pelanggan baru, transaksi, DP, pemakaian stok, pelunasan, pengeluaran
    const cust = addCustomer('Pelanggan Simulasi Hari Ini', '081234567890')
    const ord1 = createOrder({
      customerId: cust.id,
      customerName: cust.name,
      customerPhone: cust.phone,
      items: [{ serviceId: svc.id, name: svc.name, unit: 'kg', qty: 4, price: svc.price }],
      note: 'Simulasi pagi',
      initialPayment: { amount: 10_000, method: 'cash' },
    })
    consumeStock(invId, 300, 'Cuci batch pagi', { reason: 'usage' })
    setOrderStatus(ord1.id, 'processing')
    setOrderStatus(ord1.id, 'ready')
    addPayment(ord1.id, ord1.total - 10_000, 'qris')
    setOrderStatus(ord1.id, 'picked_up')
    addExpense('Beli plastik packing', 'Operasional', 15_000, 'cash')

    // Sesi 4: Simulasi gangguan — printer terputus tidak membatalkan transaksi
    const failingAdapter: PrintTransportAdapter = {
      id: 'rawbt',
      label: 'Mock Disconnected',
      isAvailable: () => true,
      send: async () => {
        throw new PrinterError('DISCONNECTED', 'Bluetooth printer tidak aktif')
      },
    }
    const mgr = new PrintJobManager()
    const printResult = await mgr.execute(failingAdapter, encodeDocumentEscPos('receipt', ord1, getState().shop), { jobKey: 'nota-simulasi' })
    expect(printResult.status).toBe('failed')
    expect(getState().orders.find((o) => o.id === ord1.id)?.status).toBe('picked_up')

    // Sesi 4b: Double-tap pembayaran dicegah IdempotencyRegistry & sesi expired ditolak
    const idem = new IdempotencyRegistry()
    let calls = 0
    const r1 = idem.run({ businessId: 'b1', actorId: emp.id, operation: 'settle', key: 'k-1' }, 'ord1:20000', () => ++calls)
    const r2 = idem.run({ businessId: 'b1', actorId: emp.id, operation: 'settle', key: 'k-1' }, 'ord1:20000', () => ++calls)
    expect(r1.status).toBe('executed')
    expect(r2.status).toBe('replayed')
    expect(calls).toBe(1)

    const expiredPrincipal: AuthPrincipal = {
      userId: emp.id,
      role: 'employee',
      active: true,
      sessionExpiresAt: Date.parse('2026-12-22T01:00:00Z'),
      allowedBusinessIds: ['b1'],
      allowedOutletIds: ['o1'],
    }
    expect(assertAuthorizedScope(expiredPrincipal, { businessId: 'b1', outletId: 'o1', action: 'create' }, Date.parse('2026-12-22T10:00:00Z')).code).toBe('SESSION_EXPIRED')

    // Sesi 5: Absen pulang, koreksi beraudit, stock opname & simulasi 7 hari
    checkOut(emp.id, SYNTH_SELFIE, new Date('2026-12-22T17:00:00+07:00'))
    correctAttendance(att.id, { note: 'Verifikasi penutupan outlet' }, 'Audit akhir hari')
    submitStockOpname([{ itemId: invId, physicalQty: 1700, expectedSystemStock: 1700, reason: 'Opname tutup toko' }])

    for (let day = 1; day <= 7; day++) {
      const o = createOrder({
        customerId: cust.id,
        customerName: cust.name,
        customerPhone: cust.phone,
        items: [{ serviceId: svc.id, name: svc.name, unit: 'kg', qty: 3 + (day % 3), price: svc.price }],
        note: `Simulasi hari ke-${day}`,
        initialPayment: { amount: 5000, method: 'cash' },
      })
      if (day % 2 === 0) addPayment(o.id, o.total - 5000, 'transfer')
    }

    const endState = getState()
    const { raw, manifest } = createBackupWithManifest(endState)
    expect(verifyBackupIntegrity(raw, manifest).ok).toBe(true)

    restoreBackup(snap)
    const restored = hydrateState(raw, getState())
    const rec = reconcileStates(endState, restored)
    expect(rec.ok).toBe(true)
    for (const row of rec.rows) expect(row.diff).toBe(0)
    // Regression test BUG-601: Saldo kas pada reconcileStates wajib cocok dengan balance(endState.cash)
    const cashRow = rec.rows.find((r) => r.component === 'Saldo kas (Rp)')!
    expect(cashRow.before).toBe(balance(endState.cash))
    expect(cashRow.after).toBe(balance(restored.cash))

    // Pasca-restore: buat transaksi baru & pastikan nomor invoice unik (tidak konflik dengan histori)
    restoreBackup(raw)
    const existingNumbers = new Set(getState().orders.map((o) => o.number))
    const postRestoreOrder = createOrder({
      customerId: cust.id,
      customerName: cust.name,
      customerPhone: cust.phone,
      items: [{ serviceId: svc.id, name: svc.name, unit: 'kg', qty: 3, price: svc.price }],
      note: 'Transaksi baru pasca-restore',
    })
    expect(existingNumbers.has(postRestoreOrder.number)).toBe(false)

    restoreBackup(snap)
  })
})

describe('Development 6 — Synthetic Migration Rehearsal LaundryApp -> Idola One (Section 46)', () => {
  it('memetakan data legacy sintetis secara deterministik tanpa kehilangan ID/nominal dan idempotent saat dijalankan ulang', () => {
    interface LegacyOrder {
      id: string
      invoice_number: string
      customer_id: string
      total_amount: number
      paid_amount: number
      status: 'pending' | 'process' | 'ready' | 'completed' | 'cancelled'
      created_at: string
    }

    const legacyOrders: LegacyOrder[] = [
      { id: 'leg-ord-1', invoice_number: 'IDL-2026-0001', customer_id: 'leg-cu-1', total_amount: 45_000, paid_amount: 45_000, status: 'completed', created_at: '2026-11-10T09:00:00+07:00' },
      { id: 'leg-ord-2', invoice_number: 'IDL-2026-0002', customer_id: 'leg-cu-2', total_amount: 72_500, paid_amount: 20_000, status: 'ready', created_at: '2026-11-11T10:30:00+07:00' },
      { id: 'leg-ord-3', invoice_number: 'IDL-2026-0003', customer_id: 'leg-cu-1', total_amount: 30_000, paid_amount: 0, status: 'cancelled', created_at: '2026-11-12T11:00:00+07:00' },
    ]

    const statusMap: Record<LegacyOrder['status'], 'received' | 'washing' | 'ready' | 'picked_up' | 'cancelled'> = {
      pending: 'received',
      process: 'washing',
      ready: 'ready',
      completed: 'picked_up',
      cancelled: 'cancelled',
    }

    const migrateOnce = (targetMap: Map<string, { id: string; number: string; customerId: string; total: number; paid: number; status: string; createdAt: string }>) => {
      for (const row of legacyOrders) {
        if (targetMap.has(row.id)) continue
        targetMap.set(row.id, {
          id: row.id,
          number: row.invoice_number,
          customerId: row.customer_id,
          total: row.total_amount,
          paid: row.paid_amount,
          status: statusMap[row.status],
          createdAt: row.created_at,
        })
      }
    }

    const db = new Map<string, { id: string; number: string; customerId: string; total: number; paid: number; status: string; createdAt: string }>()
    migrateOnce(db)
    migrateOnce(db)

    expect(db.size).toBe(legacyOrders.length)
    for (const orig of legacyOrders) {
      const mapped = db.get(orig.id)!
      expect(mapped.number).toBe(orig.invoice_number)
      expect(mapped.total).toBe(orig.total_amount)
      expect(mapped.paid).toBe(orig.paid_amount)
      expect(mapped.createdAt).toBe(orig.created_at)
    }
    const legacyActiveSum = legacyOrders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total_amount, 0)
    const migratedActiveSum = [...db.values()].filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0)
    expect(migratedActiveSum - legacyActiveSum).toBe(0)
  })
})
