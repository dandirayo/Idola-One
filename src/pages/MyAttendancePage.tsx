import { FilePlus2, LogIn, LogOut } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { SelfieCapture } from '@/components/SelfieCapture'
import { Card, StatusChip } from '@/components/ui'
import { activeAttendance, checkIn, checkOut } from '@/data/attendance'
import { useStore } from '@/data/store'
import { classifyAttendanceRecord, sessionStatusLabel } from '@/lib/attendance-summary'
import { useAuth } from '@/lib/auth'
import { formatDuration, slotLabel, weekdayIndex, workDurationMinutes } from '@/lib/shifts'

const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' })
const day = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long' })

export function MyAttendancePage() {
  const { session, businessId } = useAuth()
  const business = useStore((s) => s.businesses.find((b) => b.id === businessId))
  const attendance = useStore((s) => s.attendance)
  const shifts = useStore((s) => s.shifts)
  const [mode, setMode] = useState<'in' | 'out' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const submittingRef = useRef(false)

  const employeeId = session?.employeeId
  if (!session || !employeeId) {
    return (
      <Card>
        <p className="font-semibold">Absensi hanya untuk akun karyawan.</p>
      </Card>
    )
  }

  const now = new Date()
  const active = activeAttendance(employeeId, now)
  const classified = active ? classifyAttendanceRecord(active, now) : null
  const slot = shifts.find((r) => r.employeeId === employeeId && r.weekday === weekdayIndex(now))
  const history = attendance
    .filter((a) => a.employeeId === employeeId)
    .sort((a, b) => b.checkIn.localeCompare(a.checkIn))
    .slice(0, 7)

  const liveDuration = active
    ? workDurationMinutes(active.checkIn, active.checkOut ?? now.toISOString())
    : null

  function onCapture(photo: string) {
    if (submittingRef.current) return
    submittingRef.current = true
    setError(null)
    setDone(null)
    const idemKey = `att-${mode}-${employeeId}-${Date.now()}`
    try {
      if (mode === 'in') {
        const rec = checkIn(employeeId!, photo, new Date(), { idempotencyKey: idemKey })
        setDone(rec.lateMinutes > 0 ? `Absen masuk tercatat. Terlambat ${rec.lateMinutes} menit.` : 'Absen masuk tercatat. Tepat waktu.')
      } else if (mode === 'out') {
        const out = checkOut(employeeId!, photo, new Date(), { idempotencyKey: idemKey })
        const dur = formatDuration(workDurationMinutes(out.checkIn, out.checkOut))
        setDone(`Absen pulang tercatat. Durasi kerja: ${dur}. Terima kasih.`)
      }
      setMode(null)
    } catch (err) {
      setMode(null)
      setError(err instanceof Error ? err.message : 'Gagal mencatat absensi.')
    } finally {
      submittingRef.current = false
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Absensi</h1>
          <p className="mt-1 text-base text-muted">
            {session.name}{business ? ` · ${business.name}` : ''} · {day.format(now)}
          </p>
        </div>
        <Link to="/requests/new?group=shift&type=forgot_attendance" className="btn btn-secondary btn-sm">
          <FilePlus2 className="size-4" aria-hidden />
          Ajukan Lupa Absen
        </Link>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-muted">Jadwal hari ini</p>
            <p className="text-xl font-bold">{slotLabel(slot)}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {classified ? (
              <StatusChip
                label={sessionStatusLabel[classified.sessionStatus]}
                tone={classified.sessionStatus === 'CHECKED_IN' ? 'lime' : classified.sessionStatus === 'INCOMPLETE' ? 'peach' : 'cream'}
              />
            ) : (
              <StatusChip label="Belum absen" tone="peach" />
            )}
            {active && active.lateMinutes > 0 && (
              <StatusChip label={`Terlambat ${active.lateMinutes} mnt`} tone="peach" />
            )}
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-3">
          <div className="rounded-2xl bg-canvas p-3 sm:p-4">
            <dt className="text-xs font-semibold text-muted sm:text-sm">Masuk</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{active ? time.format(new Date(active.checkIn)) : '--:--'}</dd>
          </div>
          <div className="rounded-2xl bg-canvas p-3 sm:p-4">
            <dt className="text-xs font-semibold text-muted sm:text-sm">Pulang</dt>
            <dd className="mt-1 text-2xl font-bold tabular-nums sm:text-3xl">{active?.checkOut ? time.format(new Date(active.checkOut)) : '--:--'}</dd>
          </div>
          <div className="rounded-2xl bg-canvas p-3 sm:p-4">
            <dt className="text-xs font-semibold text-muted sm:text-sm">Durasi</dt>
            <dd className="mt-1 text-xl font-bold tabular-nums sm:text-2xl">{formatDuration(liveDuration)}</dd>
          </div>
        </dl>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button type="button" disabled={!!active} onClick={() => setMode('in')} className="btn btn-primary btn-lg w-full">
            <LogIn className="size-5" aria-hidden />
            Absen Masuk
          </button>
          <button type="button" disabled={!active || !!active.checkOut} onClick={() => setMode('out')} className="btn btn-accent btn-lg w-full">
            <LogOut className="size-5" aria-hidden />
            Absen Pulang
          </button>
        </div>

        {done && (
          <p role="status" className="mt-4 rounded-2xl bg-lime-soft p-3 text-base font-semibold text-success">
            {done}
          </p>
        )}
        {error && (
          <p role="alert" className="mt-4 rounded-2xl bg-peach p-3 text-base font-semibold text-danger">
            {error}
          </p>
        )}
        <p className="mt-4 text-sm text-muted">
          Waktu absen dicatat oleh sistem. Lupa absen atau ingin izin? Gunakan tombol Ajukan Izin / Lupa Absen di atas.
        </p>
      </Card>

      <section aria-labelledby="hist">
        <h2 id="hist" className="mb-3 text-lg font-bold">
          7 absensi terakhir
        </h2>
        {history.length === 0 ? (
          <Card>
            <p className="text-sm text-muted">Belum ada absensi.</p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {history.map((a) => {
              const info = classifyAttendanceRecord(a, now)
              return (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-3 text-sm shadow-card">
                  <span>
                    <span className="font-semibold">{a.date}</span>
                    <span className="block text-xs text-muted">
                      {time.format(new Date(a.checkIn))} – {a.checkOut ? time.format(new Date(a.checkOut)) : 'belum pulang'}
                      {' · '}{formatDuration(info.durationMinutes)}
                      {a.source === 'manual' ? ' · manual' : ''}
                      {info.corrected ? ' · dikoreksi' : ''}
                    </span>
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {info.sessionStatus === 'INCOMPLETE' && <StatusChip label="Belum lengkap" tone="peach" />}
                    {a.lateMinutes > 0 ? (
                      <StatusChip label={`Terlambat ${a.lateMinutes} mnt`} tone="peach" />
                    ) : (
                      <StatusChip label="Tepat waktu" tone="lime" />
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {mode && <SelfieCapture title={mode === 'in' ? 'Selfie absen masuk' : 'Selfie absen pulang'} onCapture={onCapture} onCancel={() => setMode(null)} />}
    </div>
  )
}
