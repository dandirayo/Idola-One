import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { Card, Hint, StatusChip } from '@/components/ui'
import { DeleteButton } from '@/components/ConfirmDialog'
import { cancelIncentivePayment, cancelPayroll } from '@/data/admin'
import { payIncentive, payWeeklySalary } from '@/data/payroll'
import { useStore } from '@/data/store'
import { formatQty, formatRupiah } from '@/lib/format'
import { paymentMethodLabel, type PaymentMethod } from '@/lib/orders'
import { computeWeeklyPayrollSummary, weekRangeLabel, weekStartKey } from '@/lib/payroll'

type Tab = 'salary' | 'incentive'
const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

export function PayrollPage() {
  const employees = useStore((s) => s.employees)
  const payrolls = useStore((s) => s.payrolls)
  const incentives = useStore((s) => s.incentives)
  const attendance = useStore((s) => s.attendance)
  const requests = useStore((s) => s.requests)

  const [tab, setTab] = useState<Tab>('salary')
  const [week, setWeek] = useState(() => weekStartKey(new Date()))
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [error, setError] = useState<string | null>(null)

  const shift = (delta: number) => {
    const [y, m, d] = week.split('-').map(Number)
    setWeek(weekStartKey(new Date(y, m - 1, d + delta * 7)))
  }
  const currentWeek = weekStartKey(new Date())
  const name = (id: string) => employees.find((e) => e.id === id)?.name ?? id

  function run(fn: () => void) {
    setError(null)
    try {
      fn()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.')
    }
  }

  const earned = incentives.filter((i) => i.status === 'earned')
  const paidInc = incentives.filter((i) => i.status === 'paid')
  const earnedTotal = earned.reduce((s, i) => s + i.amount, 0)
  const methodSelect = (
    <label className="text-sm font-semibold">
      <span className="sr-only">Metode bayar</span>
      <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className="field w-40">
        {(Object.keys(paymentMethodLabel) as PaymentMethod[]).map((m) => (
          <option key={m} value={m}>
            {paymentMethodLabel[m]}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold sm:text-3xl">Gaji & Insentif</h1>

      <Hint>Gaji dan insentif yang dibayar menjadi pengeluaran dan kas keluar di Buku Kas. Insentif yang belum dibayar tidak mengurangi kas.</Hint>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="seg" role="tablist" aria-label="Jenis">
          {(
            [
              ['salary', 'Gaji mingguan'],
              ['incentive', `Insentif${earned.length > 0 ? ` (${earned.length})` : ''}`],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className="seg-item"
            >
              {label}
            </button>
          ))}
        </div>
        {methodSelect}
      </div>

      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}

      {tab === 'salary' ? (
        <div className="space-y-4" role="tabpanel" aria-label="Gaji mingguan">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => shift(-1)} aria-label="Minggu sebelumnya" className="icon-btn icon-btn-outline icon-btn-sm">
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <p className="text-sm font-semibold">
              Minggu {weekRangeLabel(week)} {week === currentWeek && <StatusChip label="Minggu ini" tone="lime" />}
            </p>
            <button
              type="button"
              disabled={week >= currentWeek}
              onClick={() => shift(1)}
              aria-label="Minggu berikutnya"
              className="icon-btn icon-btn-outline icon-btn-sm"
            >
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>

          {(() => {
            const activeEmployees = employees.filter((e) => e.active)
            const rows = activeEmployees.map((e) => ({
              employee: e,
              paid: payrolls.find((p) => p.employeeId === e.id && p.weekStart === week),
              summary: computeWeeklyPayrollSummary(e, week, attendance, requests, incentives),
            }))
            const unpaidTotal = rows.filter((r) => !r.paid).reduce((s, r) => s + r.summary.netPay, 0)
            const totalOvertime = rows.reduce((s, r) => s + r.summary.overtimeBonus, 0)
            const totalDayOff = rows.reduce((s, r) => s + r.summary.dayOffWorkBonus, 0)
            const totalAdvance = rows.reduce((s, r) => s + r.summary.cashAdvanceDeduction, 0)

            return (
              <>
                <Card variant="dark" className="p-4">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-lime">Hitung-hitungan Akhir Minggu Ini</p>
                      <p className="mt-1 text-2xl font-bold tabular-nums">{formatRupiah(unpaidTotal)}</p>
                      <p className="mt-0.5 text-xs text-white/70">Total gaji bersih belum dibayar ({rows.filter((r) => !r.paid).length} karyawan)</p>
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-white/80">
                      <span>Lembur: +{formatRupiah(totalOvertime)}</span>
                      <span>Masuk libur: +{formatRupiah(totalDayOff)}</span>
                      <span>Kasbon: −{formatRupiah(totalAdvance)}</span>
                    </div>
                  </div>
                </Card>

                <ul className="space-y-3">
                  {rows.map(({ employee: e, paid, summary }) => (
                    <li key={e.id} className="space-y-3 rounded-card bg-surface p-4 shadow-card">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="min-w-0 flex-1 basis-40">
                          <p className="font-semibold">{e.name}</p>
                          <p className="text-xs text-muted">
                            {e.position} · Gaji pokok {formatRupiah(summary.baseSalary)} / minggu
                          </p>
                        </div>
                        {paid ? (
                          <>
                            <span className="text-right text-sm">
                              <StatusChip label="Dibayar" tone="lime" />
                              <span className="block text-xs text-muted">
                                {formatRupiah(paid.amount)} · {dateTime.format(new Date(paid.at))}
                              </span>
                            </span>
                            <DeleteButton
                              label={`Batalkan gaji ${e.name}`}
                              title={`Batalkan gaji ${e.name} minggu ini?`}
                              impacts={[`Kas keluar ${formatRupiah(paid.amount)} dibalik.`, 'Minggu ini bisa dibayar ulang.']}
                              reasonRequired
                              confirmLabel="Batalkan Gaji"
                              onConfirm={(reason) => cancelPayroll(paid.id, reason)}
                            />
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => run(() => payWeeklySalary(e.id, week, summary.netPay, method))}
                            aria-label={`Bayar gaji bersih ${e.name} ${formatRupiah(summary.netPay)}`}
                            className="btn btn-primary btn-sm"
                          >
                            Bayar {formatRupiah(summary.netPay)}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-canvas p-3 text-xs sm:grid-cols-4">
                        <div>
                          <span className="block text-muted">Gaji pokok</span>
                          <span className="font-semibold tabular-nums">{formatRupiah(summary.baseSalary)}</span>
                        </div>
                        <div>
                          <span className="block text-muted">Lembur ({summary.overtimeCount}×)</span>
                          <span className={`font-semibold tabular-nums ${summary.overtimeBonus > 0 ? 'text-success' : ''}`}>
                            +{formatRupiah(summary.overtimeBonus)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-muted">Masuk libur ({summary.dayOffWorkCount}×)</span>
                          <span className={`font-semibold tabular-nums ${summary.dayOffWorkBonus > 0 ? 'text-success' : ''}`}>
                            +{formatRupiah(summary.dayOffWorkBonus)}
                          </span>
                        </div>
                        <div>
                          <span className="block text-muted">Kasbon ({summary.cashAdvanceCount}×)</span>
                          <span className={`font-semibold tabular-nums ${summary.cashAdvanceDeduction > 0 ? 'text-danger' : ''}`}>
                            −{formatRupiah(summary.cashAdvanceDeduction)}
                          </span>
                        </div>
                      </div>

                      {summary.unpaidIncentiveTotal > 0 && (
                        <p className="text-xs text-muted">
                          Catatan: masih ada {summary.unpaidIncentiveCount} insentif item belum dibayar ({formatRupiah(summary.unpaidIncentiveTotal)}) di tab Insentif.
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )
          })()}
        </div>
      ) : (
        <div className="space-y-5" role="tabpanel" aria-label="Insentif">
          <Card className="p-4">
            <p className="text-xs font-semibold text-muted">Belum dibayar</p>
            <p className="mt-1 text-xl font-bold">{formatRupiah(earnedTotal)}</p>
            <p className="text-xs text-muted">{earned.length} hak insentif</p>
          </Card>

          <section aria-labelledby="earned">
            <h2 id="earned" className="mb-3 text-lg font-bold">
              Hak insentif
            </h2>
            {earned.length === 0 ? (
              <Card>
                <p className="text-sm text-muted">Belum ada. Hak insentif tercatat saat pesanan sepatu, helm, atau tas berstatus Siap Diambil.</p>
              </Card>
            ) : (
              <ul className="space-y-3">
                {earned.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 rounded-card bg-surface p-4 shadow-card">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="font-semibold">
                        {name(i.employeeId)} · {i.itemName} {formatQty(i.qty)} pcs
                      </p>
                      <p className="text-xs text-muted">
                        {i.orderNumber} · {formatRupiah(i.perUnit)} per pcs
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => run(() => payIncentive(i.id, method))}
                      aria-label={`Bayar insentif ${name(i.employeeId)} ${formatRupiah(i.amount)}`}
                      className="btn btn-primary btn-sm"
                    >
                      Bayar {formatRupiah(i.amount)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {paidInc.length > 0 && (
            <section aria-labelledby="paid-inc">
              <h2 id="paid-inc" className="mb-3 text-lg font-bold">
                Sudah dibayar
              </h2>
              <ul className="space-y-2 text-sm">
                {paidInc.map((i) => (
                  <li key={i.id} className="flex justify-between rounded-2xl bg-surface p-3 shadow-card">
                    <span>
                      {name(i.employeeId)} · {i.itemName} ({i.orderNumber})
                    </span>
                    <span className="flex items-center gap-2">
                      <span className="font-semibold">{formatRupiah(i.amount)}</span>
                      <DeleteButton
                        label={`Batalkan insentif ${i.itemName} ${i.orderNumber}`}
                        title="Batalkan pembayaran insentif?"
                        impacts={[`Kas keluar ${formatRupiah(i.amount)} dibalik.`, 'Insentif kembali menjadi hak yang belum dibayar.']}
                        reasonRequired
                        confirmLabel="Batalkan Pembayaran"
                        onConfirm={(reason) => cancelIncentivePayment(i.id, reason)}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}
