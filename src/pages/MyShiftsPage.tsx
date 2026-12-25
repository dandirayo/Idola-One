import { ArrowLeftRight, CalendarOff, Clock, FileCheck2, History } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Card, inputClass, primaryButton, SectionTitle, StatusChip } from '@/components/ui'
import { chooseWeeklyDayOff } from '@/data/attendance'
import { useStore } from '@/data/store'
import { useAuth } from '@/lib/auth'
import { slotLabel, weekdayIndex, weekdayNames } from '@/lib/shifts'

export function MyShiftsPage() {
  const { session } = useAuth()
  const shifts = useStore((s) => s.shifts)
  const employeeId = session?.employeeId

  const currentOffDay = employeeId
    ? weekdayNames.findIndex((_, wd) => !shifts.some((r) => r.employeeId === employeeId && r.weekday === wd))
    : -1

  const [selectedOff, setSelectedOff] = useState<number>(currentOffDay >= 0 ? currentOffDay : 6)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  if (!employeeId) {
    return (
      <Card>
        <p className="font-semibold">Jadwal hanya untuk akun karyawan.</p>
      </Card>
    )
  }

  const today = weekdayIndex(new Date())

  function handleSaveDayOff() {
    chooseWeeklyDayOff(employeeId!, selectedOff)
    setSavedMsg(`Jatah libur mingguan diubah ke hari ${weekdayNames[selectedOff]}. Notifikasi terkirim ke Owner.`)
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold sm:text-3xl">Jadwal Saya</h1>
      <p className="text-sm text-muted">
        Jatah libur 1× seminggu. Jika tetap masuk di hari libur (masuk 7 hari) atau lembur, berhak bonus <strong>Rp20.000</strong> dan Owner otomatis menerima notifikasi.
      </p>

      <Card className="space-y-3">
        <SectionTitle>Jatah Libur Mingguan (1× / Minggu)</SectionTitle>
        <div className="flex flex-wrap items-end gap-2">
          <label className="block min-w-[11rem] flex-1 text-sm font-semibold">
            Pilih hari libur
            <select
              value={selectedOff}
              onChange={(e) => {
                setSelectedOff(Number(e.target.value))
                setSavedMsg(null)
              }}
              className={`${inputClass} mt-1.5`}
            >
              {weekdayNames.map((name, idx) => (
                <option key={name} value={idx}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={handleSaveDayOff} className={primaryButton}>
            <CalendarOff className="size-4" aria-hidden />
            Simpan Hari Libur
          </button>
        </div>
        {savedMsg && (
          <p role="status" className="rounded-xl bg-lime-soft px-3 py-2 text-xs font-semibold text-success">
            {savedMsg}
          </p>
        )}
      </Card>

      <Card>
        <SectionTitle>Pengajuan Shift, Izin &amp; Waktu Kerja</SectionTitle>
        <p className="mb-3 text-xs text-muted">
          Lembur (+Rp20.000), tukar shift, izin, dan lupa absen diajukan langsung dari menu jadwal ini.
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <Link to="/requests/new?group=shift&type=overtime" className="btn btn-secondary w-full">
            <Clock className="size-4" aria-hidden />
            Lembur (+Rp20rb)
          </Link>
          <Link to="/requests/new?group=shift&type=shift_swap" className="btn btn-secondary w-full">
            <ArrowLeftRight className="size-4" aria-hidden />
            Tukar Shift
          </Link>
          <Link to="/requests/new?group=shift&type=leave" className="btn btn-secondary w-full">
            <FileCheck2 className="size-4" aria-hidden />
            Ajukan Izin
          </Link>
          <Link to="/requests/new?group=shift&type=forgot_attendance" className="btn btn-secondary w-full">
            <History className="size-4" aria-hidden />
            Lupa Absen
          </Link>
        </div>
      </Card>

      <ul className="space-y-3">
        {weekdayNames.map((d, wd) => {
          const row = shifts.find((r) => r.employeeId === employeeId && r.weekday === wd)
          return (
            <li key={d} className={`flex items-center justify-between rounded-card p-4 shadow-card ${wd === today ? 'bg-lime-soft' : 'bg-surface'}`}>
              <span className="flex items-center gap-2 font-semibold">
                {d}
                {wd === today && <StatusChip label="Hari ini" tone="lime" />}
                {!row && <StatusChip label="Libur" tone="cream" />}
              </span>
              <span className={`text-sm ${row ? 'font-semibold' : 'text-muted'}`}>{slotLabel(row ? { start: row.start, end: row.end } : null)}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
