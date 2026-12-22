// Development 1 — Mandatory Regression Test Suite (REG-001 s.d. REG-040)
// Seluruh pengujian menggunakan data sintetis terisolasi (tanpa backend/produksi/printer fisik).

import { describe, expect, it } from 'vitest'
import { accessibleBusinesses, canOpen, navFor } from '@/lib/access'
import { computeKpis, weeklyOrderCounts, type OrderLike } from '@/lib/dashboard'
import { balance, OPENING_CATEGORY, summarize, type CashEntry } from '@/lib/finance'
import { orderTotal, paymentStatus } from '@/lib/orders'
import { buildDocument } from '@/lib/receipt'
import { cashReport, orderReport, paymentReport, type ReportOrder } from '@/lib/reports'
import { matches } from '@/lib/search'
import { cancelPayment, deleteCustomer, deleteOrder } from './admin'
import { checkIn, checkOut } from './attendance'
import { hydrateState, serializeState, STORAGE_VERSION } from './persist'
import { addPosProduct, createPosSale, setPosDay } from './pos'
import { serviceByName } from './seed-services'
import {
  addCustomer,
  addExpense,
  addManualCash,
  addPayment,
  addService,
  adjustStock,
  buyStock,
  consumeStock,
  correctPayment,
  createOrder,
  getOrder,
  getState,
  setCustomerActive,
  setOrderStatus,
  setServiceActive,
  updateCustomer,
  updateService,
  type Order,
  type State,
} from './store'

const svc = (name: string) => serviceByName(name)
const synthPhone = (seq: number) => `0899${String(10000000 + seq).slice(-8)}`

describe('DEV1-01 — Autentikasi, RBAC & Multi-Usaha (REG-001, REG-002, REG-003, REG-028, REG-037)', () => {
  it('REG-001 & REG-002: pembatasan akses role (TD-03: owner tidak boleh membuka /requests/new)', () => {
    expect(canOpen('/dashboard', 'owner', 'laundry')).toBe(true)
    expect(canOpen('/requests/review', 'owner', 'laundry')).toBe(true)
    expect(canOpen('/requests/new', 'owner', 'laundry')).toBe(false)
    expect(canOpen('/requests/me', 'owner', 'laundry')).toBe(false)
    expect(canOpen('/attendance/me', 'owner', 'laundry')).toBe(false)

    expect(canOpen('/requests/new', 'employee', 'laundry')).toBe(true)
    expect(canOpen('/requests/me', 'employee', 'laundry')).toBe(true)
    expect(canOpen('/requests/review', 'employee', 'laundry')).toBe(false)
    expect(canOpen('/cashbook', 'employee', 'laundry')).toBe(false)
    expect(canOpen('/settings', 'employee', 'laundry')).toBe(false)
  })

  it('REG-003 & REG-028: pemilihan unit usaha dan pemisahan data antar-usaha', () => {
    const s = getState()
    const ownerBiz = accessibleBusinesses(s.businesses, s.members, 'owner')
    expect(ownerBiz.some((b) => b.kind === 'laundry')).toBe(true)
    expect(ownerBiz.some((b) => b.kind === 'beverage')).toBe(true)

    const empBiz = accessibleBusinesses(s.businesses, s.members, 'employee', 'em1')
    expect(empBiz.every((b) => b.active)).toBe(true)

    // Akses lintas usaha terpisah
    expect(canOpen('/orders', 'owner', 'beverage')).toBe(false)
    expect(canOpen('/pos', 'owner', 'laundry')).toBe(false)
    expect(canOpen('/pos', 'owner', 'beverage')).toBe(true)

    // Penjualan POS terikat businessId masing-masing
    const bev = s.businesses.find((b) => b.kind === 'beverage')!
    const p = addPosProduct(bev.id, 'Es Teh Reg1', 5000)
    setPosDay(bev.id, true, '')
    const sale = createPosSale(bev.id, [{ productId: p.id, qty: 2 }], 'cash')
    expect(sale.businessId).toBe(bev.id)
    expect(getState().orders.some((o) => o.id === sale.id)).toBe(false)
  })

  it('REG-037: navigasi utama tetap tersedia untuk owner & karyawan', () => {
    const ownerLaundryNav = navFor('owner', 'laundry').map((n) => n.to)
    expect(ownerLaundryNav).toContain('/dashboard')
    expect(ownerLaundryNav).toContain('/orders')
    expect(ownerLaundryNav).toContain('/customers')
    expect(ownerLaundryNav).toContain('/cashbook')
    expect(ownerLaundryNav).toContain('/reports')

    const empLaundryNav = navFor('employee', 'laundry').map((n) => n.to)
    expect(empLaundryNav).toContain('/dashboard')
    expect(empLaundryNav).toContain('/orders')
    expect(empLaundryNav).toContain('/attendance/me')
    expect(empLaundryNav).not.toContain('/cashbook')
  })
})

describe('DEV1-02 — Manajemen Pelanggan (REG-004, REG-005)', () => {
  it('REG-004 & REG-005: cari, tambah, edit mempertahankan ID, cegah duplikat, soft-delete, tolak order pelanggan nonaktif', () => {
    const c = addCustomer('Pelanggan Sintetis A', synthPhone(1))
    expect(matches('sintetis a', [c.name], [c.phone])).toBe(true)
    expect(matches(`+62${c.phone.slice(1)}`, [c.name], [c.phone])).toBe(true)

    // Duplikat beda format ditolak
    expect(() => addCustomer('Duplikat A', `+62 ${c.phone.slice(1)}`)).toThrow(/terdaftar/)

    // Edit nama tidak membuat pelanggan baru
    const beforeCount = getState().customers.length
    updateCustomer(c.id, 'Pelanggan Sintetis A Baru', c.phone)
    expect(getState().customers.length).toBe(beforeCount)
    expect(getState().customers.find((x) => x.id === c.id)?.name).toBe('Pelanggan Sintetis A Baru')

    // Order terhubung, pelanggan tidak bisa dihapus permanen
    const o = createOrder({
      customerId: c.id,
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Jas', unit: 'pcs', qty: 1, price: 30000 }],
      skipMinKg: false,
      note: '',
      initialPayment: null,
    })
    expect(() => deleteCustomer(c.id)).toThrow(/Nonaktifkan/)

    // Nonaktifkan -> order baru ditolak, order lama tetap terbaca
    setCustomerActive(c.id, false)
    expect(getOrder(o.id)?.customerId).toBe(c.id)
    expect(() =>
      createOrder({
        customerId: c.id,
        items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Jas', unit: 'pcs', qty: 1, price: 30000 }],
        skipMinKg: false,
        note: '',
        initialPayment: null,
      }),
    ).toThrow(/nonaktif/)
  })
})

describe('DEV1-03 & DEV1-04 — Layanan, Harga & Pesanan (REG-006..010, REG-012, REG-017, REG-018, REG-023)', () => {
  it('REG-006, REG-007, REG-008, REG-009, REG-010, REG-012: kiloan, satuan, campuran, berat desimal, pembulatan Rp1.000, multi-item', () => {
    // REG-006 & REG-009 & REG-010: 3,7 kg x Rp8.000 = Rp29.600 -> dibulatkan ke atas Rp30.000
    expect(orderTotal([{ unit: 'kg', qty: 3.7, price: 8000 }])).toBe(30000)
    // Minimum 3 kg aktif (2 kg x 8.000 -> 3 x 8.000 = 24.000); skipMinKg -> 16.000
    expect(orderTotal([{ unit: 'kg', qty: 2, price: 8000 }], false)).toBe(24000)
    expect(orderTotal([{ unit: 'kg', qty: 2, price: 8000 }], true)).toBe(16000)

    // REG-007: satuan 3 item x Rp15.000 = Rp45.000
    expect(orderTotal([{ unit: 'pcs', qty: 3, price: 15000 }])).toBe(45000)

    // REG-008 & REG-012: campuran 2,5 kg (skipMinKg) x Rp8.000 + 2 pcs x Rp12.000 = 20.000 + 24.000 = 44.000
    expect(
      orderTotal(
        [
          { unit: 'kg', qty: 2.5, price: 8000 },
          { unit: 'pcs', qty: 2, price: 12000 },
        ],
        true,
      ),
    ).toBe(44000)

    // Validasi item store-level: tolak qty desimal untuk satuan pcs & tolak qty <= 0 & harga negatif
    expect(() =>
      createOrder({
        customerId: 'c1',
        items: [{ serviceId: 's4', name: 'Jas', unit: 'pcs', qty: 1.5, price: 30000 }],
        skipMinKg: false,
        note: '',
        initialPayment: null,
      }),
    ).toThrow(/bilangan bulat/)
    expect(() =>
      createOrder({
        customerId: 'c1',
        items: [{ serviceId: 's1', name: 'Kilo', unit: 'kg', qty: 0, price: 8000 }],
        skipMinKg: false,
        note: '',
        initialPayment: null,
      }),
    ).toThrow(/lebih dari nol/)
    expect(() =>
      createOrder({
        customerId: 'c1',
        items: [{ serviceId: 's4', name: 'Jas', unit: 'pcs', qty: 1, price: -5000 }],
        skipMinKg: false,
        note: '',
        initialPayment: null,
      }),
    ).toThrow(/Harga item/)
  })

  it('REG-017 & REG-018: idempotencyKey mencegah pesanan dan pembayaran ganda saat klik ulang / retry', () => {
    const ordersBefore = getState().orders.length
    const cashBefore = balance(getState().cash)
    const key = 'reg-017-order-key-1'
    const first = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Jas', unit: 'pcs', qty: 2, price: 50000 }],
      skipMinKg: false,
      note: 'uji idempotensi',
      initialPayment: { amount: 30000, method: 'cash' },
      idempotencyKey: key,
    })
    const retry = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Jas', unit: 'pcs', qty: 2, price: 50000 }],
      skipMinKg: false,
      note: 'uji idempotensi',
      initialPayment: { amount: 30000, method: 'cash' },
      idempotencyKey: key,
    })
    expect(retry.id).toBe(first.id)
    expect(getState().orders.length).toBe(ordersBefore + 1)
    expect(balance(getState().cash)).toBe(cashBefore + 30000)

    // Retry addPayment dengan kunci sama tidak menggandakan pembayaran atau kas
    const payKey = 'reg-018-pay-key-1'
    addPayment(first.id, 70000, 'transfer', { idempotencyKey: payKey })
    addPayment(first.id, 70000, 'transfer', { idempotencyKey: payKey })
    expect(getOrder(first.id)?.paid).toBe(100000)
    expect(getOrder(first.id)?.payments).toHaveLength(2)
    expect(balance(getState().cash)).toBe(cashBefore + 100000)
  })

  it('REG-023: perubahan harga master tidak mengubah transaksi historis', () => {
    const sv = addService('Layanan Reg23', 'pcs', 25000)
    const o = createOrder({
      customerId: 'c1',
      items: [{ serviceId: sv.id, name: sv.name, unit: 'pcs', qty: 2, price: sv.price }],
      skipMinKg: false,
      note: '',
      initialPayment: null,
    })
    expect(o.total).toBe(50000)
    updateService(sv.id, sv.name, 40000)
    setServiceActive(sv.id, false)
    const after = getOrder(o.id)!
    expect(after.items[0].price).toBe(25000)
    expect(after.total).toBe(50000)
  })
})

describe('DEV1-05, DEV1-06 & DEV1-07 — Status, Pembayaran, Piutang & Kas (REG-013..016, REG-019..022, REG-034, REG-035)', () => {
  it('REG-013 & REG-014 (MANDATORY): Total Rp100.000 = DP Rp30.000 + Pelunasan Rp70.000 -> total penerimaan kas Rp100.000 (BUKAN Rp130.000)', () => {
    const cashStart = balance(getState().cash)
    const o = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Paket Uji 100k', unit: 'pcs', qty: 2, price: 50000 }],
      skipMinKg: false,
      note: '',
      initialPayment: { amount: 30000, method: 'cash' },
    })

    // Setelah DP Rp30.000
    expect(o.total).toBe(100000)
    expect(o.paid).toBe(30000)
    expect(o.total - o.paid).toBe(70000)
    expect(paymentStatus(o.total, o.paid)).toBe('partial')
    expect(balance(getState().cash)).toBe(cashStart + 30000)

    // Pelunasan Rp70.000
    addPayment(o.id, 70000, 'qris')
    const finalOrder = getOrder(o.id)!
    expect(finalOrder.paid).toBe(100000)
    expect(finalOrder.total - finalOrder.paid).toBe(0)
    expect(paymentStatus(finalOrder.total, finalOrder.paid)).toBe('paid')
    expect(finalOrder.payments).toHaveLength(2)

    // Total penerimaan kas HARUS Rp100.000, bukan Rp130.000
    expect(balance(getState().cash)).toBe(cashStart + 100000)
    const orderCashEntries = getState().cash.filter((c) => finalOrder.payments.some((p) => c.id === `cash-${p.id}`))
    expect(orderCashEntries.reduce((sum, c) => sum + c.amount, 0)).toBe(100000)
  })

  it('REG-015 & REG-016: pembayaran langsung lunas & penolakan overpay (kembalian tidak dicatat sebagai pendapatan)', () => {
    const cashStart = balance(getState().cash)
    const o = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Lunas Uji', unit: 'pcs', qty: 1, price: 35000 }],
      skipMinKg: false,
      note: '',
      initialPayment: { amount: 35000, method: 'cash' },
    })
    expect(o.paid).toBe(35000)
    expect(paymentStatus(o.total, o.paid)).toBe('paid')
    expect(balance(getState().cash)).toBe(cashStart + 35000)

    // Overpay ditolak
    const o2 = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Uji Kembalian', unit: 'pcs', qty: 1, price: 35000 }],
      skipMinKg: false,
      note: '',
      initialPayment: null,
    })
    expect(() => addPayment(o2.id, 50000, 'cash')).toThrow(/melebihi/)
    expect(getOrder(o2.id)?.paid).toBe(0)
  })

  it('REG-019 & REG-020: perubahan status terpisah dari status bayar & pembatalan menolak pembayaran baru', () => {
    const cashBefore = balance(getState().cash)
    const o = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Workflow Uji', unit: 'pcs', qty: 1, price: 40000 }],
      skipMinKg: false,
      note: '',
      initialPayment: null,
    })
    setOrderStatus(o.id, 'processing')
    setOrderStatus(o.id, 'ready')
    setOrderStatus(o.id, 'picked_up')
    // Diambil walau belum lunas: status bayar tetap unpaid, kas tidak bertambah
    expect(getOrder(o.id)?.status).toBe('picked_up')
    expect(paymentStatus(getOrder(o.id)!.total, getOrder(o.id)!.paid)).toBe('unpaid')
    expect(balance(getState().cash)).toBe(cashBefore)

    // Pesanan dibatalkan tidak boleh menerima pembayaran baru
    const oCancel = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Batal Uji', unit: 'pcs', qty: 1, price: 25000 }],
      skipMinKg: false,
      note: '',
      initialPayment: null,
    })
    setOrderStatus(oCancel.id, 'cancelled')
    expect(() => addPayment(oCancel.id, 25000, 'cash')).toThrow(/dibatalkan/)
    expect(getOrder(oCancel.id)?.paid).toBe(0)
    expect(balance(getState().cash)).toBe(cashBefore)

    // Hapus pesanan ber-DP membalik kas secara utuh
    const oDp = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Hapus DP', unit: 'pcs', qty: 1, price: 50000 }],
      skipMinKg: false,
      note: '',
      initialPayment: { amount: 20000, method: 'cash' },
    })
    expect(balance(getState().cash)).toBe(cashBefore + 20000)
    deleteOrder(oDp.id, 'Pelanggan membatalkan transaksi DP')
    expect(balance(getState().cash)).toBe(cashBefore)
  })

  it('REG-021, REG-022, REG-034 & REG-035: konsistensi kas, koreksi, dan kegagalan atomik pembayaran/kas (termasuk NaN & desimal)', () => {
    const o = createOrder({
      customerId: 'c1',
      items: [{ serviceId: svc('Jas Cuci Setrika').id, name: 'Atomik Uji', unit: 'pcs', qty: 1, price: 40000 }],
      skipMinKg: false,
      note: '',
      initialPayment: null,
    })
    const cashBefore = balance(getState().cash)
    const cashCountBefore = getState().cash.length

    // REG-034: NaN, Infinity, desimal, 0, negatif, overpay ditolak tanpa merusak paid atau kas
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, 10000.5, 0, -5000, 40001]) {
      expect(() => addPayment(o.id, bad, 'cash')).toThrow()
    }
    expect(getOrder(o.id)?.paid).toBe(0)
    expect(Number.isNaN(getOrder(o.id)!.paid)).toBe(false)
    expect(balance(getState().cash)).toBe(cashBefore)
    expect(getState().cash.length).toBe(cashCountBefore)

    // Koreksi pembayaran menolak desimal
    addPayment(o.id, 20000, 'cash')
    const pid = getOrder(o.id)!.payments[0].id
    expect(() => correctPayment(o.id, pid, { amount: 25000.5, method: 'cash', at: new Date().toISOString() })).toThrow(
      /bilangan bulat/,
    )
    cancelPayment(o.id, pid, 'Koreksi uji reg-022')
    expect(balance(getState().cash)).toBe(cashBefore)

    // REG-035: kegagalan pengeluaran / kas manual tidak mengubah kas
    const expBefore = getState().expenses.length
    expect(() => addExpense('', 'Operasional', 10000, 'cash')).toThrow()
    expect(() => addExpense('Valid', 'Operasional', 0, 'cash')).toThrow()
    expect(() => addManualCash('in', 'Tes', OPENING_CATEGORY, 50000, 'cash')).toThrow(/dicadangkan/)
    expect(getState().expenses.length).toBe(expBefore)
    expect(balance(getState().cash)).toBe(cashBefore)

    // Saldo Akhir = Saldo Awal + Masuk - Keluar
    const allCash = getState().cash
    const opening = allCash.filter((c) => c.category === OPENING_CATEGORY).reduce((n, c) => n + c.amount, 0)
    const sumNonOpening = summarize(allCash)
    expect(balance(allCash)).toBe(opening + sumNonOpening.in - sumNonOpening.out)
  })
})

describe('DEV1-08 — Kompatibilitas Data Historis, NULL & Refresh (REG-024, REG-025, REG-029)', () => {
  it('REG-024, REG-025 & REG-029: migrasi v1 -> v2, data NULL/field hilang, dan round-trip refresh browser', () => {
    const seed = getState()

    // REG-029: round-trip serialize -> hydrate (simulasi refresh)
    const roundTrip = hydrateState(serializeState(seed), seed)
    expect(roundTrip.orders).toEqual(seed.orders)
    expect(roundTrip.cash).toEqual(seed.cash)
    expect(roundTrip.customers).toEqual(seed.customers)

    // REG-025: data versi 1 dengan field opsional NULL / hilang tetap terbaca tanpa kehilangan ID atau nominal
    const legacyV1Payload = JSON.stringify({
      version: 1,
      state: {
        customers: [{ id: 'c-legacy', name: 'Pelanggan Lama', phone: null, active: undefined }],
        orders: [
          {
            id: 'o-legacy',
            number: 'IDL-20250101-0001',
            customerId: 'c-legacy',
            customerName: 'Pelanggan Lama',
            customerPhone: null,
            items: null,
            total: 45000,
            paid: 20000,
            status: 'ready',
            note: null,
            createdAt: '2025-01-01T08:00:00.000Z',
            payments: null,
          },
        ],
        cash: [
          {
            id: 'cash-legacy-1',
            at: '2025-01-01T08:00:00.000Z',
            direction: 'in',
            amount: 20000,
            method: 'cash',
            category: null,
            description: null,
          },
        ],
      },
    })
    const migrated: State = hydrateState(legacyV1Payload, seed)
    expect(migrated.customers[0]).toEqual({ id: 'c-legacy', name: 'Pelanggan Lama', phone: '', active: true })
    expect(migrated.orders[0].id).toBe('o-legacy')
    expect(migrated.orders[0].total).toBe(45000)
    expect(migrated.orders[0].paid).toBe(20000)
    expect(migrated.orders[0].items).toEqual([])
    expect(migrated.orders[0].payments).toEqual([])
    expect(migrated.orders[0].note).toBe('')
    expect(migrated.orders[0].skipMinKg).toBe(false)
    expect(migrated.cash[0].category).toBe('Lainnya')
    expect(migrated.cash[0].amount).toBe(20000)

    // Versi lebih tinggi dari STORAGE_VERSION tetap ditolak
    expect(hydrateState(JSON.stringify({ version: STORAGE_VERSION + 1, state: {} }), seed)).toBe(seed)
  })
})

describe('DEV1-09 — Konsistensi Pelaporan & Lintas Bulan (REG-026, REG-027, REG-040)', () => {
  it('REG-026 & REG-027: transaksi lintas bulan (30 Nov DP Rp30.000, 1 Des Pelunasan Rp70.000) & filter tanggal tidak memutasi data', () => {
    const nov30 = new Date(2026, 10, 30, 10, 0).toISOString()
    const dec01 = new Date(2026, 11, 1, 14, 0).toISOString()
    const orders: ReportOrder[] = [
      {
        number: 'IDL-20261130-0001',
        customerName: 'Bu Lintas Bulan',
        createdAt: nov30,
        status: 'picked_up',
        total: 100000,
        paid: 100000,
        items: [{ name: 'Cuci Setrika Reguler', unit: 'kg', qty: 10, price: 10000 }],
        payments: [
          { id: 'p-nov', amount: 30000, method: 'cash', at: nov30 },
          { id: 'p-dec', amount: 70000, method: 'transfer', at: dec01 },
        ],
      },
    ]
    const cash: CashEntry[] = [
      { id: 'c-nov', at: nov30, direction: 'in', amount: 30000, method: 'cash', category: 'Pembayaran', description: 'DP' },
      { id: 'c-dec', at: dec01, direction: 'in', amount: 70000, method: 'transfer', category: 'Pembayaran', description: 'Lunas' },
    ]
    const novRange = { from: new Date(2026, 10, 1), to: new Date(2026, 11, 1) }
    const decRange = { from: new Date(2026, 11, 1), to: new Date(2027, 0, 1) }

    const snapshot = JSON.stringify({ orders, cash })

    // November: nilai order Rp100.000, penerimaan bayar & kas Rp30.000
    expect(orderReport(orders, novRange).value).toBe(100000)
    expect(paymentReport(orders, novRange).total).toBe(30000)
    expect(cashReport(cash, novRange).in).toBe(30000)

    // Desember: nilai order Rp0, penerimaan bayar & kas Rp70.000
    expect(orderReport(orders, decRange).value).toBe(0)
    expect(paymentReport(orders, decRange).total).toBe(70000)
    expect(cashReport(cash, decRange).in).toBe(70000)

    // Filter tidak memutasi sumber
    expect(JSON.stringify({ orders, cash })).toBe(snapshot)
  })

  it('REG-040: konsistensi dashboard dan orderReport (pesanan cancelled dikecualikan di keduanya)', () => {
    const now = new Date(2026, 10, 18, 12, 0)
    const todayRange = { from: new Date(2026, 10, 18, 0, 0), to: new Date(2026, 10, 19, 0, 0) }
    const sampleOrders: (OrderLike & ReportOrder)[] = [
      {
        number: 'IDL-20261118-0001',
        customerName: 'A',
        createdAt: new Date(2026, 10, 18, 9, 0).toISOString(),
        status: 'received',
        total: 30000,
        paid: 10000,
        items: [{ name: 'Cuci', unit: 'kg', qty: 3, price: 10000 }],
        payments: [{ id: 'p1', amount: 10000, method: 'cash', at: new Date(2026, 10, 18, 9, 0).toISOString() }],
      },
      {
        number: 'IDL-20261118-0002',
        customerName: 'B',
        createdAt: new Date(2026, 10, 18, 10, 0).toISOString(),
        status: 'cancelled',
        total: 50000,
        paid: 0,
        items: [{ name: 'Cuci', unit: 'kg', qty: 5, price: 10000 }],
        payments: [],
      },
    ]

    const kpi = computeKpis(sampleOrders, [], [], now)
    const rep = orderReport(sampleOrders, todayRange)
    const weekly = weeklyOrderCounts(sampleOrders, now)
    expect(kpi.ordersToday).toBe(1)
    expect(kpi.ordersToday).toBe(rep.count)
    expect(kpi.unpaidTotal).toBe(rep.outstanding)
    expect(weekly.reduce((sum, d) => sum + d.count, 0)).toBe(1)
  })
})

describe('Protected Modules — Printing, Attendance & Inventory (REG-031, REG-032, REG-036, REG-038, REG-039)', () => {
  it('REG-031, REG-032 & REG-036: cetak & cetak ulang 58mm/80mm murni read-only tanpa mutasi transaksi atau kas', () => {
    const order: Order = getState().orders[0]
    const shop = getState().shop
    const ordersBefore = JSON.stringify(getState().orders)
    const cashBefore = JSON.stringify(getState().cash)

    for (const paperWidth of [58, 80] as const) {
      for (const kind of ['receipt', 'label', 'pickup'] as const) {
        const lines = buildDocument(kind, order, { ...shop, paperWidth })
        expect(lines.length).toBeGreaterThan(3)
        expect(lines.map((l) => l.text).join('\n')).toContain(order.number)
      }
    }

    expect(JSON.stringify(getState().orders)).toBe(ordersBefore)
    expect(JSON.stringify(getState().cash)).toBe(cashBefore)
  })

  it('REG-038: fungsi absensi existing (checkIn & checkOut) tetap berjalan utuh', () => {
    const synthSelfie = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
    const day = new Date(2026, 5, 10, 8, 5)
    const rec = checkIn('em3', synthSelfie, day)
    expect(rec.employeeId).toBe('em3')
    expect(rec.checkOut).toBeUndefined()
    const out = checkOut('em3', synthSelfie, new Date(2026, 5, 10, 17, 0))
    expect(out.checkOut).toBeDefined()
  })

  it('REG-039: fungsi inventory existing (beli, pakai, koreksi) tetap berjalan utuh', () => {
    const itemBefore = getState().inventory.find((i) => i.id === 'i4')!.stock
    const cashBefore = balance(getState().cash)
    buyStock('i4', 2, 40000, 'cash', 'Reg39 beli')
    expect(getState().inventory.find((i) => i.id === 'i4')!.stock).toBe(itemBefore + 2)
    expect(balance(getState().cash)).toBe(cashBefore - 40000)

    consumeStock('i4', 1, 'Reg39 pakai')
    expect(getState().inventory.find((i) => i.id === 'i4')!.stock).toBe(itemBefore + 1)

    adjustStock('i4', -1, 'Reg39 koreksi')
    expect(getState().inventory.find((i) => i.id === 'i4')!.stock).toBe(itemBefore)
  })
})
