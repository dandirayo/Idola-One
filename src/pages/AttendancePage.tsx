import { Download, Pencil, Plus } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { DeleteButton } from '@/components/ConfirmDialog'
import { Card, Hint, inputClass, primaryButton, StatusChip } from '@/components/ui'
import { deleteAttendance } from '@/data/admin'
import { correctAttendance, createManualAttendance } from '@/data/attendance'
import { useStore, type AttendanceRecord } from '@/data/store'
import { attendanceCsv, classifyAttendanceRecord, sessionStatusLabel, summarizeAttendance } from '@/lib/attendance-summary'
import { inRange, periodLabel, periodRange, type Period } from '@/lib/finance'
import { sanitizeIntegerInput } from '@/lib/input-sanitize'
import { dateKey, formatDuration, slotLabel, weekdayIndex } from '@/lib/shifts'

const DAY_OFF_TAG = 'Masuk di hari libur (+Rp20.000)'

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

  // State tambah absensi manual oleh Owner
  const [addOpen, setAddOpen] = useState(false)
  const [addEmpId, setAddEmpId] = useState('')
  const [addDate, setAddDate] = useState(() => dateKey(new Date()))
  const [addIn, setAddIn] = useState('08:00')
  const [addOut, setAddOut] = useState('')
  const [addLate, setAddLate] = useState('')
  const [addDayOff, setAddDayOff] = useState(false)
  const [addNote, setAddNote] = useState('')
  const [addError, setAddError] = useState<string | null>(null)

  // State edit penuh oleh Owner
  const [editing, setEditing] = useState<AttendanceRecord | null>(null)
  const [editEmpId, setEditEmpId] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editIn, setEditIn] = useState('')
  const [editOut, setEditOut] = useState('')
  const [editLate, setEditLate] = useState('')
  const [editSource, setEditSource] = useState<'selfie' | 'manual'>('selfie')
  const [editDayOff, setEditDayOff] = useState(false)
  const [editNote, setEditNote] = useState('')
  const [editClearPhotos, setEditClearPhotos] = useState(false)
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

  function openAdd() {
    setEditing(null)
    setAddOpen((v) => !v)
    setAddEmpId(employees.find((e) => e.active)?.id ?? employees[0]?.id ?? '')
    setAddDate(dateKey(new Date()))
    setAddIn('08:00')
    setAddOut('')
    setAddLate('')
    setAddDayOff(false)
    setAddNote('')
    setAddError(null)
  }

  function submitAdd(e: FormEvent) {
    e.preventDefault()
    setAddError(null)
    try {
      const checkInIso = new Date(`${addDate}T${addIn || '08:00'}`).toISOString()
      const checkOutIso = addOut ? new Date(`${addDate}T${addOut}`).toISOString() : null
      const baseNote = addNote.trim()
      const finalNote = addDayOff
        ? baseNote.toLowerCase().includes('masuk di hari libur')
          ? baseNote
          : baseNote
            ? `${DAY_OFF_TAG} · ${baseNote}`
            : DAY_OFF_TAG
        : baseNote
      createManualAttendance({
        employeeId: addEmpId,
        date: addDate,
        checkIn: checkInIso,
        checkOut: checkOutIso,
        ...(addLate !== '' ? { lateMinutes: Number(addLate) } : {}),
        note: finalNote,
      })
      setAddOpen(false)
    } catch (err) {
      setAddError(err instanceof Error ? err.message : 'Gagal menambah absensi.')
    }
  }

  function openCorrection(r: AttendanceRecord) {
    setAddOpen(false)
    setEditing(r)
    setEditEmpId(r.employeeId)
    setEditDate(r.date)
    setEditIn(toLocalInput(r.checkIn))
    setEditOut(toLocalInput(r.checkOut))
    setEditLate(String(r.lateMinutes))
    setEditSource(r.source)
    const hasDayOff = r.note.toLowerCase().includes('masuk di hari libur')
    setEditDayOff(hasDayOff)
    setEditNote(r.note)
    setEditClearPhotos(false)
    setEditReason('Diubah langsung oleh Owner')
    setEditError(null)
  }

  function submitCorrection(e: FormEvent) {
    e.preventDefault()
    if (!editing) return
    setEditError(null)
    try {
      let finalNote = editNote.trim()
      const hasTag = finalNote.toLowerCase().includes('masuk di hari libur')
      if (editDayOff && !hasTag) {
        finalNote = finalNote ? `${DAY_OFF_TAG} · ${finalNote}` : DAY_OFF_TAG
      } else if (!editDayOff && hasTag) {
        finalNote = finalNote
          .replace(/Masuk di hari libur \(\+Rp20\.000\)\s*·?\s*/gi, '')
          .replace(/Masuk di hari libur\s*·?\s*/gi, '')
          .trim()
      }
      correctAttendance(
        editing.id,
        {
          employeeId: editEmpId,
          date: editDate,
          checkIn: editIn ? new Date(editIn).toISOString() : editing.checkIn,
          checkOut: editOut ? new Date(editOut).toISOString() : null,
          ...(editLate !== '' ? { lateMinutes: Number(editLate) } : {}),
          source: editSource,
          note: finalNote,
          clearPhotos: editClearPhotos,
        },
        editReason.trim() || 'Diubah langsung oleh Owner',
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
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={openAdd} className="btn btn-accent btn-sm">
            <Plus className="size-4" aria-hidden />
            Tambah Absensi
          </button>
          <button
            type="button"
            onClick={() => downloadCsv(`absensi-${period}.csv`, attendanceCsv(records, employees, now))}
            className="btn btn-secondary btn-sm"
          >
            <Download className="size-4" aria-hidden />
            Ekspor CSV
          </button>
        </div>
      </div>

      <Hint>Owner memiliki kontrol penuh untuk menambah, mengedit seluruh data absensi (karyawan, tanggal, jam, keterlambatan, status hari libur, catatan), dan menghapus catatan absensi. Semua perubahan tercatat di Audit.</Hint>

      {addOpen && (
        <Card>
          <h2 className="mb-3 text-base font-bold">Tambah Absensi Manual (Owner)</h2>
          <form onSubmit={submitAdd} noValidate className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm font-semibold">
              Karyawan
              <select value={addEmpId} onChange={(e) => setAddEmpId(e.target.value)} className={`${inputClass} mt-1.5`}>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Tanggal
              <input type="date" value={addDate} onChange={(e) => setAddDate(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Jam masuk
              <input type="time" value={addIn} onChange={(e) => setAddIn(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Jam pulang (opsional)
              <input type="time" value={addOut} onChange={(e) => setAddOut(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Menit terlambat (kosong = otomatis)
              <input
                inputMode="numeric"
                value={addLate}
                onChange={(e) => setAddLate(sanitizeIntegerInput(e.target.value))}
                placeholder="0"
                className={`${inputClass} mt-1.5`}
              />
            </label>
            <label className="block text-sm font-semibold">
              Catatan (opsional)
              <input value={addNote} onChange={(e) => setAddNote(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2 lg:col-span-3">
              <input type="checkbox" checked={addDayOff} onChange={(e) => setAddDayOff(e.target.checked)} />
              Tandai masuk di hari libur (+Rp20.000)
            </label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <button type="submit" className={primaryButton}>
                Simpan Absensi
              </button>
              <button type="button" onClick={() => setAddOpen(false)} className="btn btn-secondary">
                Batal
              </button>
            </div>
          </form>
          {addError && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {addError}
            </p>
          )}
        </Card>
      )}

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
            Edit Penuh Absensi · {name(editing.employeeId)} ({editing.date})
          </h2>
          <form onSubmit={submitCorrection} noValidate className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm font-semibold">
              Karyawan
              <select value={editEmpId} onChange={(e) => setEditEmpId(e.target.value)} className={`${inputClass} mt-1.5`}>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Tanggal
              <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Sumber absen
              <select value={editSource} onChange={(e) => setEditSource(e.target.value as 'selfie' | 'manual')} className={`${inputClass} mt-1.5`}>
                <option value="selfie">Selfie</option>
                <option value="manual">Manual</option>
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Jam masuk
              <input type="datetime-local" value={editIn} onChange={(e) => setEditIn(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Jam pulang (kosongkan jika belum pulang)
              <input type="datetime-local" value={editOut} onChange={(e) => setEditOut(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Menit terlambat (0 = tepat waktu)
              <input
                inputMode="numeric"
                value={editLate}
                onChange={(e) => setEditLate(sanitizeIntegerInput(e.target.value))}
                placeholder="0"
                className={`${inputClass} mt-1.5`}
              />
            </label>
            <label className="block text-sm font-semibold sm:col-span-2">
              Catatan
              <input value={editNote} onChange={(e) => setEditNote(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Alasan edit (tercatat di Audit)
              <input value={editReason} onChange={(e) => setEditReason(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2 lg:col-span-3">
              <input type="checkbox" checked={editDayOff} onChange={(e) => setEditDayOff(e.target.checked)} />
              Tandai masuk di hari libur (+Rp20.000)
            </label>
            {(editing.photoIn || editing.photoOut) && (
              <label className="flex items-center gap-2 text-sm font-semibold text-danger sm:col-span-2 lg:col-span-3">
                <input type="checkbox" checked={editClearPhotos} onChange={(e) => setEditClearPhotos(e.target.checked)} />
                Hapus foto selfie pada catatan absen ini
              </label>
            )}
            <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
              <button type="submit" className={primaryButton}>
                Simpan Perubahan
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
