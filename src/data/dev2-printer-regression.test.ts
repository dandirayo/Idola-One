// Development 2G — Failure Simulation, Security & Financial Zero-Mutation Regression Tests
// Memenuhi Section 18, 20, dan 21 menggunakan mock transport & data sintetis terisolasi
// (tanpa printer fisik, tanpa transaksi/pembayaran nyata).

import { describe, expect, it } from 'vitest'
import { encodeDocumentEscPos, encodeTestPageEscPos } from '@/lib/escpos'
import { balance } from '@/lib/finance'
import {
  assertLaundryPrintAccess,
  createNativeBridgeTransport,
  createRawBtTransport,
  defaultPrinterConfig,
  loadPrinterConfig,
  mapPrinterError,
  PrinterError,
  PrintJobManager,
  type PrintJobStatus,
  type PrintTransportAdapter,
} from '@/lib/printer'
import { hydrateState, serializeState } from './persist'
import { serviceByName } from './seed-services'
import { createOrder, getOrder, getState } from './store'

function snapshotBusinessData() {
  const s = getState()
  return {
    ordersCount: s.orders.length,
    paymentsCount: s.orders.reduce((n, o) => n + o.payments.length, 0),
    cashCount: s.cash.length,
    cashBalance: balance(s.cash),
    customersCount: s.customers.length,
    inventorySnapshot: JSON.stringify(s.inventory),
    ordersJson: JSON.stringify(s.orders),
    cashJson: JSON.stringify(s.cash),
  }
}

function makeOrderForPrint() {
  return createOrder({
    customerId: 'c1',
    items: [{ serviceId: serviceByName('Cuci Setrika Reguler').id, name: 'Cuci Setrika Reguler', unit: 'kg', qty: 3.7, price: 8000 }],
    skipMinKg: false,
    note: 'Uji cetak Dev 2',
    initialPayment: { amount: 10000, method: 'cash' },
  })
}

describe('Development 2 — Failure Simulation dengan Mock Transport (Section 20)', () => {
  it('printer mati / offline: transaksi tetap tersimpan utuh dan pesan ramah ditampilkan', async () => {
    const order = makeOrderForPrint()
    const before = snapshotBusinessData()
    const offlineTransport: PrintTransportAdapter = {
      mode: 'web-bluetooth',
      isSupported: () => true,
      async send() {
        throw new PrinterError('PRINTER_OFFLINE', 'Printer tidak terhubung. Periksa daya dan jarak printer.')
      },
    }
    const mgr = new PrintJobManager(0)
    const statuses: PrintJobStatus[] = []
    const payload = encodeDocumentEscPos('receipt', order, getState().shop)
    const res = await mgr.execute(offlineTransport, payload, { onStatus: (s) => statuses.push(s) })

    expect(res.status).toBe('failed')
    expect(res.errorCode).toBe('PRINTER_OFFLINE')
    expect(res.message).toMatch(/Periksa daya/)
    expect(statuses).toContain('failed')
    expect(getOrder(order.id)?.number).toBe(order.number)
    expect(snapshotBusinessData()).toEqual(before)
  })

  it('pengiriman parsial (Bluetooth terputus di tengah): status uncertain, NO auto-retry, 0 transaksi ganda', async () => {
    const order = makeOrderForPrint()
    const before = snapshotBusinessData()
    let sendCalls = 0
    const partialTransport: PrintTransportAdapter = {
      mode: 'web-bluetooth',
      isSupported: () => true,
      async send(payload) {
        sendCalls += 1
        throw new PrinterError('PARTIAL_WRITE', 'Terputus', Math.floor(payload.length / 2))
      },
    }
    const mgr = new PrintJobManager(0)
    const payload = encodeDocumentEscPos('receipt', order, getState().shop)
    const res = await mgr.execute(partialTransport, payload)

    expect(sendCalls).toBe(1) // Tidak ada auto-retry
    expect(res.status).toBe('uncertain')
    expect(res.errorCode).toBe('PARTIAL_WRITE')
    expect(res.message).toMatch(/tercetak ganda/)
    expect(snapshotBusinessData()).toEqual(before)
  })

  it('permission ditolak & timeout: dipetakan ke pesan Bahasa Indonesia yang jelas', async () => {
    const perm = mapPrinterError(Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' }))
    expect(perm.code).toBe('PERMISSION_DENIED')
    expect(perm.message).toMatch(/Izin Bluetooth ditolak/)

    const cancel = mapPrinterError(Object.assign(new Error('User cancelled'), { name: 'NotFoundError' }))
    expect(cancel.code).toBe('USER_CANCELLED')

    const timeoutTransport: PrintTransportAdapter = {
      mode: 'web-bluetooth',
      isSupported: () => true,
      async send() {
        throw new PrinterError('TIMEOUT', 'Koneksi ke printer habis waktu.')
      },
    }
    const mgr = new PrintJobManager(0)
    const res = await mgr.execute(timeoutTransport, encodeTestPageEscPos(58))
    expect(res.status).toBe('failed')
    expect(res.errorCode).toBe('TIMEOUT')
  })

  it('double-click / concurrent print: lock _busy dan cooldown mencegah pengiriman ganda', async () => {
    let release!: () => void
    let calls = 0
    const slowTransport: PrintTransportAdapter = {
      mode: 'rawbt',
      isSupported: () => true,
      async send(payload) {
        calls += 1
        await new Promise<void>((r) => {
          release = r
        })
        return { status: 'sent', bytesSent: payload.length, totalBytes: payload.length, message: 'Terkirim' }
      },
    }

    const mgr = new PrintJobManager(5000)
    const payload = encodeTestPageEscPos(80)
    const p1 = mgr.execute(slowTransport, payload, { jobKey: 'job-1' })
    // Klik kedua saat job pertama masih berjalan
    const p2 = await mgr.execute(slowTransport, payload, { jobKey: 'job-1' })
    expect(p2.status).toBe('failed')
    expect(p2.errorCode).toBe('BUSY')
    expect(p2.message).toMatch(/sedang bekerja/)

    release()
    const r1 = await p1
    expect(r1.status).toBe('sent')
    expect(calls).toBe(1)

    // Klik ketiga langsung dengan jobKey sama dalam cooldown window -> ditolak
    const p3 = await mgr.execute(slowTransport, payload, { jobKey: 'job-1' })
    expect(p3.status).toBe('failed')
    expect(p3.errorCode).toBe('BUSY')
    expect(calls).toBe(1)
  })

  it('RawBT transport membentuk URI rawbt:base64,... valid dan status jujur sent (bukan confirmed)', async () => {
    let capturedUri = ''
    const rawbt = createRawBtTransport((uri) => {
      capturedUri = uri
    })
    const payload = encodeTestPageEscPos(58)
    const res = await rawbt.send(payload)
    expect(res.status).toBe('sent')
    expect(capturedUri.startsWith('rawbt:base64,')).toBe(true)
    const decoded = Uint8Array.from(Buffer.from(capturedUri.slice('rawbt:base64,'.length), 'base64'))
    expect(Array.from(decoded)).toEqual(Array.from(payload))
  })

  it('Native Bridge tidak tersedia & isolasi unit usaha menolak cetak lintas bisnis (Section 18)', async () => {
    const bridge = createNativeBridgeTransport()
    expect(bridge.isSupported()).toBe(false)
    const res = await bridge.send(encodeTestPageEscPos(80))
    expect(res.status).toBe('failed')
    expect(res.errorCode).toBe('BRIDGE_UNAVAILABLE')

    expect(() => assertLaundryPrintAccess('beverage')).toThrow(/unit usaha Laundry/)
    expect(() => assertLaundryPrintAccess('laundry')).not.toThrow()
  })
})

describe('Development 2 — Financial & Data Zero-Mutation Regression (Section 21)', () => {
  it('cetak pertama, cetak ulang 5x, cetak gagal, retry, ganti kertas 58/80, dan reload tidak mengubah data bisnis sedikit pun', async () => {
    const order = makeOrderForPrint()
    const before = snapshotBusinessData()
    const shop = getState().shop

    let failNext = false
    const mockTransport: PrintTransportAdapter = {
      mode: 'rawbt',
      isSupported: () => true,
      async send(payload) {
        if (failNext) {
          failNext = false
          throw new PrinterError('CONNECTION_LOST', 'Terputus')
        }
        return { status: 'sent', bytesSent: payload.length, totalBytes: payload.length, message: 'Terkirim' }
      },
    }

    const mgr = new PrintJobManager(0)

    // 1. Cetak pertama (80 mm)
    const r1 = await mgr.execute(mockTransport, encodeDocumentEscPos('receipt', order, { ...shop, paperWidth: 80 }))
    expect(r1.status).toBe('sent')

    // 2. Cetak ulang 5x (termasuk Label & Pickup, ganti kertas 58 mm <-> 80 mm)
    for (let i = 0; i < 5; i++) {
      const width = i % 2 === 0 ? 58 : 80
      const kind = i % 3 === 0 ? 'receipt' : i % 3 === 1 ? 'label' : 'pickup'
      const r = await mgr.execute(mockTransport, encodeDocumentEscPos(kind, order, { ...shop, paperWidth: width }))
      expect(r.status).toBe('sent')
    }

    // 3. Cetak gagal lalu retry manual
    failNext = true
    const failed = await mgr.execute(mockTransport, encodeDocumentEscPos('receipt', order, shop))
    expect(failed.status).toBe('failed')
    const retried = await mgr.execute(mockTransport, encodeDocumentEscPos('receipt', order, shop))
    expect(retried.status).toBe('sent')

    // 4. Simulasi refresh / reload halaman
    const reloaded = hydrateState(serializeState(getState()), getState())
    expect(reloaded.orders.find((o) => o.id === order.id)).toEqual(order)

    // 5. Konfigurasi printer default tetap aman & tidak mengandung data transaksi
    const cfg = loadPrinterConfig()
    expect(cfg.receiptFormat).toBe(defaultPrinterConfig().receiptFormat)
    expect(JSON.stringify(cfg)).not.toContain(order.number)
    expect(JSON.stringify(cfg)).not.toContain(order.customerName)

    // 6. Verifikasi ZERO mutasi pada seluruh data bisnis
    expect(snapshotBusinessData()).toEqual(before)
  })
})
