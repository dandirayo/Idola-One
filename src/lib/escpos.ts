// Engine cetak thermal ESC/POS & format nota Golden Reference.
// Porting presisi byte-for-byte dari LaundryApp (commit 75bbb45):
//   - laundry_app_flutter/lib/core/services/bluetooth_receipt_printer.dart
//   - laundry_app_flutter/lib/features/orders/presentation/receipt_preview_sheet.dart
//   - laundry_app_flutter/lib/features/printer/presentation/printer_page.dart
//   - laundry_app_flutter/lib/core/extensions/{currency,date_time,quantity}_extensions.dart
//
// Printer hanya menampilkan data transaksi sah yang sudah tersimpan;
// tidak pernah menghitung ulang total atau memutasi data bisnis.

import { lineAmount, paymentStatus, paymentStatusLabel } from '@/lib/orders'
import { BRAND, COLUMNS, type DocKind, type Line, type PaperWidth, type ReceiptOrder, type ShopInfo } from '@/lib/receipt'

export type ThermalTextAlign = 'left' | 'center' | 'right'

export interface ThermalPrintLine {
  text: string
  bold?: boolean
  large?: boolean
  align?: ThermalTextAlign
}

export interface PaperProfile {
  widthMm: PaperWidth
  columns: number
  largeColumns: number
  logoTargetWidthPx: number
}

export const PAPER_PROFILES: Record<PaperWidth, PaperProfile> = {
  58: { widthMm: 58, columns: 32, largeColumns: 16, logoTargetWidthPx: 224 },
  80: { widthMm: 80, columns: 48, largeColumns: 24, logoTargetWidthPx: 320 },
}

const ALIGN_BYTE: Record<ThermalTextAlign, number> = {
  left: 0,
  center: 1,
  right: 2,
}

const MONTHS_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const

/** Format Rupiah persis LaundryApp (`currency_extensions.dart`): "Rp28.000" tanpa spasi. */
export function formatThermalRupiah(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0)
  const sign = rounded < 0 ? '-' : ''
  const absStr = Math.abs(rounded).toString()
  const withDots = absStr.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${sign}Rp${withDots}`
}

/** Format berat/jumlah persis LaundryApp (`quantity_extensions.dart`): titik desimal + UNIT KAPITAL. */
export function formatThermalQty(quantity: number, unit: string): string {
  const normalizedUnit = unit.trim().toUpperCase()
  const hasFraction = quantity % 1 !== 0
  const quantityText = hasFraction
    ? quantity.toFixed(2).replace(/0$/, '')
    : String(Math.round(quantity))
  return `${quantityText} ${normalizedUnit}`
}

/** Format tanggal & jam persis LaundryApp (`date_time_extensions.dart`): "16 November 2026 08.10". */
export function formatThermalDateTime(value: string | Date): string {
  const d = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  const day = d.getDate()
  const month = MONTHS_ID[d.getMonth()]
  const year = d.getFullYear()
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${day} ${month} ${year} ${hh}.${mm}`
}

/** Format nominal bertanda persis `_signedAmount` di `receipt_preview_sheet.dart`. */
export function signedThermalAmount(amount: number): string {
  return `${amount > 0 ? '+' : '-'}${formatThermalRupiah(Math.abs(amount))}`
}

/**
 * Menyusun baris Nota Pelanggan atau Bukti Pengambilan persis `standardReceiptLines`
 * di `LaundryApp/receipt_preview_sheet.dart:214-263`.
 */
export function standardReceiptLines(
  order: ReceiptOrder,
  copy: 'customer' | 'pickup',
  shop: Pick<ShopInfo, 'name' | 'address'>,
  paperWidth: PaperWidth = 80,
): string[] {
  const columns = PAPER_PROFILES[paperWidth].columns
  const separator = '-'.repeat(columns)
  const remaining = Math.max(0, order.total - order.paid)
  const heading =
    copy === 'pickup'
      ? 'TANDA TERIMA PENGAMBILAN'
      : remaining === 0
        ? 'NOTA LUNAS'
        : 'NOTA PESANAN'

  const itemSubtotal = order.items.reduce((sum, item) => sum + lineAmount(item.qty, item.price), 0)
  const roundingAdjustment = order.total - itemSubtotal
  const payLabel = paymentStatusLabel[paymentStatus(order.total, order.paid)].toUpperCase()
  const employeeName = order.cashier?.trim() || '-'
  const trimmedNote = (order.note ?? '').trim()

  const lines: string[] = [
    BRAND,
    shop.name.toUpperCase(),
    shop.address,
    heading,
    separator,
    `No. Nota: ${order.number}`,
    `Tgl Masuk: ${formatThermalDateTime(order.createdAt)}`,
    `Pelanggan: ${order.customerName}`,
    `Kasir: ${employeeName}`,
    separator,
  ]

  for (const item of order.items) {
    const itemTotal = lineAmount(item.qty, item.price)
    lines.push(item.name)
    lines.push(`${formatThermalQty(item.qty, item.unit)} x ${formatThermalRupiah(item.price)}`)
    lines.push(`Jumlah: ${formatThermalRupiah(itemTotal)}`)
  }

  if (trimmedNote.length > 0) {
    lines.push(separator)
    lines.push(`CATATAN: ${trimmedNote}`)
  }

  lines.push(separator)

  if (roundingAdjustment !== 0) {
    lines.push(`Subtotal: ${formatThermalRupiah(itemSubtotal)}`)
    lines.push(`Pembulatan: ${signedThermalAmount(roundingAdjustment)}`)
  }

  lines.push(`Total: ${formatThermalRupiah(order.total)}`)
  lines.push(`Dibayar: ${formatThermalRupiah(order.paid)}`)
  lines.push(`Sisa: ${formatThermalRupiah(remaining)}`)
  lines.push(`Status Bayar: ${payLabel}`)

  if (copy === 'pickup') {
    lines.push('Status Barang: SUDAH DIAMBIL')
  }

  lines.push(separator)
  lines.push(
    copy === 'pickup'
      ? 'Bukti barang telah diterima pelanggan.'
      : 'Simpan nota ini sebagai bukti pesanan.',
  )

  return lines
}

/**
 * Menyusun baris Label Cucian persis `laundryLabelLines`
 * di `LaundryApp/receipt_preview_sheet.dart:265-312`.
 */
export function laundryLabelLines(
  order: ReceiptOrder,
  paperWidth: PaperWidth = 80,
): ThermalPrintLine[] {
  const remaining = Math.max(0, order.total - order.paid)
  const payLabel = paymentStatusLabel[paymentStatus(order.total, order.paid)].toUpperCase()
  const trimmedNote = (order.note ?? '').trim()

  const lines: ThermalPrintLine[] = [
    { text: 'LABEL CUCIAN', bold: true, large: true, align: 'center' },
    { text: order.number, bold: true, large: paperWidth === 80, align: 'center' },
    { text: order.customerName.toUpperCase(), bold: true, large: true, align: 'center' },
    { text: 'BERAT / JUMLAH', bold: true, large: false, align: 'left' },
  ]

  for (const item of order.items) {
    lines.push({ text: formatThermalQty(item.qty, item.unit), bold: true, large: true, align: 'left' })
    lines.push({ text: item.name, bold: true, large: false, align: 'left' })
  }

  lines.push({ text: `BAYAR: ${payLabel}`, bold: true, large: true, align: 'left' })
  lines.push({ text: `SISA: ${formatThermalRupiah(remaining)}`, bold: true, large: false, align: 'left' })

  if (trimmedNote.length > 0) {
    lines.push({ text: 'CATATAN:', bold: true, large: true, align: 'left' })
    lines.push({ text: trimmedNote.toUpperCase(), bold: true, large: true, align: 'left' })
  }

  return lines
}

/** Baris Cetak Tes persis `LaundryApp/printer_page.dart:172-179` (separator mengikuti lebar kertas). */
export function thermalTestPrintLines(paperWidth: PaperWidth = 80): string[] {
  const columns = PAPER_PROFILES[paperWidth].columns
  return [
    BRAND,
    'TES PRINTER THERMAL',
    '-'.repeat(columns),
    'Koneksi Bluetooth berhasil.',
    '0123456789',
    'Terima kasih',
  ]
}

/**
 * Sanitasi karakter ke ASCII printable (32..126) persis LaundryApp.
 * Mencegah input pelanggan menyisipkan byte perintah ESC/POS (0x1B, 0x1D, dll.).
 */
export function sanitizeAsciiBytes(text: string): number[] {
  const out: number[] = []
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 32
    out.push(code >= 32 && code <= 126 ? code : 32)
  }
  return out
}

/** Porting persis `_wrapPrintableWords` di `LaundryApp/bluetooth_receipt_printer.dart:188-218`. */
export function wrapPrintableWords(text: string, columns: number): string[] {
  const safe = String.fromCharCode(...sanitizeAsciiBytes(text)).trim()
  if (!safe) return ['']
  const result: string[] = []
  let current = ''
  for (let word of safe.split(/\s+/)) {
    while (word.length > columns) {
      if (current.length > 0) {
        result.push(current)
        current = ''
      }
      result.push(word.slice(0, columns))
      word = word.slice(columns)
    }
    if (!word) continue
    if (!current) {
      current = word
    } else if (current.length + word.length + 1 <= columns) {
      current = `${current} ${word}`
    } else {
      result.push(current)
      current = word
    }
  }
  if (current) result.push(current)
  return result
}

/**
 * Porting persis `receiptBytes` di `LaundryApp/bluetooth_receipt_printer.dart:150-165`.
 * Header: ESC @ (27,64), ESC M 0 Font A (27,77,0), ESC a 0 Left (27,97,0).
 * Trailer: 3x LF (10,10,10).
 */
export function receiptBytes(lines: string[], paperWidth: PaperWidth = 80): Uint8Array {
  const columns = COLUMNS[paperWidth]
  const bytes: number[] = [27, 64, 27, 77, 0, 27, 97, 0]
  for (const line of lines) {
    const safe = sanitizeAsciiBytes(line)
    if (safe.length === 0) {
      bytes.push(10)
      continue
    }
    for (let start = 0; start < safe.length; start += columns) {
      const end = Math.min(start + columns, safe.length)
      for (let i = start; i < end; i++) bytes.push(safe[i])
      bytes.push(10)
    }
  }
  bytes.push(10, 10, 10)
  return new Uint8Array(bytes)
}

/**
 * Porting persis `styledReceiptBytes` di `LaundryApp/bluetooth_receipt_printer.dart:169-186`.
 * Large memakai GS ! 17 (2x lebar, 2x tinggi -> columns / 2).
 * Trailer: bold off, normal size, align left, 3x LF.
 */
export function styledReceiptBytes(
  lines: ThermalPrintLine[],
  paperWidth: PaperWidth = 80,
): Uint8Array {
  const columns = COLUMNS[paperWidth]
  const bytes: number[] = [27, 64, 27, 77, 0]
  for (const line of lines) {
    const align = line.align ?? 'left'
    const bold = Boolean(line.bold)
    const large = Boolean(line.large)
    bytes.push(27, 97, ALIGN_BYTE[align], 27, 69, bold ? 1 : 0)
    bytes.push(29, 33, large ? 17 : 0)
    const lineColumns = large ? Math.floor(columns / 2) : columns
    for (const segment of wrapPrintableWords(line.text, lineColumns)) {
      for (let i = 0; i < segment.length; i++) bytes.push(segment.charCodeAt(i))
      bytes.push(10)
    }
  }
  bytes.push(27, 69, 0, 29, 33, 0, 27, 97, 0, 10, 10, 10)
  return new Uint8Array(bytes)
}

/**
 * Porting persis algoritma raster logo `_logoRasterBytes` (`bluetooth_receipt_printer.dart:243-316`).
 * Mengubah buffer RGBA menjadi perintah ESC/POS `GS v 0` (29, 118, 48, 0, xL, xH, yL, yH, ...data)
 * dengan auto-crop whitespace (threshold luminance < 175) dan margin 3 px.
 */
export function rasterizeRgbaToEscPos(
  rgba: Uint8ClampedArray | Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) return new Uint8Array(0)

  const isDark = (x: number, y: number): boolean => {
    const offset = (y * width + x) * 4
    const r = rgba[offset]
    const g = rgba[offset + 1]
    const b = rgba[offset + 2]
    const alpha = rgba[offset + 3] / 255
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) * alpha + 255 * (1 - alpha)
    return luminance < 175
  }

  let left = width
  let top = height
  let right = -1
  let bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isDark(x, y)) continue
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    }
  }
  if (right < left || bottom < top) return new Uint8Array(0)

  left = Math.max(0, Math.min(width - 1, left - 3))
  right = Math.max(0, Math.min(width - 1, right + 3))
  top = Math.max(0, Math.min(height - 1, top - 3))
  bottom = Math.max(0, Math.min(height - 1, bottom + 3))

  const widthBytes = Math.floor((right - left + 8) / 8)
  const imageHeight = bottom - top + 1
  const raster = new Uint8Array(widthBytes * imageHeight)

  for (let y = top; y <= bottom; y++) {
    for (let x = left; x <= right; x++) {
      if (isDark(x, y)) {
        const idx = (y - top) * widthBytes + Math.floor((x - left) / 8)
        raster[idx] |= 0x80 >> ((x - left) % 8)
      }
    }
  }

  const out = new Uint8Array(8 + raster.length)
  out[0] = 29
  out[1] = 118
  out[2] = 48
  out[3] = 0
  out[4] = widthBytes & 0xff
  out[5] = (widthBytes >> 8) & 0xff
  out[6] = imageHeight & 0xff
  out[7] = (imageHeight >> 8) & 0xff
  out.set(raster, 8)
  return out
}

/**
 * Porting persis `receiptBytesWithLogo` (`bluetooth_receipt_printer.dart:220-241`).
 * Bila logoRaster kosong/tidak tersedia, otomatis jatuh ke `receiptBytes`.
 */
export function receiptBytesWithLogo(
  lines: string[],
  paperWidth: PaperWidth = 80,
  logoRaster?: Uint8Array,
): Uint8Array {
  const body = receiptBytes(lines, paperWidth)
  if (!logoRaster || logoRaster.length === 0) return body
  const prefix = new Uint8Array([27, 64, 27, 97, 1])
  const alignLeft = new Uint8Array([27, 97, 0])
  const bodyAfterInit = body.slice(8)
  const out = new Uint8Array(prefix.length + logoRaster.length + alignLeft.length + bodyAfterInit.length)
  let pos = 0
  out.set(prefix, pos)
  pos += prefix.length
  out.set(logoRaster, pos)
  pos += logoRaster.length
  out.set(alignLeft, pos)
  pos += alignLeft.length
  out.set(bodyAfterInit, pos)
  return out
}

/** Encode satu dokumen pesanan Idola One menjadi payload ESC/POS persis LaundryApp. */
export function encodeDocumentEscPos(
  kind: DocKind,
  order: ReceiptOrder,
  shop: ShopInfo,
  options?: { logoRaster?: Uint8Array },
): Uint8Array {
  if (kind === 'label') {
    return styledReceiptBytes(laundryLabelLines(order, shop.paperWidth), shop.paperWidth)
  }
  const copy = kind === 'pickup' ? 'pickup' : 'customer'
  const lines = standardReceiptLines(order, copy, shop, shop.paperWidth)
  return receiptBytesWithLogo(lines, shop.paperWidth, options?.logoRaster)
}

/** Encode halaman cetak tes menjadi payload ESC/POS persis LaundryApp. */
export function encodeTestPageEscPos(paperWidth: PaperWidth = 80): Uint8Array {
  return receiptBytes(thermalTestPrintLines(paperWidth), paperWidth)
}

/**
 * Mengonversi format Golden Reference LaundryApp menjadi array `Line[]` untuk
 * pratinjau layar dan jalur cetak browser agar satu sumber data konsisten 100%.
 */
export function buildLaundryAppPreviewLines(
  kind: DocKind,
  order: ReceiptOrder,
  shop: ShopInfo,
  includeLogo = true,
): Line[] {
  const cols = COLUMNS[shop.paperWidth]
  if (kind === 'label') {
    const out: Line[] = []
    for (const line of laundryLabelLines(order, shop.paperWidth)) {
      const limit = line.large ? Math.floor(cols / 2) : cols
      for (const seg of wrapPrintableWords(line.text, limit)) {
        out.push({
          text: seg,
          bold: Boolean(line.bold),
          large: Boolean(line.large),
          center: line.align === 'center',
        })
      }
    }
    return out
  }

  const copy = kind === 'pickup' ? 'pickup' : 'customer'
  const rawLines = standardReceiptLines(order, copy, shop, shop.paperWidth)
  const out: Line[] = includeLogo ? [{ text: '', logo: true, center: true }] : []
  for (const line of rawLines) {
    const safe = String.fromCharCode(...sanitizeAsciiBytes(line))
    if (!safe.length) {
      out.push({ text: '' })
      continue
    }
    for (let start = 0; start < safe.length; start += cols) {
      out.push({ text: safe.slice(start, start + cols) })
    }
  }
  return out
}

/** Mengonversi Cetak Tes LaundryApp menjadi `Line[]` untuk pratinjau/browser. */
export function buildLaundryAppTestLines(paperWidth: PaperWidth): Line[] {
  return thermalTestPrintLines(paperWidth).map((text) => ({ text }))
}

/** Encode Uint8Array ke Base64 tanpa ketergantungan Node Buffer. */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)))
  }
  if (typeof btoa === 'function') return btoa(binary)
  // Fallback untuk runtime non-browser tanpa btoa global
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let out = ''
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0
    const n = (a << 16) | (b << 8) | c
    out += chars[(n >> 18) & 63]
    out += chars[(n >> 12) & 63]
    out += i + 1 < bytes.length ? chars[(n >> 6) & 63] : '='
    out += i + 2 < bytes.length ? chars[n & 63] : '='
  }
  return out
}

/**
 * Merender logo SVG Idola ke canvas offscreen di browser menjadi byte raster ESC/POS `GS v 0`
 * sesuai target lebar LaundryApp (320 px di 80 mm, 224 px di 58 mm).
 * Aman dipanggil di SSR/test (mengembalikan Uint8Array kosong bila canvas tidak tersedia).
 */
export async function renderDefaultLogoRaster(paperWidth: PaperWidth): Promise<Uint8Array> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return new Uint8Array(0)
  const targetWidth = PAPER_PROFILES[paperWidth].logoTargetWidthPx
  const size = Math.min(targetWidth, paperWidth === 80 ? 120 : 96)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 48 48"><rect width="48" height="48" rx="14" fill="#000"/><circle cx="24" cy="24" r="14" fill="none" stroke="#fff" stroke-width="4"/><rect x="21.5" y="16" width="5" height="16" rx="2.5" fill="#fff"/></svg>`
  const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Gagal memuat logo.'))
      el.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d')
    if (!ctx) return new Uint8Array(0)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, size, size)
    ctx.drawImage(img, 0, 0, size, size)
    const imgData = ctx.getImageData(0, 0, size, size)
    return rasterizeRgbaToEscPos(imgData.data, size, size)
  } catch {
    return new Uint8Array(0)
  }
}
