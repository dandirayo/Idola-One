// Development 2G — Golden Master ESC/POS & Receipt Parity Tests
// Memverifikasi kesamaan byte-for-byte terhadap referensi asli LaundryApp (commit 75bbb45):
//  - bluetooth_receipt_printer.dart
//  - receipt_preview_sheet.dart
//  - printer_page.dart
//  - test/receipt_bytes_test.dart & test/receipt_print_flow_test.dart

import { describe, expect, it } from 'vitest'
import {
  buildLaundryAppPreviewLines,
  bytesToBase64,
  encodeDocumentEscPos,
  encodeTestPageEscPos,
  formatThermalDateTime,
  formatThermalQty,
  formatThermalRupiah,
  laundryLabelLines,
  PAPER_PROFILES,
  rasterizeRgbaToEscPos,
  receiptBytes,
  receiptBytesWithLogo,
  signedThermalAmount,
  standardReceiptLines,
  styledReceiptBytes,
  thermalTestPrintLines,
  wrapPrintableWords,
} from './escpos'
import type { ReceiptOrder, ShopInfo } from './receipt'

const shop = (paperWidth: 58 | 80 = 80, extra: Partial<ShopInfo> = {}): ShopInfo => ({
  name: 'Idola Laundry',
  phone: '0812-0000-0000',
  address: 'Jl. Contoh Laundry No. 1',
  footer: 'Terima kasih',
  paperWidth,
  ...extra,
})

const synthOrder = (extra: Partial<ReceiptOrder> = {}): ReceiptOrder => ({
  number: 'IDL-20260918-00001',
  customerName: 'Ayu CS',
  createdAt: new Date(2026, 8, 18, 9, 15).toISOString(),
  items: [
    {
      name: 'Cuci Kering Lipat Express',
      unit: 'kg',
      qty: 9.6,
      price: 6000,
    },
  ],
  total: 58000, // itemSubtotal 57600 + roundingAdjustment +400
  paid: 29000,
  note: 'Jangan pakai pewangi',
  skipMinKg: false,
  cashier: 'Idola',
  ...extra,
})

const bytesToAscii = (bytes: Uint8Array) => String.fromCharCode(...bytes)

describe('Formatters parity dengan LaundryApp extensions', () => {
  it('formatThermalRupiah: tanpa spasi setelah Rp persis currency_extensions.dart', () => {
    expect(formatThermalRupiah(0)).toBe('Rp0')
    expect(formatThermalRupiah(28000)).toBe('Rp28.000')
    expect(formatThermalRupiah(12500000)).toBe('Rp12.500.000')
    expect(signedThermalAmount(400)).toBe('+Rp400')
    expect(signedThermalAmount(-500)).toBe('-Rp500')
  })

  it('formatThermalQty: titik desimal & unit KAPITAL persis quantity_extensions.dart', () => {
    expect(formatThermalQty(3, 'kg')).toBe('3 KG')
    expect(formatThermalQty(9.6, 'kg')).toBe('9.6 KG')
    expect(formatThermalQty(3.75, 'kg')).toBe('3.75 KG')
    expect(formatThermalQty(2, 'pcs')).toBe('2 PCS')
    expect(formatThermalQty(1, 'pasang')).toBe('1 PASANG')
  })

  it('formatThermalDateTime: d MMMM y HH.mm persis date_time_extensions.dart', () => {
    expect(formatThermalDateTime(new Date(2026, 8, 18, 9, 5))).toBe('18 September 2026 09.05')
    expect(formatThermalDateTime(new Date(2026, 10, 16, 8, 10))).toBe('16 November 2026 08.10')
  })
})

describe('ESC/POS byte-for-byte parity dengan LaundryApp/test/receipt_bytes_test.dart', () => {
  it('baris panjang dibungkus tepat selebar kolom 58 mm (32) dan 80 mm (48) tanpa kehilangan karakter', () => {
    for (const width of [58, 80] as const) {
      const source = `Laundry ${'1234567890'.repeat(10)}`
      const raw = receiptBytes([source], width)
      // Header persis [27, 64, 27, 77, 0, 27, 97, 0]
      expect(Array.from(raw.slice(0, 8))).toEqual([27, 64, 27, 77, 0, 27, 97, 0])
      // Trailer 3x LF
      expect(Array.from(raw.slice(-3))).toEqual([10, 10, 10])
      const payload = bytesToAscii(raw.slice(8))
      const lines = payload.split('\n')
      expect(lines.join('')).toBe(source)
      expect(lines.every((l) => l.length <= PAPER_PROFILES[width].columns)).toBe(true)
    }
  })

  it('teks pelanggan tidak dapat menyuntikkan perintah kontrol ESC/POS (0x1B / 0x1D / emoji)', () => {
    const payload = Array.from(receiptBytes(['Nama\x1b@\x1dV\nTest 😊'], 80).slice(8))
    expect(payload).not.toContain(27)
    expect(payload).not.toContain(29)
    expect(String.fromCharCode(...payload).startsWith('Nama @ V Test  \n')).toBe(true)
  })

  it('styledReceiptBytes memakai GS ! 17 (2x2) dan word-wrap 16 kolom di 58 mm persis receipt_print_flow_test.dart', () => {
    const bytes = styledReceiptBytes([{ text: 'Cuci Kering Lipat Express', large: true }], 58)
    expect(Array.from(bytes.slice(0, 5))).toEqual([27, 64, 27, 77, 0])
    expect(Array.from(bytes)).toContain(29)
    // Mengandung sequence [29, 33, 17]
    const hasDoubleSize = bytes.some((b, i) => b === 29 && bytes[i + 1] === 33 && bytes[i + 2] === 17)
    expect(hasDoubleSize).toBe(true)
    expect(bytesToAscii(bytes)).toContain('Cuci Kering\nLipat Express\n')
    // Trailer reset + 3x LF persis bluetooth_receipt_printer.dart:184
    expect(Array.from(bytes.slice(-12))).toEqual([27, 69, 0, 29, 33, 0, 27, 97, 0, 10, 10, 10])
  })

  it('rasterizeRgbaToEscPos menghasilkan GS v 0 dengan auto-crop whitespace dan receiptBytesWithLogo menyusun header persis', () => {
    // 16x16 putih dengan kotak hitam 4x4 di tengah (x:6..9, y:6..9)
    const w = 16
    const h = 16
    const rgba = new Uint8ClampedArray(w * h * 4).fill(255)
    for (let y = 6; y <= 9; y++) {
      for (let x = 6; x <= 9; x++) {
        const off = (y * w + x) * 4
        rgba[off] = 0
        rgba[off + 1] = 0
        rgba[off + 2] = 0
        rgba[off + 3] = 255
      }
    }
    const raster = rasterizeRgbaToEscPos(rgba, w, h)
    // GS v 0 header: [29, 118, 48, 0, xL, xH, yL, yH]
    expect(Array.from(raster.slice(0, 4))).toEqual([29, 118, 48, 0])
    // Crop (6-3=3 .. 9+3=12 -> 10px -> widthBytes=2, height=10)
    expect(raster[4]).toBe(2)
    expect(raster[5]).toBe(0)
    expect(raster[6]).toBe(10)
    expect(raster[7]).toBe(0)
    expect(raster.length).toBe(8 + 2 * 10)

    const withLogo = receiptBytesWithLogo(['IDOLA LAUNDRY'], 80, raster)
    expect(Array.from(withLogo.slice(0, 5))).toEqual([27, 64, 27, 97, 1])
    expect(Array.from(withLogo.slice(5, 5 + raster.length))).toEqual(Array.from(raster))
    expect(Array.from(withLogo.slice(5 + raster.length, 5 + raster.length + 3))).toEqual([27, 97, 0])
  })
})

describe('Golden Master Fixtures — Nota Pelanggan, Label Cucian, Bukti Pengambilan & Cetak Tes (58 mm & 80 mm)', () => {
  it('Nota Pelanggan (DP + Pembulatan + Catatan): urutan, teks, tanda baca, dan nominal 100% identik LaundryApp', () => {
    const lines80 = standardReceiptLines(synthOrder(), 'customer', shop(80), 80)
    expect(lines80).toEqual([
      'IDOLA LAUNDRY',
      'IDOLA LAUNDRY',
      'Jl. Contoh Laundry No. 1',
      'NOTA PESANAN',
      '-'.repeat(48),
      'No. Nota: IDL-20260918-00001',
      'Tgl Masuk: 18 September 2026 09.15',
      'Pelanggan: Ayu CS',
      'Kasir: Idola',
      '-'.repeat(48),
      'Cuci Kering Lipat Express',
      '9.6 KG x Rp6.000',
      'Jumlah: Rp57.600',
      '-'.repeat(48),
      'CATATAN: Jangan pakai pewangi',
      '-'.repeat(48),
      'Subtotal: Rp57.600',
      'Pembulatan: +Rp400',
      'Total: Rp58.000',
      'Dibayar: Rp29.000',
      'Sisa: Rp29.000',
      'Status Bayar: DP',
      '-'.repeat(48),
      'Simpan nota ini sebagai bukti pesanan.',
    ])

    // 58 mm: separator tepat 32 karakter
    const lines58 = standardReceiptLines(synthOrder(), 'customer', shop(58), 58)
    expect(lines58[4]).toBe('-'.repeat(32))
    expect(lines58).not.toContain('REPRINT')
    expect(lines58).not.toContain('COPY')
  })

  it('Nota Lunas, Belum Bayar, Banyak Layanan, Data Opsional Kosong, & Nominal Besar', () => {
    // Lunas tanpa pembulatan, tanpa catatan, alamat kosong
    const lunas = standardReceiptLines(
      synthOrder({
        items: [
          { name: 'Bed Cover Besar', unit: 'pcs', qty: 3, price: 35000 },
          { name: 'Jas Cuci Setrika', unit: 'pcs', qty: 2, price: 30000 },
        ],
        total: 165000,
        paid: 165000,
        note: '   ',
        cashier: undefined,
      }),
      'customer',
      shop(80, { address: '' }),
      80,
    )
    expect(lunas[2]).toBe('')
    expect(lunas[3]).toBe('NOTA LUNAS')
    expect(lunas).toContain('Kasir: -')
    expect(lunas).not.toContain('Subtotal: Rp165.000')
    expect(lunas.some((l) => l.startsWith('CATATAN:'))).toBe(false)
    expect(lunas).toContain('Total: Rp165.000')
    expect(lunas).toContain('Sisa: Rp0')
    expect(lunas).toContain('Status Bayar: LUNAS')

    // Belum bayar nominal besar + banyak item (nota panjang)
    const manyItems = Array.from({ length: 12 }, (_, i) => ({
      name: `Layanan Panjang Nomor ${i + 1} Khusus Perawatan Premium`,
      unit: 'pcs' as const,
      qty: 10,
      price: 100000,
    }))
    const big = standardReceiptLines(
      synthOrder({
        number: 'IDL-20261222-999999-LONG',
        customerName: 'Muhammad Rizky Fadillah Kusumawardhana Putra',
        items: manyItems,
        total: 12000000,
        paid: 0,
        note: 'Catatan sangat panjang untuk memastikan seluruh teks tetap terbawa tanpa hilang pada 58 mm maupun 80 mm.',
      }),
      'customer',
      shop(58, { address: 'Jl. Raya Kemerdekaan Panjang Nomor 12345 Kelurahan Contoh Kecamatan Contoh' }),
      58,
    )
    expect(big).toContain('Total: Rp12.000.000')
    expect(big).toContain('Status Bayar: BELUM BAYAR')
    const encoded58 = receiptBytes(big, 58)
    expect(encoded58.length).toBeGreaterThan(500)
  })

  it('Bukti Pengambilan: heading, Status Barang: SUDAH DIAMBIL, & footer persis LaundryApp', () => {
    const pickup = standardReceiptLines(synthOrder({ paid: 58000 }), 'pickup', shop(80), 80)
    expect(pickup[3]).toBe('TANDA TERIMA PENGAMBILAN')
    expect(pickup).toContain('Status Barang: SUDAH DIAMBIL')
    expect(pickup.at(-1)).toBe('Bukti barang telah diterima pelanggan.')
  })

  it('Label Cucian: struktur, skala 2x2 di 80 mm & nomor normal di 58 mm persis LaundryApp', () => {
    const label58 = laundryLabelLines(synthOrder(), 58)
    expect(label58[0]).toEqual({ text: 'LABEL CUCIAN', bold: true, large: true, align: 'center' })
    expect(label58[1]).toEqual({ text: 'IDL-20260918-00001', bold: true, large: false, align: 'center' })
    expect(label58[2]).toEqual({ text: 'AYU CS', bold: true, large: true, align: 'center' })
    expect(label58[3]).toEqual({ text: 'BERAT / JUMLAH', bold: true, large: false, align: 'left' })
    expect(label58[4]).toEqual({ text: '9.6 KG', bold: true, large: true, align: 'left' })
    expect(label58[5]).toEqual({ text: 'Cuci Kering Lipat Express', bold: true, large: false, align: 'left' })
    expect(label58[6]).toEqual({ text: 'BAYAR: DP', bold: true, large: true, align: 'left' })
    expect(label58[7]).toEqual({ text: 'SISA: Rp29.000', bold: true, large: false, align: 'left' })
    expect(label58[8]).toEqual({ text: 'CATATAN:', bold: true, large: true, align: 'left' })
    expect(label58[9]).toEqual({ text: 'JANGAN PAKAI PEWANGI', bold: true, large: true, align: 'left' })

    const label80 = laundryLabelLines(synthOrder(), 80)
    expect(label80[1].large).toBe(true)
  })

  it('Cetak Tes persis LaundryApp/printer_page.dart:172-179 pada 58 mm dan 80 mm', () => {
    expect(thermalTestPrintLines(80)).toEqual([
      'IDOLA LAUNDRY',
      'TES PRINTER THERMAL',
      '-'.repeat(48),
      'Koneksi Bluetooth berhasil.',
      '0123456789',
      'Terima kasih',
    ])
    expect(thermalTestPrintLines(58)[2]).toBe('-'.repeat(32))
    const encoded = encodeTestPageEscPos(58)
    expect(bytesToAscii(encoded)).toContain('TES PRINTER THERMAL\n')
  })

  it('Cetak ulang menghasilkan payload byte 100% identik, dan Base64 dapat didekode ulang tanpa korupsi', () => {
    const first = encodeDocumentEscPos('receipt', synthOrder(), shop(80))
    const reprint = encodeDocumentEscPos('receipt', synthOrder(), shop(80))
    expect(Array.from(reprint)).toEqual(Array.from(first))

    const b64 = bytesToBase64(first)
    const decoded = Uint8Array.from(Buffer.from(b64, 'base64'))
    expect(Array.from(decoded)).toEqual(Array.from(first))
  })

  it('buildLaundryAppPreviewLines mematuhi batas kolom 32/48 (normal) dan 16/24 (2x2 large)', () => {
    for (const width of [58, 80] as const) {
      const s = shop(width)
      const o = synthOrder({
        customerName: 'Nama Pelanggan Sangat Panjang Sekali Untuk Pengujian Wrapping',
        note: 'Catatan operasional super panjang tanpa jeda-kataterlalupanjangsekali',
      })
      for (const kind of ['receipt', 'label', 'pickup'] as const) {
        const lines = buildLaundryAppPreviewLines(kind, o, s, true)
        for (const l of lines) {
          const max = l.large ? PAPER_PROFILES[width].largeColumns : PAPER_PROFILES[width].columns
          expect(l.text.length, `${kind}@${width}mm "${l.text}"`).toBeLessThanOrEqual(max)
        }
      }
    }
    expect(wrapPrintableWords('   ', 16)).toEqual([''])
  })
})
