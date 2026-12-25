// Pengingat jatuh tempo pesanan (misal Reguler 3 hari, Express 2 hari, Kilat 1 hari)
// dan pembungkus aman Browser Notification API.

import { dateKey } from '@/lib/shifts'

export interface ReminderOrderLike {
  id: string
  number: string
  customerName: string
  status: 'received' | 'processing' | 'ready' | 'picked_up' | 'cancelled'
  createdAt: string
  items: { serviceId: string; name: string }[]
}

export interface ReminderServiceLike {
  id: string
  estimateHours?: number
}

export interface DueOrderInfo {
  order: ReminderOrderLike
  dueDate: string
  estimateDays: number
  overdueDays: number
}

/**
 * Menentukan estimasi hari selesai pesanan:
 * - Jika layanan memiliki estimateHours, pakai ceil(estimateHours / 24)
 * - Jika nama item mengandung "kilat" -> 1 hari
 * - Jika nama item mengandung "express" -> 2 hari
 * - Default ("reguler" / lainnya) -> 3 hari
 * Jika pesanan punya beberapa item, ambil estimasi tercepat agar tidak telat.
 */
export function estimateOrderDays(
  order: Pick<ReminderOrderLike, 'items'>,
  services: readonly ReminderServiceLike[],
): number {
  if (!order.items || order.items.length === 0) return 3
  let minDays = Infinity
  for (const item of order.items) {
    const svc = services.find((s) => s.id === item.serviceId)
    let days = 3
    if (svc?.estimateHours && svc.estimateHours > 0) {
      days = Math.max(1, Math.ceil(svc.estimateHours / 24))
    } else if (/kilat/i.test(item.name)) {
      days = 1
    } else if (/express/i.test(item.name)) {
      days = 2
    }
    if (days < minDays) minDays = days
  }
  return Number.isFinite(minDays) ? minDays : 3
}

/** Tanggal jatuh tempo (YYYY-MM-DD) berdasarkan createdAt + estimasi hari (misal Reguler +3 hari). */
export function orderDueDateKey(
  order: Pick<ReminderOrderLike, 'createdAt' | 'items'>,
  services: readonly ReminderServiceLike[],
): string {
  const days = estimateOrderDays(order, services)
  const created = new Date(order.createdAt)
  // Reguler 3 hari: masuk hari ke-1 (misal Senin) -> jatuh tempo di hari ke-3 (+2 hari = Rabu)
  // atau jika tepat 3x24 jam (+3 hari). Kita pakai +(days - 1) untuk pengingat di hari ke-N agar
  // karyawan & owner sempat menyelesaikan cucian sebelum pelanggan datang mengambil!
  // Khusus 1 hari (kilat): jatuh tempo hari berikutnya (+1 hari).
  const offsetDays = days <= 1 ? 1 : days - 1
  return dateKey(new Date(created.getFullYear(), created.getMonth(), created.getDate() + offsetDays))
}

function dayDiff(fromDateKey: string, toDateKey: string): number {
  const [y1, m1, d1] = fromDateKey.split('-').map(Number)
  const [y2, m2, d2] = toDateKey.split('-').map(Number)
  const t1 = Date.UTC(y1, m1 - 1, d1)
  const t2 = Date.UTC(y2, m2 - 1, d2)
  return Math.round((t2 - t1) / 86_400_000)
}

/** Mencari semua pesanan aktif (Diterima / Diproses) yang hari ini jatuh tempo atau sudah lewat. */
export function findDueOrders(
  orders: readonly ReminderOrderLike[],
  services: readonly ReminderServiceLike[],
  now = new Date(),
): DueOrderInfo[] {
  const today = dateKey(now)
  const result: DueOrderInfo[] = []
  for (const order of orders) {
    if (order.status !== 'received' && order.status !== 'processing') continue
    const estimateDays = estimateOrderDays(order, services)
    const dueDate = orderDueDateKey(order, services)
    const overdueDays = dayDiff(dueDate, today)
    if (overdueDays >= 0) {
      result.push({ order, dueDate, estimateDays, overdueDays })
    }
  }
  return result.sort((a, b) => b.overdueDays - a.overdueDays)
}

export type BrowserNotifStatus = 'granted' | 'denied' | 'default' | 'unsupported'

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function getBrowserNotificationPermission(): BrowserNotifStatus {
  if (!isBrowserNotificationSupported()) return 'unsupported'
  return Notification.permission
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotifStatus> {
  if (!isBrowserNotificationSupported()) return 'unsupported'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

const NOTIFIED_TAGS_KEY = 'idola_one_notified_tags_v1'

function hasNotifiedTag(tag: string): boolean {
  try {
    const raw = localStorage.getItem(NOTIFIED_TAGS_KEY)
    const list: string[] = raw ? JSON.parse(raw) : []
    return list.includes(tag)
  } catch {
    return false
  }
}

function markTagNotified(tag: string) {
  try {
    const raw = localStorage.getItem(NOTIFIED_TAGS_KEY)
    const list: string[] = raw ? JSON.parse(raw) : []
    const next = [...list.filter((t) => t !== tag), tag].slice(-100)
    localStorage.setItem(NOTIFIED_TAGS_KEY, JSON.stringify(next))
  } catch {
    // Abaikan jika storage penuh / private mode
  }
}

/** Menampilkan notifikasi sistem browser jika izin sudah diberikan, dengan deduplikasi per tag. */
export function showBrowserNotification(
  title: string,
  body: string,
  tag: string,
  onClick?: () => void,
): boolean {
  if (getBrowserNotificationPermission() !== 'granted') return false
  if (hasNotifiedTag(tag)) return false
  try {
    const n = new Notification(title, { body, tag })
    markTagNotified(tag)
    if (onClick) {
      n.onclick = () => {
        window.focus()
        onClick()
        n.close()
      }
    }
    return true
  } catch {
    return false
  }
}
