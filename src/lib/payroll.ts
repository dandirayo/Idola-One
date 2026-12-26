// Gaji mingguan dan insentif per item (PAYR-01, PAYR-02, ORD-09).

import { DAY_OFF_WORK_BONUS, OVERTIME_BONUS, type RequestStatus, type RequestType } from '@/lib/requests'
import { dateKey } from '@/lib/shifts'

/** Nilai insentif per pcs yang boleh dipilih pada item satuan tertentu (sepatu, helm, tas). */
export const INCENTIVE_OPTIONS = [0, 10000, 15000, 20000] as const

export function isValidIncentive(perUnit: number): boolean {
  return (INCENTIVE_OPTIONS as readonly number[]).includes(perUnit)
}

/** Total hak insentif satu item: jumlah pcs dikali nilai per pcs. */
export function incentiveAmount(qty: number, perUnit: number): number {
  return Math.round(qty) * perUnit
}

/** Tanggal Senin (YYYY-MM-DD) dari minggu yang memuat tanggal itu. */
export function weekStartKey(date: Date): string {
  const sinceMonday = (date.getDay() + 6) % 7
  return dateKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - sinceMonday))
}

/** Tanggal Minggu (YYYY-MM-DD) akhir dari minggu yang dimulai pada weekStart. */
export function weekEndKey(weekStart: string): string {
  const [y, m, d] = weekStart.split('-').map(Number)
  return dateKey(new Date(y, m - 1, d + 6))
}

export function weekRangeLabel(weekStart: string): string {
  const [y, m, d] = weekStart.split('-').map(Number)
  const start = new Date(y, m - 1, d)
  const end = new Date(y, m - 1, d + 6)
  const f = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
  return `${f.format(start)} – ${f.format(end)}`
}

export interface WeeklyPayrollSummary {
  baseSalary: number
  overtimeCount: number
  overtimeBonus: number
  dayOffWorkCount: number
  dayOffWorkBonus: number
  cashAdvanceCount: number
  cashAdvanceDeduction: number
  unpaidIncentiveCount: number
  unpaidIncentiveTotal: number
  netPay: number
}

function extractRequestDate(detail: string, createdAt: string): string {
  const match = detail.match(/\b(\d{4}-\d{2}-\d{2})\b/)
  if (match) return match[1]
  return dateKey(new Date(createdAt))
}

/**
 * Hitung-hitungan akhir mingguan per karyawan untuk Owner:
 * Gaji Pokok + Bonus Lembur disetujui (Rp20rb/kali) + Bonus Masuk Hari Libur (Rp20rb/kali) - Kasbon dibayar.
 */
export function computeWeeklyPayrollSummary(
  employee: { id: string; name: string; weeklySalary: number },
  weekStart: string,
  attendance: readonly { employeeId: string; date: string; note: string }[],
  requests: readonly { type: RequestType; requester: string; detail: string; amount: number; status: RequestStatus; createdAt: string }[],
  incentives: readonly { employeeId: string; amount: number; status: 'earned' | 'paid' }[],
): WeeklyPayrollSummary {
  const weekEnd = weekEndKey(weekStart)
  const empName = employee.name.trim().toLowerCase()

  const approvedOvertimes = requests.filter((r) => {
    if (r.type !== 'overtime') return false
    if (r.requester.trim().toLowerCase() !== empName) return false
    if (r.status !== 'approved' && r.status !== 'completed' && r.status !== 'paid') return false
    const d = extractRequestDate(r.detail, r.createdAt)
    return d >= weekStart && d <= weekEnd
  })

  const overtimeDates = new Set(approvedOvertimes.map((r) => extractRequestDate(r.detail, r.createdAt)))
  const autoOvertimeCount = attendance.filter(
    (a) =>
      a.employeeId === employee.id &&
      a.date >= weekStart &&
      a.date <= weekEnd &&
      a.note.toLowerCase().includes('lembur') &&
      !overtimeDates.has(a.date),
  ).length

  const overtimeCount = approvedOvertimes.length + autoOvertimeCount
  const overtimeBonus =
    approvedOvertimes.reduce((s, r) => s + (r.amount > 0 ? r.amount : OVERTIME_BONUS), 0) +
    autoOvertimeCount * OVERTIME_BONUS

  const dayOffWorkCount = attendance.filter(
    (a) =>
      a.employeeId === employee.id &&
      a.date >= weekStart &&
      a.date <= weekEnd &&
      a.note.toLowerCase().includes('masuk di hari libur'),
  ).length
  const dayOffWorkBonus = dayOffWorkCount * DAY_OFF_WORK_BONUS

  const paidAdvances = requests.filter((r) => {
    if (r.type !== 'cash_advance') return false
    if (r.requester.trim().toLowerCase() !== empName) return false
    if (r.status !== 'paid') return false
    const d = dateKey(new Date(r.createdAt))
    return d >= weekStart && d <= weekEnd
  })
  const cashAdvanceCount = paidAdvances.length
  const cashAdvanceDeduction = paidAdvances.reduce((s, r) => s + Math.max(0, r.amount), 0)

  const myEarnedIncentives = incentives.filter((i) => i.employeeId === employee.id && i.status === 'earned')
  const unpaidIncentiveCount = myEarnedIncentives.length
  const unpaidIncentiveTotal = myEarnedIncentives.reduce((s, i) => s + i.amount, 0)

  const netPay = Math.max(0, employee.weeklySalary + overtimeBonus + dayOffWorkBonus - cashAdvanceDeduction)

  return {
    baseSalary: employee.weeklySalary,
    overtimeCount,
    overtimeBonus,
    dayOffWorkCount,
    dayOffWorkBonus,
    cashAdvanceCount,
    cashAdvanceDeduction,
    unpaidIncentiveCount,
    unpaidIncentiveTotal,
    netPay,
  }
}
