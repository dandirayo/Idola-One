// Jadwal shift mingguan berulang, shift lintas hari (opsional), durasi kerja, dan aturan keterlambatan (SHF-01, ATT-01).

export interface ShiftSlot {
  start: string // 'HH:mm'
  end: string // 'HH:mm'
  /** Opsional: true bila shift melewati tengah malam (misal 20:00 sampai 04:00 hari berikutnya). */
  overnight?: boolean
}

/** Hari dalam seminggu, Senin = 0 sampai Minggu = 6. */
export const weekdayNames = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'] as const

/** Toleransi keterlambatan dalam menit. Di bawah ini dianggap tepat waktu. */
export const LATE_TOLERANCE_MIN = 10

/** Batas maksimum (jam) sesi absen masuk masih dianggap aktif untuk absen pulang lintas hari. */
export const MAX_OPEN_SESSION_HOURS = 18

export const shiftPresets: Record<string, ShiftSlot | null> = {
  libur: null,
  pagi: { start: '08:00', end: '16:00' },
  siang: { start: '13:00', end: '21:00' },
  malam: { start: '20:00', end: '04:00', overnight: true },
}

export function weekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7
}

const HHMM = /^([01]\d|2[0-3]):([0-5]\d)$/

export function minutesOf(hhmm: string): number {
  const m = HHMM.exec(hhmm)
  if (!m) throw new Error('Jam harus berformat HH:mm.')
  return Number(m[1]) * 60 + Number(m[2])
}

/**
 * Memvalidasi satu shift.
 * - Default (overnight falsy): jam selesai harus setelah jam mulai pada hari yang sama.
 * - Shift lintas hari (overnight: true): jam mulai dan selesai tidak boleh sama, dan jam selesai boleh lebih kecil dari jam mulai.
 */
export function validateSlot(slot: ShiftSlot): string | null {
  if (!HHMM.test(slot.start) || !HHMM.test(slot.end)) return 'Jam harus berformat HH:mm.'
  const startMin = minutesOf(slot.start)
  const endMin = minutesOf(slot.end)
  if (slot.overnight) {
    if (startMin === endMin) return 'Jam mulai dan jam selesai tidak boleh sama.'
    return null
  }
  if (endMin <= startMin) return 'Jam selesai harus setelah jam mulai.'
  return null
}

/**
 * Menit keterlambatan. Bila masuk lebih dari toleransi setelah jam mulai,
 * keterlambatan dihitung penuh dari jam mulai. Tanpa jadwal (libur), tidak ada keterlambatan.
 */
export function lateMinutes(slot: ShiftSlot | null | undefined, checkIn: Date): number {
  if (!slot) return 0
  const actual = checkIn.getHours() * 60 + checkIn.getMinutes()
  const diff = actual - minutesOf(slot.start)
  return diff > LATE_TOLERANCE_MIN ? diff : 0
}

/** Durasi kerja bersih dalam menit antara checkIn dan checkOut. Null bila belum pulang atau tidak valid. */
export function workDurationMinutes(checkInIso: string, checkOutIso?: string): number | null {
  if (!checkOutIso) return null
  const start = new Date(checkInIso).getTime()
  const end = new Date(checkOutIso).getTime()
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null
  return Math.round((end - start) / 60_000)
}

export function formatDuration(minutes: number | null): string {
  if (minutes === null || !Number.isFinite(minutes) || minutes < 0) return '—'
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m} mnt`
  if (m === 0) return `${h} jam`
  return `${h}j ${m}m`
}

/** Apakah sesi absen masuk (belum pulang) masih dalam jendela aktif lintas hari (<= MAX_OPEN_SESSION_HOURS). */
export function isOpenSessionActive(checkInIso: string, now: Date = new Date(), maxHours = MAX_OPEN_SESSION_HOURS): boolean {
  const start = new Date(checkInIso).getTime()
  if (Number.isNaN(start)) return false
  const diffMs = now.getTime() - start
  return diffMs >= 0 && diffMs <= maxHours * 3_600_000
}

export function slotLabel(slot: ShiftSlot | null | undefined): string {
  if (!slot) return 'Libur'
  return slot.overnight ? `${slot.start}–${slot.end} (+1h)` : `${slot.start}–${slot.end}`
}

/** Kunci tanggal lokal YYYY-MM-DD. */
export function dateKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
