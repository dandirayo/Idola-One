import { Download, Pencil } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { DeleteButton } from '@/components/ConfirmDialog'
import { Card, Hint, inputClass, primaryButton, StatusChip } from '@/components/ui'
import { deleteAttendance } from '@/data/admin'
import { correctAttendance } from '@/data/attendance'
import { useStore, type AttendanceRecord } from '@/data/store'
import { attendanceCsv, classifyAttendanceRecord, sessionStatusLabel, summarizeAttendance } from '@/lib/attendance-summary'
import { inRange, periodLabel, periodRange, type Period } from '@/lib/finance'
import { formatDuration, slotLabel, weekdayIndex } from '@/lib/shifts'

const periods: Period[] = ['today', 'week', 'month']
const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' })

function toLocalInput(iso?: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function AttendancePage() {
  const attendance = useStore((s) => s.attendance)
  const employees = useStore((s) => s.employees)
  const shifts = useStore((s) => s.shifts)
  const requests = useStore((s) => s.requests)

  const [period, setPeriod] = useState<Period>('week')
  const [employeeId, setEmployeeId] = useState('all')
  const [statusFilter, setStatusFilter] = useState<'all' | 'late' | 'incomplete'>('all')
  const [editing, setEditing] = useState<AttendanceRecord | null>(null)
  const [editIn, setEditIn] = useState('')
  const [editOut, setEditOut] = useState('')
  const [editNote, setEditNote] = useState('')
  const [editReason, setEditReason] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const now = new Date()
  const range = useMemo(() => periodRange(period), [period])
  const summary = useMemo(
    () => summarizeAttendance(attendance, employees, shifts, requests, range, now),
    [attendance, employees, shifts, requests, range, now],
  )

  const records = useMemo(() => {
    return attendance
      .filter((a) => {
        if (!inRange(a.checkIn, range)) return false
        if (employeeId !== 'all' && a.employeeId !== employeeId) return false
        if (statusFilter === 'late' && a.lateMinutes <= 0) return false
        if (statusFilter === 'incomplete' && classifyAttendanceRecord(a, now).sessionStatus !== 'INCOMPLETE') return false
        return true
      })
      .sort((a, b) => b.checkIn.localeCompare(a.checkIn))
  }, [attendance, range, employeeId, statusFilter, now])

  const name = (id: string) => employees.find((e) => e.id === id)?.name ?? id

  function openCorrection(r: AttendanceRecord) {
    setEditing(r)
    setEditIn(toLocalInput(r.checkIn))
    setEditOut(toLocalInput(r.checkOut))
    setEditNote(r.note)
    setEditReason('')
    setEditError(null)
  }

  function submitCorrection(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    setEditError(null)
    try {
      correctAttendance(
        editing.id,
        {
          checkIn: editIn ? new Date(editIn).toISOString() : editing.checkIn,
          checkOut: editOut ? new Date(editOut).toISOString() : null,
          note: editNote,
        },
        editReason,
      )
      setEditing(null)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Gagal menyimpan koreksi absensi.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Absensi</h1>
        <button
          type="button"
          onClick={() => downloadCsv(`absensi-${period}.csv`, attendanceCsv(records, employees, now))}
          className="btn btn-secondary btn-sm"
        >
          <Download className="size-4" aria-hidden />
          Ekspor CSV
        </button>
      </div>

      <Hint>Absensi dibuat karyawan dari akunnya (selfie) atau lewat pengajuan Lupa Absen yang kamu setujui. Koreksi owner tercatat di Audit tanpa menghapus data lama.</Hint>

      <div className="flex flex-wrap items-center gap-3">
        <div className="seg" role="group" aria-label="Periode">
          {periods.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={period === p}
              onClick={() => setPeriod(p)}
              className="seg-item"
            >
              {periodLabel[p]}
            </button>
          ))}
        </div>
        <label className="text-sm font-semibold">
          <span className="sr-only">Filter karyawan</span>
          <select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} className="field field-pill">
            <option value="all">Semua karyawan</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm font-semibold">
          <span className="sr-only">Filter status</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'late' | 'incomplete')}
            className="field field-pill"
          >
            <option value="all">Semua status</option>
            <option value="late">Terlambat saja</option>
            <option value="incomplete">Belum lengkap</option>
          </select>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <p className="text-xs font-semibold text-muted">Hadir ({periodLabel[period]})</p>
          <p className="mt-1 text-xl font-bold">{summary.presentCount}</p>
          <p className="mt-0.5 text-xs text-muted">Terjadwal hari ini: {summary.scheduledTodayCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-muted">Terlambat</p>
          <p className="mt-1 text-xl font-bold">{summary.lateCount}</p>
          <p className="mt-0.5 text-xs text-muted">Total {summary.totalLateMinutes} menit</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-muted">Total Durasi Kerja</p>
          <p className="mt-1 text-xl font-bold">{formatDuration(summary.totalWorkMinutes)}</p>
          <p className="mt-0.5 text-xs text-muted">Belum lengkap: {summary.incompleteCount}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-muted">Izin / Pengajuan</p>
          <p className="mt-1 text-xl font-bold">{summary.approvedLeaveCount} disetujui</p>
          <p className="mt-0.5 text-xs text-muted">Menunggu approval: {summary.pendingAttendanceRequests}</p>
        </Card>
      </div>

      {summary.notYetToday.length > 0 && (
        <p className="rounded-2xl bg-cream px-4 py-2.5 text-sm" role="status">
          <strong>Belum absen hari ini (terjadwal):</strong> {summary.notYetToday.map((e) => e.name).join(', ')}
        </p>
      )}
      {summary.offDayToday.length > 0 && (
        <p className="text-xs text-muted">
          Jadwal libur hari ini: {summary.offDayToday.map((e) => e.name).join(', ')} (tidak dihitung absen).
        </p>
      )}

      {editing && (
        <Card>
          <h2 className="mb-3 text-base font-bold">
            Koreksi Absensi · {name(editing.employeeId)} ({editing.date})
          </h2>
          <form onSubmit={submitCorrection} noValidate className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Jam masuk
              <input type="datetime-local" value={editIn} onChange={(e) => setEditIn(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Jam pulang (kosongkan jika belum pulang)
              <input type="datetime-local" value={editOut} onChange={(e) => setEditOut(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Catatan
              <input value={editNote} onChange={(e) => setEditNote(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Alasan koreksi (wajib, min. 5 karakter)
              <input value={editReason} onChange={(e) => setEditReason(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <button type="submit" className={primaryButton}>
                Simpan Koreksi
              </button>
              <button type="button" onClick={() => setEditing(null)} className="btn btn-secondary">
                Batal
              </button>
            </div>
          </form>
          {editError && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {editError}
            </p>
          )}
        </Card>
      )}

      {records.length === 0 ? (
        <Card>
          <p className="font-semibold">Belum ada absensi yang sesuai filter pada {periodLabel[period].toLowerCase()}.</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {records.map((r) => {
            const wd = weekdayIndex(new Date(r.checkIn))
            const planned = shifts.find((x) => x.employeeId === r.employeeId && x.weekday === wd)
            const info = classifyAttendanceRecord(r, now)
            return (
              <li key={r.id} className="flex flex-wrap items-center gap-3 rounded-card bg-surface p-4 shadow-card">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-semibold">{name(r.employeeId)}</p>
                  <p className="text-xs text-muted">
                    {r.date} · jadwal {slotLabel(planned ? { start: planned.start, end: planned.end, overnight: planned.overnight } : null)} · durasi {formatDuration(info.durationMinutes)}
                  </p>
                </div>
                <p className="text-sm tabular-nums">
                  {time.format(new Date(r.checkIn))} – {r.checkOut ? time.format(new Date(r.checkOut)) : 'belum pulang'}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  <StatusChip
                    label={sessionStatusLabel[info.sessionStatus]}
                    tone={info.sessionStatus === 'INCOMPLETE' ? 'peach' : info.sessionStatus === 'CHECKED_IN' ? 'lime' : 'cream'}
                  />
                  {r.lateMinutes > 0 ? <StatusChip label={`Terlambat ${r.lateMinutes} mnt`} tone="peach" /> : <StatusChip label="Tepat waktu" tone="lime" />}
                  {r.source === 'manual' && <StatusChip label="Manual" tone="lilac" />}
                  {info.corrected && <StatusChip label="Dikoreksi" tone="lilac" />}
                </div>
                <div className="flex gap-2">
                  {r.photoIn && <img src={r.photoIn} alt={`Selfie masuk ${name(r.employeeId)}`} className="size-12 rounded-lg object-cover" />}
                  {r.photoOut && <img src={r.photoOut} alt={`Selfie pulang ${name(r.employeeId)}`} className="size-12 rounded-lg object-cover" />}
                </div>
                <button
                  type="button"
                  onClick={() => openCorrection(r)}
                  aria-label={`Koreksi absensi ${name(r.employeeId)} ${r.date}`}
                  className="icon-btn icon-btn-sm"
                >
                  <Pencil className="size-4" aria-hidden />
                </button>
                <DeleteButton
                  label={`Hapus absensi ${name(r.employeeId)} ${r.date}`}
                  title={`Hapus absensi ${name(r.employeeId)} tanggal ${r.date}?`}
                  impacts={['Catatan masuk, pulang, dan foto dihapus. Salinannya disimpan di Audit.']}
                  reasonRequired
                  onConfirm={(reason) => deleteAttendance(r.id, reason)}
                />
                {r.note && <p className="basis-full text-xs text-muted">{r.note}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
