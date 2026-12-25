import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Card, Hint, inputClass, primaryButton, SectionTitle, StatusChip } from '@/components/ui'
import { DeleteButton } from '@/components/ConfirmDialog'
import { deleteProject, deleteProjectBatch, deleteProjectPayment } from '@/data/admin'
import {
  addProjectBatch,
  addProjectPayment,
  createProject,
  projectBilled,
  projectGrossBilled,
  projectPaid,
  reportProjectFromEmployee,
  setProjectStatus,
  updateProjectDetails,
} from '@/data/projects'
import { useStore, type Project } from '@/data/store'
import { useAuth } from '@/lib/auth'
import { formatQty, formatRupiah } from '@/lib/format'
import { sanitizeDecimalInput, sanitizeIntegerInput } from '@/lib/input-sanitize'
import { paymentMethodLabel, type PaymentMethod } from '@/lib/orders'
import { progressPercent, type RateType } from '@/lib/projects'

const dateTime = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })
const toInt = (v: string) => Number(v.replace(/\./g, '').replace(',', '.'))

function ProjectDetail({ project }: { project: Project }) {
  const batches = useStore((s) => s.projectBatches).filter((b) => b.projectId === project.id)
  const payments = useStore((s) => s.projectPayments).filter((p) => p.projectId === project.id)

  const [pcs, setPcs] = useState('')
  const [kg, setKg] = useState('')
  const [batchSacks, setBatchSacks] = useState('')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('transfer')

  const [editRate, setEditRate] = useState(String(project.rate))
  const [editSacks, setEditSacks] = useState(String(project.sacks ?? ''))
  const [editTrips, setEditTrips] = useState(String(project.deliveryTrips ?? ''))
  const [editDeduction, setEditDeduction] = useState(String(project.deliveryDeduction ?? ''))
  const [savedMsg, setSavedMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const gross = projectGrossBilled(project.id)
  const deduction = Math.max(0, project.deliveryDeduction ?? 0)
  const billed = projectBilled(project.id)
  const paid = projectPaid(project.id)
  const remaining = billed - paid
  const totalKg = batches.reduce((s, b) => s + b.kg, 0)
  const donePcs = batches.reduce((s, b) => s + b.pcs, 0)
  const progress = progressPercent(project.targetPcs, batches)
  const active = project.status === 'active'

  function run(fn: () => void) {
    setError(null)
    setSavedMsg(null)
    try {
      fn()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.')
    }
  }

  return (
    <div className="mt-4 space-y-4 border-t border-line pt-4">
      <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-canvas p-3">
          <p className="text-xs text-muted">Tagihan kotor ({formatQty(totalKg)} kg)</p>
          <p className="font-bold tabular-nums">{formatRupiah(gross)}</p>
        </div>
        <div className="rounded-xl bg-canvas p-3">
          <p className="text-xs text-muted">
            Potongan Lalamove{project.deliveryTrips ? ` (${project.deliveryTrips}×)` : ''}
          </p>
          <p className={`font-bold tabular-nums ${deduction > 0 ? 'text-danger' : ''}`}>
            −{formatRupiah(deduction)}
          </p>
        </div>
        <div className="rounded-xl bg-canvas p-3">
          <p className="text-xs text-muted">Tagihan bersih · Terbayar</p>
          <p className="font-bold tabular-nums">
            {formatRupiah(billed)} <span className="text-xs font-normal text-muted">/ {formatRupiah(paid)}</span>
          </p>
        </div>
        <div className="rounded-xl bg-canvas p-3">
          <p className="text-xs text-muted">Sisa tagihan</p>
          <p className="font-bold tabular-nums">{formatRupiah(remaining)}</p>
        </div>
      </div>

      <p className="text-xs text-muted">
        {project.sacks ? `${project.sacks} karung · ` : ''}
        {totalKg > 0 ? `${formatQty(totalKg)} kg · ` : ''}
        {project.rateType === 'pcs' ? `Kemajuan ${donePcs} dari ${project.targetPcs} pcs (${progress}%) · ` : ''}
        Tarif {formatRupiah(project.rate)}/{project.rateType}.
        {project.reportedBy ? ` Dilaporkan oleh ${project.reportedBy}.` : ''}
      </p>

      {active && (
        <form
          noValidate
          className="space-y-2 rounded-2xl bg-canvas p-3"
          onSubmit={(e: FormEvent) => {
            e.preventDefault()
            run(() => {
              updateProjectDetails(project.id, {
                rate: toInt(editRate),
                sacks: editSacks.trim() === '' ? 0 : toInt(editSacks),
                deliveryTrips: editTrips.trim() === '' ? 0 : toInt(editTrips),
                deliveryDeduction: editDeduction.trim() === '' ? 0 : toInt(editDeduction),
              })
              setSavedMsg('Rincian karung, tarif, dan potongan Lalamove diperbarui.')
            })
          }}
        >
          <p className="text-sm font-bold">Atur Karung, Tarif &amp; Potongan Lalamove</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="block text-xs font-semibold">
              Jumlah karung
              <input
                inputMode="numeric"
                value={editSacks}
                onChange={(e) => setEditSacks(sanitizeIntegerInput(e.target.value))}
                placeholder="10"
                className={`${inputClass} mt-1 bg-surface`}
              />
            </label>
            <label className="block text-xs font-semibold">
              Tarif (Rp/{project.rateType})
              <input
                inputMode="numeric"
                value={editRate}
                onChange={(e) => setEditRate(sanitizeIntegerInput(e.target.value))}
                placeholder="3500"
                className={`${inputClass} mt-1 bg-surface`}
              />
            </label>
            <label className="block text-xs font-semibold">
              Lalamove (berapa kali)
              <input
                inputMode="numeric"
                value={editTrips}
                onChange={(e) => setEditTrips(sanitizeIntegerInput(e.target.value))}
                placeholder="2"
                className={`${inputClass} mt-1 bg-surface`}
              />
            </label>
            <label className="block text-xs font-semibold">
              Potongan Lalamove (Rp)
              <input
                inputMode="numeric"
                value={editDeduction}
                onChange={(e) => setEditDeduction(sanitizeIntegerInput(e.target.value))}
                placeholder="150000"
                className={`${inputClass} mt-1 bg-surface`}
              />
            </label>
          </div>
          <button type="submit" className="btn btn-outline btn-sm">
            Simpan Rincian &amp; Potongan
          </button>
        </form>
      )}

      {active && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form
            noValidate
            className="space-y-2 rounded-2xl bg-canvas p-3"
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              run(() => {
                addProjectBatch(project.id, {
                  pcs: pcs.trim() === '' ? 0 : toInt(pcs),
                  kg: kg.trim() === '' ? 0 : toInt(kg),
                  sacks: batchSacks.trim() === '' ? 0 : toInt(batchSacks),
                })
                setPcs('')
                setKg('')
                setBatchSacks('')
              })
            }}
          >
            <p className="text-sm font-bold">Catat timbangan / batch</p>
            <div className="grid grid-cols-3 gap-2">
              <label className="block text-xs font-semibold">
                Berat (kg)
                <input
                  inputMode="decimal"
                  value={kg}
                  onChange={(e) => setKg(sanitizeDecimalInput(e.target.value))}
                  placeholder="1400"
                  className={`${inputClass} mt-1 bg-surface`}
                />
              </label>
              <label className="block text-xs font-semibold">
                Karung
                <input
                  inputMode="numeric"
                  value={batchSacks}
                  onChange={(e) => setBatchSacks(sanitizeIntegerInput(e.target.value))}
                  placeholder="10"
                  className={`${inputClass} mt-1 bg-surface`}
                />
              </label>
              <label className="block text-xs font-semibold">
                Pcs (ops.)
                <input
                  inputMode="numeric"
                  value={pcs}
                  onChange={(e) => setPcs(sanitizeIntegerInput(e.target.value))}
                  placeholder="0"
                  className={`${inputClass} mt-1 bg-surface`}
                />
              </label>
            </div>
            <button type="submit" className="btn btn-primary btn-sm w-full">
              Simpan timbangan
            </button>
          </form>

          <form
            noValidate
            className="space-y-2 rounded-2xl bg-canvas p-3"
            onSubmit={(e: FormEvent) => {
              e.preventDefault()
              run(() => {
                addProjectPayment(project.id, toInt(amount), method)
                setAmount('')
              })
            }}
          >
            <p className="text-sm font-bold">Catat pembayaran termin</p>
            <div className="grid grid-cols-2 gap-2">
              <label className="block text-xs font-semibold">
                Nominal (Rp)
                <input inputMode="numeric" value={amount} onChange={(e) => setAmount(sanitizeIntegerInput(e.target.value))} className={`${inputClass} mt-1 bg-surface`} />
              </label>
              <label className="block text-xs font-semibold">
                Metode
                <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={`${inputClass} mt-1 bg-surface`}>
                  {(Object.keys(paymentMethodLabel) as PaymentMethod[]).map((m) => (
                    <option key={m} value={m}>
                      {paymentMethodLabel[m]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn btn-primary btn-sm flex-1">
                Catat
              </button>
              <button type="button" onClick={() => setAmount(String(Math.max(0, remaining)))} className="btn btn-outline btn-sm">
                Lunasi sisa
              </button>
            </div>
          </form>
        </div>
      )}

      {savedMsg && <p className="text-sm font-medium text-success">{savedMsg}</p>}
      {error && (
        <p role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-bold">Timbangan / Batch</h3>
          {batches.length === 0 ? (
            <p className="text-sm text-muted">Belum ada timbangan. Masukkan berat (kg) di form atas.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {[...batches].reverse().map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2">
                  <span>{b.date}</span>
                  <span className="font-semibold">
                    {b.kg > 0 ? `${formatQty(b.kg)} kg` : ''}
                    {b.sacks ? `${b.kg > 0 ? ' · ' : ''}${b.sacks} karung` : ''}
                    {b.pcs > 0 ? `${b.kg > 0 || b.sacks ? ' · ' : ''}${b.pcs} pcs` : ''}
                  </span>
                  <DeleteButton
                    label={`Hapus batch ${b.date}`}
                    title={`Hapus batch ${b.date}?`}
                    impacts={['Tagihan proyek dihitung ulang. Ditolak bila jadi lebih kecil dari yang sudah dibayar.']}
                    onConfirm={() => deleteProjectBatch(b.id)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h3 className="mb-2 text-sm font-bold">Pembayaran</h3>
          {payments.length === 0 ? (
            <p className="text-sm text-muted">Belum ada pembayaran.</p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {[...payments].reverse().map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2">
                  <span>
                    {paymentMethodLabel[p.method]} · {dateTime.format(new Date(p.at))}
                  </span>
                  <span className="font-semibold">{formatRupiah(p.amount)}</span>
                  <DeleteButton
                    label={`Hapus pembayaran ${formatRupiah(p.amount)}`}
                    title={`Hapus pembayaran termin ${formatRupiah(p.amount)}?`}
                    impacts={[`Kas masuk ${formatRupiah(p.amount)} dibalik di Buku Kas.`]}
                    reasonRequired
                    onConfirm={(reason) => deleteProjectPayment(p.id, reason)}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => run(() => setProjectStatus(project.id, active ? 'done' : 'active'))}
        className="btn btn-secondary btn-sm"
      >
        {active ? 'Tandai proyek selesai' : 'Buka kembali proyek'}
      </button>
      <DeleteButton
        label={`Hapus proyek ${project.name}`}
        className="btn btn-danger btn-sm ml-2"
        title={`Hapus proyek ${project.name}?`}
        impacts={[
          `${batches.length} batch dan ${payments.length} pembayaran ikut terhapus.`,
          payments.length > 0 ? `Kas masuk ${formatRupiah(payments.reduce((n, x) => n + x.amount, 0))} dibalik.` : 'Kas tidak berubah.',
          'Salinan proyek disimpan di Audit.',
        ]}
        reasonRequired
        confirmLabel="Hapus Proyek"
        onConfirm={(reason) => deleteProject(project.id, reason)}
      >
        Hapus Proyek
      </DeleteButton>
    </div>
  )
}

function EmployeeProjectsView() {
  const { session } = useAuth()
  const projects = useStore((s) => s.projects).filter((p) => p.status === 'active')
  const [clientName, setClientName] = useState('')
  const [sacks, setSacks] = useState('')
  const [trips, setTrips] = useState('0')
  const [note, setNote] = useState('')
  const [doneMsg, setDoneMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  function submitReport(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setDoneMsg(null)
    try {
      const p = reportProjectFromEmployee({
        clientName,
        sacks: sacks.trim() === '' ? 0 : toInt(sacks),
        deliveryTrips: trips.trim() === '' ? 0 : toInt(trips),
        note,
        reporterName: session?.name ?? 'Karyawan',
      })
      setDoneMsg(`Laporan "${p.name}" (${p.sacks} karung, Lalamove ${p.deliveryTrips ?? 0}×) terkirim ke Owner.`)
      setClientName('')
      setSacks('')
      setTrips('0')
      setNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim laporan proyek.')
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold sm:text-3xl">Lapor Proyek</h1>
      <Hint>Cukup isi nama proyek/pelanggan, jumlah karung, dan berapa kali pakai jasa antar Lalamove. Owner akan langsung dapat notifikasi untuk menghitung berat dan tagihannya.</Hint>

      <Card className="max-w-xl">
        <SectionTitle>Ada Proyek Masuk</SectionTitle>
        <form onSubmit={submitReport} noValidate className="space-y-4">
          <label className="block text-sm font-semibold">
            Nama pelanggan / proyek
            <input
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Contoh: Thrifting Aldi CS"
              className={`${inputClass} mt-1.5`}
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-sm font-semibold">
              Berapa karung
              <input
                inputMode="numeric"
                value={sacks}
                onChange={(e) => setSacks(sanitizeIntegerInput(e.target.value))}
                placeholder="Contoh: 10"
                className={`${inputClass} mt-1.5`}
              />
            </label>
            <label className="block text-sm font-semibold">
              Jasa antar Lalamove (×)
              <input
                inputMode="numeric"
                value={trips}
                onChange={(e) => setTrips(sanitizeIntegerInput(e.target.value))}
                placeholder="0"
                className={`${inputClass} mt-1.5`}
              />
            </label>
          </div>
          <label className="block text-sm font-semibold">
            Catatan (opsional)
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: Datang pagi, butuh cepat"
              className={`${inputClass} mt-1.5`}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}
          {doneMsg && (
            <p role="status" className="rounded-xl bg-lime-soft px-3 py-2 text-sm font-semibold text-success">
              {doneMsg}
            </p>
          )}
          <button type="submit" className={`${primaryButton} w-full sm:w-auto`}>
            Kirim Laporan ke Owner
          </button>
        </form>
      </Card>

      {projects.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">Proyek sedang berjalan</h2>
          <ul className="space-y-2">
            {projects.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-card bg-surface p-4 shadow-card">
                <div>
                  <p className="font-semibold">{p.name}</p>
                  <p className="text-xs text-muted">
                    {p.sacks ? `${p.sacks} karung` : 'Proyek aktif'}
                    {p.deliveryTrips ? ` · Lalamove ${p.deliveryTrips}×` : ''}
                  </p>
                </div>
                <StatusChip label="Berjalan" tone="lime" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

export function ProjectsPage() {
  const { session } = useAuth()
  const projects = useStore((s) => s.projects)
  const customers = useStore((s) => s.customers).filter((c) => c.active)
  const batches = useStore((s) => s.projectBatches)
  useStore((s) => s.projectPayments)

  const [openId, setOpenId] = useState<string | null>(projects[0]?.id ?? null)
  const [formOpen, setFormOpen] = useState(false)
  const [customerId, setCustomerId] = useState('')
  const [name, setName] = useState('')
  const [sacks, setSacks] = useState('')
  const [initialKg, setInitialKg] = useState('')
  const [target, setTarget] = useState('')
  const [rateType, setRateType] = useState<RateType>('kg')
  const [rate, setRate] = useState('3500')
  const [deliveryTrips, setDeliveryTrips] = useState('')
  const [deliveryDeduction, setDeliveryDeduction] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)

  if (session?.role === 'employee') {
    return <EmployeeProjectsView />
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      const sacksNum = sacks.trim() === '' ? 0 : toInt(sacks)
      const targetNum = target.trim() === '' ? Math.max(1, sacksNum || 1) : toInt(target)
      const p = createProject({
        customerId,
        name,
        targetPcs: targetNum,
        rateType,
        rate: toInt(rate),
        note,
        sacks: sacksNum || undefined,
        initialKg: initialKg.trim() === '' ? undefined : toInt(initialKg),
        deliveryTrips: deliveryTrips.trim() === '' ? undefined : toInt(deliveryTrips),
        deliveryDeduction: deliveryDeduction.trim() === '' ? undefined : toInt(deliveryDeduction),
      })
      setOpenId(p.id)
      setFormOpen(false)
      setName('')
      setSacks('')
      setInitialKg('')
      setTarget('')
      setDeliveryTrips('')
      setDeliveryDeduction('')
      setNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat proyek.')
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Proyek</h1>
        <button type="button" onClick={() => setFormOpen((v) => !v)} aria-expanded={formOpen} className="btn btn-accent">
          <Plus className="size-4" aria-hidden />
          Proyek Baru
        </button>
      </div>

      <Hint>Laundry borongan &amp; thrifting (karung, total kg, tarif/kg, dan potongan antar-jemput Lalamove). Pembayaran termin otomatis masuk Buku Kas.</Hint>

      {formOpen && (
        <Card>
          <SectionTitle>Proyek baru</SectionTitle>
          <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm font-semibold">
              Pelanggan
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className={`${inputClass} mt-1.5`}>
                <option value="">Pilih pelanggan</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-semibold lg:col-span-2">
              Nama proyek
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Contoh: Thrifting Aldi CS" className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Jumlah karung
              <input inputMode="numeric" value={sacks} onChange={(e) => setSacks(sanitizeIntegerInput(e.target.value))} placeholder="10" className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Total berat awal (kg)
              <input inputMode="decimal" value={initialKg} onChange={(e) => setInitialKg(sanitizeDecimalInput(e.target.value))} placeholder="1400" className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Tarif per
              <select value={rateType} onChange={(e) => setRateType(e.target.value as RateType)} className={`${inputClass} mt-1.5`}>
                <option value="kg">kg</option>
                <option value="pcs">pcs</option>
              </select>
            </label>
            <label className="block text-sm font-semibold">
              Tarif (Rp/{rateType})
              <input inputMode="numeric" value={rate} onChange={(e) => setRate(sanitizeIntegerInput(e.target.value))} placeholder="3500" className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Lalamove (berapa kali)
              <input inputMode="numeric" value={deliveryTrips} onChange={(e) => setDeliveryTrips(sanitizeIntegerInput(e.target.value))} placeholder="2" className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Potongan Lalamove (Rp)
              <input inputMode="numeric" value={deliveryDeduction} onChange={(e) => setDeliveryDeduction(sanitizeIntegerInput(e.target.value))} placeholder="150000" className={`${inputClass} mt-1.5`} />
            </label>
            {rateType === 'pcs' && (
              <label className="block text-sm font-semibold">
                Target (pcs)
                <input inputMode="numeric" value={target} onChange={(e) => setTarget(sanitizeIntegerInput(e.target.value))} className={`${inputClass} mt-1.5`} />
              </label>
            )}
            <label className="block text-sm font-semibold sm:col-span-2 lg:col-span-3">
              Catatan
              <input value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <div className="sm:col-span-2 lg:col-span-3">
              <button type="submit" className={primaryButton}>
                Simpan proyek
              </button>
            </div>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </Card>
      )}

      {projects.length === 0 ? (
        <Card>
          <p className="font-semibold">Belum ada proyek.</p>
        </Card>
      ) : (
        <ul className="space-y-3">
          {projects.map((p) => {
            const pBatches = batches.filter((b) => b.projectId === p.id)
            const totalKg = pBatches.reduce((s, b) => s + b.kg, 0)
            const progress = progressPercent(p.targetPcs, pBatches)
            const expanded = openId === p.id
            const net = projectBilled(p.id)
            return (
              <li key={p.id} className="rounded-card bg-surface p-4 shadow-card">
                <button type="button" onClick={() => setOpenId(expanded ? null : p.id)} aria-expanded={expanded} className="flex w-full flex-wrap items-center gap-3 text-left">
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="block truncate font-semibold">{p.name}</span>
                    <span className="block text-xs text-muted">
                      {p.customerName}
                      {p.sacks ? ` · ${p.sacks} karung` : ''}
                      {totalKg > 0 ? ` · ${formatQty(totalKg)} kg` : ''}
                      {` · ${formatRupiah(p.rate)}/${p.rateType}`}
                      {p.deliveryTrips ? ` · Lalamove ${p.deliveryTrips}×` : ''}
                    </span>
                  </span>
                  <div className="flex items-center gap-2">
                    {totalKg === 0 && p.reportedBy && <StatusChip label="Perlu input kg" tone="peach" />}
                    <StatusChip label={p.status === 'active' ? 'Berjalan' : 'Selesai'} tone={p.status === 'active' ? 'lime' : 'cream'} />
                  </div>
                  <span className="w-32 text-right">
                    {p.rateType === 'kg' ? (
                      <>
                        <span className="block text-xs text-muted">Tagihan bersih</span>
                        <span className="block text-sm font-bold tabular-nums">{formatRupiah(net)}</span>
                      </>
                    ) : (
                      <>
                        <span className="block text-xs font-semibold">{progress}%</span>
                        <span className="block h-2 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Kemajuan ${p.name}`}>
                          <span className="block h-full bg-success" style={{ width: `${progress}%` }} />
                        </span>
                      </>
                    )}
                  </span>
                </button>
                {expanded && <ProjectDetail project={p} />}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
