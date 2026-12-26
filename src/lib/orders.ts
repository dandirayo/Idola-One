// Aturan bisnis pesanan di sisi tampilan. Nilai di sini hanya PERKIRAAN.
// Setelah backend ada, total, nomor nota, dan status final selalu dari server.

export type Unit = 'kg' | 'pcs' | 'pasang' | 'set' | 'm' | 'm²'

/** Satuan yang boleh berpecahan (per 0,1). Sisanya bilangan bulat. */
const DECIMAL_UNITS: readonly Unit[] = ['kg', 'm', 'm²']
export const isDecimalUnit = (unit: Unit): boolean => DECIMAL_UNITS.includes(unit)

export const unitLabel: Record<Unit, string> = {
  kg: 'Kiloan (per kg)',
  pcs: 'Satuan (per pcs)',
  pasang: 'Per pasang',
  set: 'Per set',
  m: 'Per meter',
  'm²': 'Per meter persegi',
}
export type OrderStatus = 'received' | 'processing' | 'ready' | 'picked_up' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'partial' | 'paid'
export type PaymentMethod = 'cash' | 'transfer' | 'qris'

export interface LineInput {
  unit: Unit
  qty: number
  price: number
}

export const MIN_KG = 3

export const orderStatusLabel: Record<OrderStatus, string> = {
  received: 'Diterima',
  processing: 'Diproses',
  ready: 'Siap Diambil',
  picked_up: 'Diambil',
  cancelled: 'Dibatalkan',
}

export const paymentStatusLabel: Record<PaymentStatus, string> = {
  unpaid: 'Belum Bayar',
  partial: 'DP',
  paid: 'Lunas',
}

export const paymentMethodLabel: Record<PaymentMethod, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
}

/** Metode pembayaran aktif di seluruh UI aplikasi: hanya Tunai dan QRIS (tanpa Transfer). */
export const ACTIVE_PAYMENT_METHODS: readonly PaymentMethod[] = ['cash', 'qris']

/** Berat atau jumlah dalam seperseratus (0,01 kg / m / m²) sebagai bilangan bulat. */
const toHundredths = (qty: number): number => Math.round(qty * 100)

/**
 * Jumlah semua baris dalam seperseratus Rupiah (bilangan bulat). Semua hitungan
 * uang memakai bilangan bulat agar tidak terkena galat desimal, misalnya
 * 34,2 x 12.500 atau 5,99 x 7.000 tetap presisi tanpa pembulatan keliru.
 *
 * Bila total berat kiloan kurang dari 3 kg dan minimum tidak dilewati,
 * selisihnya ditagihkan pada baris kiloan pertama.
 */
function sumInHundredthRupiah(lines: LineInput[], skipMinKg: boolean): number {
  const kgHundredths = lines.filter((l) => l.unit === 'kg' && l.qty > 0).reduce((sum, l) => sum + toHundredths(l.qty), 0)
  const minHundredths = MIN_KG * 100
  const shortfall = !skipMinKg && kgHundredths > 0 && kgHundredths < minHundredths ? minHundredths - kgHundredths : 0

  let extraApplied = false
  let sum = 0
  for (const l of lines) {
    if (l.qty <= 0) continue
    let hundredths = toHundredths(l.qty)
    if (l.unit === 'kg' && shortfall > 0 && !extraApplied) {
      hundredths += shortfall
      extraApplied = true
    }
    sum += hundredths * l.price
  }
  return sum
}

/** Nilai satu baris (jumlah x harga) dalam Rupiah utuh, bebas galat desimal. */
export function lineAmount(qty: number, price: number): number {
  return Math.round((toHundredths(qty) * price) / 100)
}

/** Subtotal semua baris dalam Rupiah utuh, sebelum pembulatan ke atas. */
export function subtotal(lines: LineInput[], skipMinKg = false): number {
  return Math.round(sumInHundredthRupiah(lines, skipMinKg) / 100)
}

/** Total akhir: dibulatkan ke atas ke kelipatan Rp1.000 (dihitung dari jumlah bilangan bulat). */
export function orderTotal(lines: LineInput[], skipMinKg = false): number {
  return Math.ceil(sumInHundredthRupiah(lines, skipMinKg) / 100000) * 1000
}

export function paymentStatus(total: number, paid: number): PaymentStatus {
  if (paid <= 0) return 'unpaid'
  if (paid >= total) return 'paid'
  return 'partial'
}

/** Transisi status yang diizinkan. Pengambilan boleh walau belum lunas. */
export function nextStatuses(status: OrderStatus): OrderStatus[] {
  switch (status) {
    case 'received':
      return ['processing', 'cancelled']
    case 'processing':
      return ['ready', 'cancelled']
    case 'ready':
      return ['picked_up']
    default:
      return []
  }
}

/** Nomor telepon Indonesia ke format internasional tanpa plus, untuk tautan WhatsApp. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.startsWith('62')) return digits
  if (digits.startsWith('0')) return `62${digits.slice(1)}`
  return `62${digits}`
}

export type Speed = 'reguler' | 'express' | 'kilat'

export const speedLabel: Record<Speed, string> = { reguler: 'Reguler', express: 'Express', kilat: 'Kilat' }

/** Kecepatan layanan dari namanya (katalog lama: "... Express", "... Kilat"). */
export function serviceSpeed(name: string): Speed {
  if (/\bkilat\b/i.test(name)) return 'kilat'
  if (/\bexpress\b/i.test(name)) return 'express'
  return 'reguler'
}

/** Kecepatan pesanan = layanan tercepat di dalamnya. */
export function orderSpeed(items: { name: string }[]): Speed {
  const speeds = items.map((i) => serviceSpeed(i.name))
  return speeds.includes('kilat') ? 'kilat' : speeds.includes('express') ? 'express' : 'reguler'
}

export interface WhatsappOrderItem {
  name: string
  qty: number
  unit: string
  price: number
}

export interface WhatsappOrder {
  customer: string
  number: string
  total: number
  remaining: number
  items?: WhatsappOrderItem[]
  note?: string
}

function formatWhatsappOrderDetails(o: WhatsappOrder, rupiah: (n: number) => string): string {
  const parts: string[] = []
  if (o.items && o.items.length > 0) {
    const lines = o.items.map((it) => {
      const sub = Math.round(it.qty * it.price)
      return `- ${it.name} (${it.qty} ${it.unit} x ${rupiah(it.price)}) = ${rupiah(sub)}`
    })
    parts.push(`Rincian:\n${lines.join('\n')}`)
  }
  const cleanNote = o.note?.trim()
  if (cleanNote) {
    parts.push(`Catatan: ${cleanNote}`)
  }
  return parts.length > 0 ? `${parts.join('\n\n')}\n\n` : ''
}

/** Pesan "siap diambil" beserta rincian harga item & catatan bila ada. */
export function readyPickupMessage(o: WhatsappOrder, shopName: string, rupiah: (n: number) => string): string {
  const remainingText = o.remaining <= 0 ? 'Sudah lunas' : `Sisa pembayaran ${rupiah(o.remaining)}`
  const details = formatWhatsappOrderDetails(o, rupiah)
  return (
    `Halo ${o.customer}, pesanan ${o.number} sudah selesai dan siap diambil di ${shopName}.\n\n` +
    details +
    `Total: ${rupiah(o.total)}\n${remainingText}\n\nTerima kasih.`
  )
}

/** Pesan informasi/konfirmasi pesanan saat masih diproses (beserta rincian harga & catatan). */
export function orderProgressMessage(o: WhatsappOrder, shopName: string, statusLabel: string, rupiah: (n: number) => string): string {
  const remainingText = o.remaining <= 0 ? 'Sudah lunas' : `Sisa pembayaran ${rupiah(o.remaining)}`
  const details = formatWhatsappOrderDetails(o, rupiah)
  return (
    `Halo ${o.customer}, info pesanan ${o.number} di ${shopName} (Status: ${statusLabel}).\n\n` +
    details +
    `Total: ${rupiah(o.total)}\n${remainingText}\n\nTerima kasih.`
  )
}

/** Permintaan bayar sisa lewat Transfer atau QRIS setelah barang diambil, beserta rincian & catatan bila ada. */
export function paymentRequestMessage(o: WhatsappOrder, method: string, rupiah: (n: number) => string): string {
  const details = formatWhatsappOrderDetails(o, rupiah)
  return (
    `Halo ${o.customer}, pesanan ${o.number} sudah diambil dengan sisa pembayaran ${rupiah(o.remaining)}.\n\n` +
    details +
    `Silakan lakukan pembayaran melalui ${method}. Setelah membayar, mohon kirim bukti pembayaran melalui WhatsApp ini.\n\n` +
    'Terima kasih.'
  )
}
