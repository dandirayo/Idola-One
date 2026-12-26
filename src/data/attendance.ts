// Jadwal shift mingguan, absensi selfie lintas hari, idempotensi, dan koreksi absensi beraudit.
// Waktu absen selalu diambil dari jam sistem (meniru waktu server pada mode pratinjau), bukan isian manual karyawan.

import {
  dateKey,
  isOpenSessionActive,
  lateMinutes,
  slotLabel,
  validateSlot,
  weekdayIndex,
  weekdayNames,
  workDurationMinutes,
  type ShiftSlot,
} from '@/lib/shifts'
import { getState, makeAudit, makeNotification, shiftFor, uid, update, type AttendanceRecord } from './store'
import { DAY_OFF_WORK_BONUS } from '@/lib/requests'

/** Batas ukuran foto (karakter data URL) agar memori tidak membengkak. */
export const MAX_PHOTO_CHARS = 400_000

const MIN_CORRECTION_REASON = 5
const MAX_IDEMPOTENCY = 500
const checkInKeys = new Map<string, string>()
const checkOutKeys = new Map<string, string>()

function rememberKey(map: Map<string, string>, key: string, id: string) {
  if (map.size >= MAX_IDEMPOTENCY) {
    const oldest = map.keys().next().value
    if (oldest !== undefined) map.delete(oldest)
  }
  map.set(key, id)
}

function validatePhoto(photo: string | undefined | null): string {
  if (!photo || !photo.startsWith('data:image/')) throw new Error('Foto selfie wajib diambil.')
  if (photo.length > MAX_PHOTO_CHARS) throw new Error('Foto terlalu besar. Ambil ulang dengan resolusi lebih kecil.')
  return photo
}

/** Mengatur shift satu karyawan pada satu hari. Slot null berarti libur. Tidak mengubah histori absensi lama. */
export function setShift(employeeId: string, weekday: number, slot: ShiftSlot | null) {
  const s0 = getState()
  const employee = s0.employees.find((e) => e.id === employeeId)
  if (!employee) throw new Error('Karyawan tidak ditemukan.')
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new Error('Hari tidak valid.')
  if (slot) {
    const err = validateSlot(slot)
    if (err) throw new Error(err)
  }
  const prev = s0.shifts.find((r) => r.employeeId === employeeId && r.weekday === weekday)
  const beforeLabel = slotLabel(prev ? { start: prev.start, end: prev.end, overnight: prev.overnight } : null)
  const afterLabel = slotLabel(slot)

  update((s) => {
    const rest = s.shifts.filter((r) => !(r.employeeId === employeeId && r.weekday === weekday))
    const nextRow = slot
      ? {
          employeeId,
          weekday,
          start: slot.start,
          end: slot.end,
          ...(slot.overnight ? { overnight: true } : {}),
        }
      : null
    return {
      ...s,
      shifts: nextRow ? [...rest, nextRow] : rest,
      audit:
        beforeLabel !== afterLabel
          ? [
              makeAudit('Shift', `${employeeId}:${weekday}`, `${employee.name} · ${weekdayNames[weekday]}`, 'Ubah jadwal shift', beforeLabel, afterLabel),
              ...s.audit,
            ]
          : s.audit,
    }
  })
}

export function todayAttendance(employeeId: string, now: Date = new Date()): AttendanceRecord | undefined {
  const key = dateKey(now)
  return getState().attendance.find((a) => a.employeeId === employeeId && a.date === key)
}

/**
 * Mencari sesi absensi aktif karyawan:
 * 1. Sesi hari ini (jika ada), atau
 * 2. Sesi terbuka (belum pulang) dari shift lintas hari sebelumnya yang masih dalam batas <= 18 jam.
 */
export function activeAttendance(employeeId: string, now: Date = new Date()): AttendanceRecord | undefined {
  const today = todayAttendance(employeeId, now)
  if (today) return today
  return getState().attendance.find(
    (a) => a.employeeId === employeeId && !a.checkOut && isOpenSessionActive(a.checkIn, now),
  )
}

/** Absen masuk. Wajib foto, cegah duplikat/idempotent, keterlambatan dihitung dari jadwal shift aktif. */
export function checkIn(
  employeeId: string,
  photo: string | undefined | null,
  now: Date = new Date(),
  options?: { idempotencyKey?: string },
): AttendanceRecord {
  const idemKey = options?.idempotencyKey?.trim()
  if (idemKey) {
    const existingId = checkInKeys.get(`${employeeId}:${idemKey}`)
    if (existingId) {
      const existing = getState().attendance.find((a) => a.id === existingId)
      if (existing) return existing
    }
  }
  const employee = getState().employees.find((e) => e.id === employeeId)
  if (!employee) throw new Error('Karyawan tidak ditemukan.')
  if (!employee.active) throw new Error('Akun karyawan nonaktif.')
  const picture = validatePhoto(photo)

  const openSession = activeAttendance(employeeId, now)
  if (openSession) {
    if (openSession.date === dateKey(now)) throw new Error('Kamu sudah absen masuk hari ini.')
    throw new Error('Masih ada sesi absensi sebelumnya yang belum absen pulang.')
  }

  const slot = shiftFor(employeeId, weekdayIndex(now))
  const isDayOffWork = !slot
  const record: AttendanceRecord = {
    id: uid('at'),
    employeeId,
    date: dateKey(now),
    checkIn: now.toISOString(),
    lateMinutes: lateMinutes(slot, now),
    photoIn: picture,
    source: 'selfie',
    note: isDayOffWork ? `Masuk di hari libur (Bonus +Rp${DAY_OFF_WORK_BONUS.toLocaleString('id-ID')})` : '',
  }
  update((s) => ({
    ...s,
    attendance: [record, ...s.attendance],
    notifications: isDayOffWork
      ? [
          makeNotification({
            title: 'Masuk di hari libur (+Rp20.000)',
            body: `${employee.name} absen masuk pada hari libur (${record.date}) — berhak bonus Rp20.000.`,
            link: '/attendance',
            audience: 'owner',
          }),
          ...s.notifications,
        ]
      : s.notifications,
    audit: [
      makeAudit(
        'Absensi',
        record.id,
        `${employee.name} · ${record.date}`,
        isDayOffWork ? 'Absen masuk hari libur (+Rp20.000)' : 'Absen masuk',
        '-',
        isDayOffWork ? 'Bonus masuk hari libur Rp20.000' : record.lateMinutes > 0 ? `Terlambat ${record.lateMinutes} mnt` : 'Tepat waktu',
      ),
      ...s.audit,
    ],
  }))
  if (idemKey) rememberKey(checkInKeys, `${employeeId}:${idemKey}`, record.id)
  return record
}

/** Karyawan memilih 1 hari jatah libur mingguan (1x/minggu). Hari lainnya otomatis aktif shift standar & owner mendapat notifikasi. */
export function chooseWeeklyDayOff(employeeId: string, offWeekday: number) {
  const s0 = getState()
  const employee = s0.employees.find((e) => e.id === employeeId)
  if (!employee) throw new Error('Karyawan tidak ditemukan.')
  if (!Number.isInteger(offWeekday) || offWeekday < 0 || offWeekday > 6) throw new Error('Hari libur tidak valid.')

  const existingShifts = s0.shifts.filter((r) => r.employeeId === employeeId)
  const sampleShift = existingShifts[0] ?? { start: '08:00', end: '16:00' }
  const dayName = weekdayNames[offWeekday]

  update((s) => {
    const others = s.shifts.filter((r) => r.employeeId !== employeeId)
    const rebuilt = weekdayNames
      .map((_, wd) => {
        if (wd === offWeekday) return null
        const prev = existingShifts.find((r) => r.weekday === wd)
        return prev ?? { employeeId, weekday: wd, start: sampleShift.start, end: sampleShift.end }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    return {
      ...s,
      shifts: [...others, ...rebuilt],
      notifications: [
        makeNotification({
          title: `Jatah libur dipilih: ${employee.name}`,
          body: `${employee.name} memilih hari ${dayName} sebagai jatah libur mingguan (1x/minggu).`,
          link: '/shifts',
          audience: 'owner',
        }),
        ...s.notifications,
      ],
      audit: [
        makeAudit('Shift', `${employeeId}:dayoff`, employee.name, 'Pilih jatah libur mingguan', '-', `Libur: ${dayName}`),
        ...s.audit,
      ],
    }
  })
}

/** Absen pulang. Mendukung shift normal dan shift lintas tengah malam (<= 18 jam). */
export function checkOut(
  employeeId: string,
  photo: string | undefined | null,
  now: Date = new Date(),
  options?: { idempotencyKey?: string },
): AttendanceRecord {
  const idemKey = options?.idempotencyKey?.trim()
  if (idemKey) {
    const existingId = checkOutKeys.get(`${employeeId}:${idemKey}`)
    if (existingId) {
      const existing = getState().attendance.find((a) => a.id === existingId && Boolean(a.checkOut))
      if (existing) return existing
    }
  }
  const picture = validatePhoto(photo)
  const rec = activeAttendance(employeeId, now)
  if (!rec) throw new Error('Kamu belum absen masuk hari ini.')
  if (rec.checkOut) throw new Error('Kamu sudah absen pulang hari ini.')
  if (now.getTime() < new Date(rec.checkIn).getTime()) throw new Error('Jam pulang tidak boleh sebelum jam masuk.')

  const employee = getState().employees.find((e) => e.id === employeeId)
  const workedMins = workDurationMinutes(rec.checkIn, now.toISOString())
  const isAutoOvertime = workedMins !== null && workedMins > 8 * 60
  const overtimeTag = 'Lembur otomatis (>8 jam, +Rp20.000)'
  const nextNote = isAutoOvertime
    ? rec.note.toLowerCase().includes('lembur')
      ? rec.note
      : rec.note
        ? `${rec.note} · ${overtimeTag}`
        : overtimeTag
    : rec.note
  const next: AttendanceRecord = { ...rec, checkOut: now.toISOString(), photoOut: picture, note: nextNote }
  update((s) => ({
    ...s,
    attendance: s.attendance.map((a) => (a.id === rec.id ? next : a)),
    ...(isAutoOvertime
      ? {
          notifications: [
            makeNotification({
              title: `Lembur otomatis: ${employee?.name ?? employeeId}`,
              body: `${employee?.name ?? employeeId} bekerja lebih dari 8 jam (${Math.floor((workedMins ?? 0) / 60)}j ${(workedMins ?? 0) % 60}m) pada ${rec.date}. Bonus lembur +Rp20.000 otomatis tercatat.`,
              link: '/attendance',
              audience: 'owner',
            }),
            ...s.notifications,
          ],
        }
      : {}),
    audit: [
      makeAudit(
        'Absensi',
        rec.id,
        `${employee?.name ?? employeeId} · ${rec.date}`,
        'Absen pulang',
        'Sedang bekerja',
        isAutoOvertime ? 'Selesai (Lembur otomatis >8 jam, +Rp20.000)' : 'Selesai',
      ),
      ...s.audit,
    ],
  }))
  if (idemKey) rememberKey(checkOutKeys, `${employeeId}:${idemKey}`, next.id)
  return next
}

export interface AttendanceCorrectionInput {
  employeeId?: string
  date?: string // YYYY-MM-DD
  checkIn?: string // ISO
  checkOut?: string | null // ISO atau null (biarkan belum pulang)
  lateMinutes?: number
  source?: 'selfie' | 'manual'
  note?: string
  clearPhotos?: boolean
}

export interface ManualAttendanceInput {
  employeeId: string
  date?: string // YYYY-MM-DD (default dari checkIn)
  checkIn: string // ISO
  checkOut?: string | null
  lateMinutes?: number
  note?: string
}

/**
 * Tambah absensi manual langsung oleh Owner (tanpa perlu pengajuan Lupa Absen).
 */
export function createManualAttendance(input: ManualAttendanceInput): AttendanceRecord {
  const emp = getState().employees.find((e) => e.id === input.employeeId)
  if (!emp) throw new Error('Karyawan tidak ditemukan.')
  const inDate = new Date(input.checkIn)
  if (Number.isNaN(inDate.getTime())) throw new Error('Jam masuk tidak valid.')

  let outIso: string | undefined
  if (input.checkOut) {
    const outDate = new Date(input.checkOut)
    if (Number.isNaN(outDate.getTime())) throw new Error('Jam pulang tidak valid.')
    if (outDate.getTime() < inDate.getTime()) throw new Error('Jam pulang tidak boleh sebelum jam masuk.')
    outIso = outDate.toISOString()
  }

  const date = input.date?.trim() || dateKey(inDate)
  const late =
    input.lateMinutes !== undefined && Number.isFinite(input.lateMinutes)
      ? Math.max(0, Math.round(input.lateMinutes))
      : lateMinutes(shiftFor(emp.id, weekdayIndex(inDate)), inDate)

  const record: AttendanceRecord = {
    id: uid('at'),
    employeeId: emp.id,
    date,
    checkIn: inDate.toISOString(),
    ...(outIso ? { checkOut: outIso } : {}),
    lateMinutes: late,
    source: 'manual',
    note: (input.note ?? '').trim(),
  }

  update((s) => ({
    ...s,
    attendance: [record, ...s.attendance],
    audit: [
      makeAudit(
        'Absensi',
        record.id,
        `${emp.name} · ${date}`,
        'Tambah absensi manual',
        '-',
        `${record.checkIn} s/d ${record.checkOut ?? '-'} · telat ${record.lateMinutes} mnt${record.note ? ` · ${record.note}` : ''}`,
      ),
      ...s.audit,
    ],
  }))
  return record
}

/**
 * Koreksi absensi oleh Owner (bukan hapus). Mendukung edit penuh seluruh field absensi,
 * memvalidasi urutan jam masuk/pulang, dan mencatat nilai sebelum/sesudah di Audit.
 */
export function correctAttendance(
  id: string,
  patch: AttendanceCorrectionInput,
  reason: string,
): AttendanceRecord {
  const why = reason.trim()
  if (why.length < MIN_CORRECTION_REASON) {
    throw new Error(`Alasan koreksi wajib diisi, minimal ${MIN_CORRECTION_REASON} karakter.`)
  }
  const current = getState().attendance.find((a) => a.id === id)
  if (!current) throw new Error('Catatan absensi tidak ditemukan.')

  const nextEmployeeId = patch.employeeId ?? current.employeeId
  if (!getState().employees.some((e) => e.id === nextEmployeeId)) {
    throw new Error('Karyawan tidak ditemukan.')
  }

  const nextCheckIn = patch.checkIn !== undefined ? patch.checkIn : current.checkIn
  const inDate = new Date(nextCheckIn)
  if (Number.isNaN(inDate.getTime())) throw new Error('Jam masuk tidak valid.')

  const nextCheckOut =
    patch.checkOut === undefined
      ? current.checkOut
      : patch.checkOut === null || patch.checkOut === ''
        ? undefined
        : patch.checkOut
  if (nextCheckOut !== undefined) {
    const outDate = new Date(nextCheckOut)
    if (Number.isNaN(outDate.getTime())) throw new Error('Jam pulang tidak valid.')
    if (outDate.getTime() < inDate.getTime()) throw new Error('Jam pulang tidak boleh sebelum jam masuk.')
  }

  const checkInChanged = new Date(nextCheckIn).toISOString() !== new Date(current.checkIn).toISOString()
  const nextLate =
    patch.lateMinutes !== undefined && Number.isFinite(patch.lateMinutes)
      ? Math.max(0, Math.round(patch.lateMinutes))
      : checkInChanged || nextEmployeeId !== current.employeeId
        ? lateMinutes(shiftFor(nextEmployeeId, weekdayIndex(inDate)), inDate)
        : current.lateMinutes

  const nextDate = patch.date?.trim() || (checkInChanged ? dateKey(inDate) : current.date)
  const nextNote = patch.note !== undefined ? patch.note.trim() : current.note
  const updated: AttendanceRecord = {
    ...current,
    employeeId: nextEmployeeId,
    date: nextDate,
    checkIn: inDate.toISOString(),
    ...(nextCheckOut !== undefined ? { checkOut: new Date(nextCheckOut).toISOString() } : { checkOut: undefined }),
    lateMinutes: nextLate,
    source: patch.source ?? current.source,
    note: nextNote,
    ...(patch.clearPhotos ? { photoIn: undefined, photoOut: undefined } : {}),
    corrected: true,
    correctedReason: why,
  }

  const empName = getState().employees.find((e) => e.id === nextEmployeeId)?.name ?? nextEmployeeId
  const fmt = (a: AttendanceRecord) =>
    `${a.date} · ${a.checkIn} s/d ${a.checkOut ?? '-'} · telat ${a.lateMinutes} mnt · ${a.source}${a.note ? ` · ${a.note}` : ''}`

  update((s) => ({
    ...s,
    attendance: s.attendance.map((a) => (a.id === id ? updated : a)),
    audit: [
      makeAudit('Absensi', id, `${empName} · ${nextDate}`, 'Koreksi absensi', fmt(current), `${fmt(updated)}. Alasan: ${why}`),
      ...s.audit,
    ],
  }))
  return updated
}
