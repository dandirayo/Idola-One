// Klasifikasi status absensi terpisah (sesi, ketepatan waktu, kehadiran), rekap owner, dan ekspor CSV.
// Memisahkan dimensi status agar indikator LATE tidak hilang saat sesi berubah menjadi CHECKED_OUT,
// dan tidak pernah menandai karyawan libur/belum terjadwal sebagai tidak hadir.

import { inRange, type Range } from '@/lib/finance'
import { toCsv } from '@/lib/reports'
import { dateKey, formatDuration, isOpenSessionActive, weekdayIndex, workDurationMinutes } from '@/lib/shifts'
import type { AttendanceRecord, Employee, EmployeeRequest, ShiftRow } from '@/data/store'

export type AttendanceSessionStatus = 'NOT_STARTED' | 'CHECKED_IN' | 'CHECKED_OUT' | 'INCOMPLETE'
export type AttendancePunctuality = 'ON_TIME' | 'LATE' | 'UNSCHEDULED'

export const sessionStatusLabel: Record<AttendanceSessionStatus, string> = {
  NOT_STARTED: 'Belum absen',
  CHECKED_IN: 'Sedang bekerja',
  CHECKED_OUT: 'Selesai',
  INCOMPLETE: 'Belum lengkap',
}

export interface ClassifiedAttendance {
  record: AttendanceRecord
  sessionStatus: AttendanceSessionStatus
  punctuality: AttendancePunctuality
  durationMinutes: number | null
  corrected: boolean
}

export function classifyAttendanceRecord(
  record: AttendanceRecord,
  now: Date = new Date(),
): ClassifiedAttendance {
  const durationMinutes = workDurationMinutes(record.checkIn, record.checkOut)
  let sessionStatus: AttendanceSessionStatus
  if (record.checkOut) {
    sessionStatus = 'CHECKED_OUT'
  } else if (isOpenSessionActive(record.checkIn, now)) {
    sessionStatus = 'CHECKED_IN'
  } else {
    sessionStatus = 'INCOMPLETE'
  }

  const isOffDay = record.note?.toLowerCase().includes('di luar jadwal') ?? false
  const punctuality: AttendancePunctuality =
    record.lateMinutes > 0 ? 'LATE' : isOffDay ? 'UNSCHEDULED' : 'ON_TIME'

  return {
    record,
    sessionStatus,
    punctuality,
    durationMinutes,
    corrected: Boolean(record.corrected),
  }
}

export interface EmployeeAttendanceRecap {
  employeeId: string
  employeeName: string
  presentDays: number
  lateDays: number
  totalLateMinutes: number
  totalWorkMinutes: number
  incompleteDays: number
  correctedDays: number
}

export interface AttendanceSummary {
  presentCount: number
  lateCount: number
  totalLateMinutes: number
  totalWorkMinutes: number
  incompleteCount: number
  openNowCount: number
  scheduledTodayCount: number
  notYetToday: Employee[]
  offDayToday: Employee[]
  approvedLeaveCount: number
  pendingAttendanceRequests: number
  byEmployee: EmployeeAttendanceRecap[]
}

export function summarizeAttendance(
  records: AttendanceRecord[],
  employees: Employee[],
  shifts: ShiftRow[],
  requests: EmployeeRequest[],
  range: Range,
  now: Date = new Date(),
): AttendanceSummary {
  const inPeriod = records.filter((a) => inRange(a.checkIn, range))
  const classified = inPeriod.map((r) => classifyAttendanceRecord(r, now))

  const todayKey = dateKey(now)
  const todayWd = weekdayIndex(now)
  const activeEmployees = employees.filter((e) => e.active)
  const scheduledToday = activeEmployees.filter((e) =>
    shifts.some((s) => s.employeeId === e.id && s.weekday === todayWd),
  )
  const offDayToday = activeEmployees.filter(
    (e) => !shifts.some((s) => s.employeeId === e.id && s.weekday === todayWd),
  )
  const notYetToday = scheduledToday.filter(
    (e) => !records.some((a) => a.employeeId === e.id && (a.date === todayKey || (!a.checkOut && isOpenSessionActive(a.checkIn, now)))),
  )

  const approvedLeaveCount = requests.filter(
    (r) => r.type === 'leave' && (r.status === 'approved' || r.status === 'completed') && inRange(r.createdAt, range),
  ).length

  const pendingAttendanceRequests = requests.filter(
    (r) => (r.type === 'leave' || r.type === 'forgot_attendance' || r.type === 'shift_swap') && r.status === 'pending',
  ).length

  const map = new Map<string, EmployeeAttendanceRecap>()
  for (const e of employees) {
    map.set(e.id, {
      employeeId: e.id,
      employeeName: e.name,
      presentDays: 0,
      lateDays: 0,
      totalLateMinutes: 0,
      totalWorkMinutes: 0,
      incompleteDays: 0,
      correctedDays: 0,
    })
  }

  for (const c of classified) {
    const row = map.get(c.record.employeeId) ?? {
      employeeId: c.record.employeeId,
      employeeName: c.record.employeeId,
      presentDays: 0,
      lateDays: 0,
      totalLateMinutes: 0,
      totalWorkMinutes: 0,
      incompleteDays: 0,
      correctedDays: 0,
    }
    row.presentDays += 1
    if (c.record.lateMinutes > 0) {
      row.lateDays += 1
      row.totalLateMinutes += c.record.lateMinutes
    }
    if (c.durationMinutes !== null) row.totalWorkMinutes += c.durationMinutes
    if (c.sessionStatus === 'INCOMPLETE') row.incompleteDays += 1
    if (c.corrected) row.correctedDays += 1
    map.set(c.record.employeeId, row)
  }

  return {
    presentCount: classified.length,
    lateCount: classified.filter((c) => c.record.lateMinutes > 0).length,
    totalLateMinutes: classified.reduce((sum, c) => sum + c.record.lateMinutes, 0),
    totalWorkMinutes: classified.reduce((sum, c) => sum + (c.durationMinutes ?? 0), 0),
    incompleteCount: classified.filter((c) => c.sessionStatus === 'INCOMPLETE').length,
    openNowCount: classified.filter((c) => c.sessionStatus === 'CHECKED_IN').length,
    scheduledTodayCount: scheduledToday.length,
    notYetToday,
    offDayToday,
    approvedLeaveCount,
    pendingAttendanceRequests,
    byEmployee: [...map.values()].filter((r) => r.presentDays > 0),
  }
}

export function attendanceCsv(records: AttendanceRecord[], employees: Employee[], now: Date = new Date()): string {
  const empName = (id: string) => employees.find((e) => e.id === id)?.name ?? id
  const header = ['Tanggal', 'Karyawan', 'Masuk', 'Pulang', 'Durasi', 'Status Sesi', 'Telat (mnt)', 'Sumber', 'Koreksi', 'Catatan']
  const rows = records.map((r) => {
    const c = classifyAttendanceRecord(r, now)
    return [
      r.date,
      empName(r.employeeId),
      r.checkIn,
      r.checkOut ?? '',
      formatDuration(c.durationMinutes),
      sessionStatusLabel[c.sessionStatus],
      r.lateMinutes,
      r.source,
      c.corrected ? 'Ya' : 'Tidak',
      r.note,
    ]
  })
  return toCsv([header, ...rows])
}
