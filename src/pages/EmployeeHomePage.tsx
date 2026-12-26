import { ChevronRight, Plus, Printer, type LucideIcon } from 'lucide-react'
import { concept } from '@/lib/icons'
import { Link } from 'react-router'
import { Card, StatusChip } from '@/components/ui'
import { useStore } from '@/data/store'
import { useAuth } from '@/lib/auth'
import { formatRupiah } from '@/lib/format'
import { getPrinterReadyInfo } from '@/lib/printer'
import { dateKey, slotLabel, weekdayIndex } from '@/lib/shifts'

const time = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' })

function BigAction({
  to,
  icon: Icon,
  label,
  hint,
  accent,
}: {
  to: string
  icon: LucideIcon
  label: string
  hint: string
  accent?: string
}) {
  return (
    <Link to={to} className="flex min-h-32 flex-col justify-between rounded-card bg-surface p-4 shadow-card card-hover">
      <span className={`grid size-11 place-items-center rounded-2xl ${accent ?? 'bg-lilac'}`}>
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="mt-3 block">
        <span className="block text-base font-bold leading-snug">{label}</span>
        <span className="mt-0.5 block text-xs text-muted">{hint}</span>
      </span>
    </Link>
  )
}

export function EmployeeHomePage() {
  const { session } = useAuth()
  const orders = useStore((s) => s.orders)
  const shifts = useStore((s) => s.shifts)
  const attendance = useStore((s) => s.attendance)
  const incentives = useStore((s) => s.incentives)

  if (!session) return null
  const now = new Date()
  const employeeId = session.employeeId
  const slot = shifts.find((r) => r.employeeId === employeeId && r.weekday === weekdayIndex(now))
  const today = attendance.find((a) => a.employeeId === employeeId && a.date === dateKey(now))
  const ready = orders.filter((o) => o.status === 'ready').length
  const toProcess = orders.filter((o) => o.status === 'received' || o.status === 'processing').length
  const myIncentive = incentives.filter((i) => i.employeeId === employeeId && i.status === 'earned').reduce((s, i) => s + i.amount, 0)
  const printer = getPrinterReadyInfo()

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold sm:text-3xl">Halo, {session.name}</h1>
        <Link to="/profile#printer" className="inline-flex items-center gap-1.5" title={printer.detail}>
          <Printer className="size-4 text-muted" aria-hidden />
          <StatusChip label={printer.label} tone={printer.ready ? 'lime' : 'peach'} />
        </Link>
      </div>

      <Card variant="dark">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="stat-label text-xs font-semibold">Jadwal hari ini</p>
            <p className="mt-1 whitespace-nowrap text-lg font-bold tabular-nums">{slotLabel(slot ? { start: slot.start, end: slot.end } : null)}</p>
          </div>
          <div>
            <p className="stat-label text-xs font-semibold">Absensi hari ini</p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {today ? time.format(new Date(today.checkIn)) : 'Belum absen'}
            </p>
            <p className="mt-0.5 text-xs text-white/70">
              {today ? (today.checkOut ? `Pulang ${time.format(new Date(today.checkOut))}` : 'Sudah masuk') : 'Ketuk tombol di bawah'}
            </p>
          </div>
        </div>
        <Link to="/attendance/me" className="btn btn-accent btn-lg mt-4 w-full">
          <concept.attendance aria-hidden />
          {!today ? 'Absen Masuk' : today.checkOut ? 'Lihat Absensi' : 'Absen Pulang'}
        </Link>
      </Card>

      <section aria-label="Menu utama">
        <div className="grid grid-cols-2 gap-3">
          <BigAction to="/orders/new" icon={Plus} label="Pesanan Baru" hint="Terima cucian" accent="bg-lime-soft" />
          <BigAction to="/requests/new?type=expense" icon={concept.cash} label="Catat Pengeluaran" hint="Gas, plastik, dll." accent="bg-peach" />
          <BigAction to="/requests/new?group=shift&type=overtime" icon={concept.shifts} label="Ajukan Lembur" hint="Bonus +Rp20.000" accent="bg-lilac" />
          <BigAction to="/shifts/me" icon={concept.orders} label="Jadwal & Libur" hint="Libur, izin, shift" accent="bg-cream" />
        </div>
      </section>

      <Card className="p-3 sm:p-4">
        <ul className="divide-y divide-line text-sm sm:text-base">
          {[
            { to: '/orders', label: 'Cucian perlu diproses', value: toProcess },
            { to: '/orders', label: 'Siap diambil pelanggan', value: ready },
          ].map((row) => (
            <li key={row.label}>
              <Link to={row.to} className="flex min-h-12 items-center justify-between gap-3">
                <span className="font-semibold">{row.label}</span>
                <span className="flex items-center gap-2">
                  <span className="grid min-w-8 place-items-center rounded-full bg-canvas px-2 py-0.5 text-base font-bold tabular-nums">{row.value}</span>
                  <ChevronRight className="size-4 text-muted" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
          <li>
            <Link to="/projects" className="flex min-h-12 items-center justify-between gap-3">
              <span className="font-semibold">Lapor Proyek (Karung / Lalamove)</span>
              <ChevronRight className="size-4 text-muted" aria-hidden />
            </Link>
          </li>
        </ul>
      </Card>

      {myIncentive > 0 && (
        <Card className="flex items-center justify-between gap-3 p-4">
          <p className="text-sm font-semibold text-muted">Insentif belum dibayar</p>
          <p className="text-lg font-bold tabular-nums">{formatRupiah(myIncentive)}</p>
        </Card>
      )}
    </div>
  )
}
