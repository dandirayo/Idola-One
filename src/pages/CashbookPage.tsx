import { DataList } from '@/components/DataList'
import { useMemo, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { CashRowActions } from '@/components/CashRowActions'
import { useAuth } from '@/lib/auth'
import { ManualCashForm } from '@/components/ManualCashForm'
import { Card, Hint, inputClass, primaryButton, SectionTitle } from '@/components/ui'
import { addExpense, useStore } from '@/data/store'
import { balance, choiceLabel, choiceRange, inRangeOrAll, initialPeriod, type CashEntry, summarize } from '@/lib/finance'
import { PeriodPicker } from '@/components/PeriodPicker'
import { formatRupiah } from '@/lib/format'
import { sanitizeDecimalInput, sanitizeIntegerInput } from '@/lib/input-sanitize'
import { ACTIVE_PAYMENT_METHODS, paymentMethodLabel, type PaymentMethod } from '@/lib/orders'

const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
const INITIAL_ROWS = 10

const QUICK_EXPENSES = [
  { label: 'LPG', description: 'Beli LPG', category: 'LPG' },
  { label: 'Plastik', description: 'Beli Plastik', category: 'Plastik' },
  { label: 'Sabun/Detergen', description: 'Beli Sabun/Detergen', category: 'Bahan Cuci' },
  { label: 'Parfum', description: 'Beli Parfum', category: 'Bahan Cuci' },
  { label: 'Freelance', description: 'Bayar Freelance', category: 'Freelance' },
  { label: 'Listrik', description: 'Bayar Listrik', category: 'Listrik' },
  { label: 'Air', description: 'Bayar Air', category: 'Air' },
  { label: 'Bensin', description: 'Beli Bensin', category: 'Bensin' },
] as const

export function CashbookPage() {
  const [params] = useSearchParams()
  const cash = useStore((s) => s.cash)
  const isOwner = useAuth().session?.role === 'owner'

  const [period, setPeriod] = useState(() => initialPeriod('today'))
  const periodText = choiceLabel(period)
  const [showAll, setShowAll] = useState(false)
  const [formOpen, setFormOpen] = useState(() => params.get('new') === 'expense')
  const [manualOpen, setManualOpen] = useState(false)
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('Operasional')
  const [amount, setAmount] = useState('')
  const [freelanceKg, setFreelanceKg] = useState('')
  const [freelanceItems, setFreelanceItems] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [error, setError] = useState<string | null>(null)
  const isFreelance =
    description.toLowerCase().includes('freelance') || category.toLowerCase().includes('freelance')

  const entries = useMemo(() => {
    const range = choiceRange(period)
    return cash.filter((e) => inRangeOrAll(e.at, range)).sort((a, b) => b.at.localeCompare(a.at))
  }, [cash, period])
  const summary = summarize(entries)
  const closing = balance(cash)
  const rows = showAll ? entries : entries.slice(0, INITIAL_ROWS)

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      const extras: string[] = []
      if (isFreelance && freelanceKg.trim()) extras.push(`${freelanceKg.trim()} kg`)
      if (isFreelance && freelanceItems.trim()) extras.push(`${freelanceItems.trim()} item`)
      const finalDesc = extras.length > 0 ? `${description.trim()} (${extras.join(' · ')})` : description
      addExpense(finalDesc, category, Number(amount.replace(/\./g, '').replace(',', '.')), method)
      setDescription('')
      setAmount('')
      setFreelanceKg('')
      setFreelanceItems('')
      setFormOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mencatat pengeluaran.')
    }
  }

  const actions = (e: CashEntry) => (
    <>
{isOwner && <CashRowActions entry={e} />}
    </>
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Buku Kas</h1>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setManualOpen((v) => !v)}
            aria-expanded={manualOpen}
            className="btn btn-outline"
          >
            Kas Manual
          </button>
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            aria-expanded={formOpen}
            className="btn btn-accent"
          >
            Catat Pengeluaran
          </button>
        </div>
      </div>

      {manualOpen && <ManualCashForm onDone={() => setManualOpen(false)} />}

      <Hint>Kas masuk terisi otomatis dari pembayaran pesanan, kas keluar dari pengeluaran dan pembelian stok.</Hint>

      {formOpen && (
        <Card className="space-y-3">
          <div>
            <p className="text-xs font-semibold text-muted">Pilih cepat pengeluaran rutin</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {QUICK_EXPENSES.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setDescription(preset.description)
                    setCategory(preset.category)
                  }}
                  className="btn btn-outline btn-sm"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
          <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            <label className="block text-sm font-semibold lg:col-span-2">
              Deskripsi
              <input value={description} onChange={(e) => setDescription(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Kategori
              <input value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            {isFreelance && (
              <>
                <label className="block text-sm font-semibold">
                  Berapa kg (opsional)
                  <input
                    inputMode="decimal"
                    value={freelanceKg}
                    onChange={(e) => setFreelanceKg(sanitizeDecimalInput(e.target.value))}
                    placeholder="Contoh: 12.5"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>
                <label className="block text-sm font-semibold">
                  Berapa item (opsional)
                  <input
                    inputMode="numeric"
                    value={freelanceItems}
                    onChange={(e) => setFreelanceItems(sanitizeIntegerInput(e.target.value))}
                    placeholder="Contoh: 5"
                    className={`${inputClass} mt-1.5`}
                  />
                </label>
              </>
            )}
            <label className="block text-sm font-semibold">
              Nominal (Rp)
              <input
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(sanitizeIntegerInput(e.target.value))}
                className={`${inputClass} mt-1.5`}
              />
            </label>
            <label className="block text-sm font-semibold">
              Metode
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                className={`${inputClass} mt-1.5`}
              >
                {ACTIVE_PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {paymentMethodLabel[m]}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className={primaryButton}>
              Simpan
            </button>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </Card>
      )}

      <PeriodPicker
        value={period}
        onChange={(v) => {
          setPeriod(v)
          setShowAll(false)
        }}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card variant="dark">
          <p className="text-xs font-semibold text-lime">Saldo akhir</p>
          <p className="mt-1 text-2xl font-bold">{formatRupiah(closing)}</p>
          <p className="mt-1 text-xs text-white/60">Sepanjang waktu</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-muted">Masuk · {periodText}</p>
          <p className="mt-1 text-2xl font-bold text-success">{formatRupiah(summary.in)}</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-muted">Keluar · {periodText}</p>
          <p className="mt-1 text-2xl font-bold text-danger">{formatRupiah(summary.out)}</p>
        </Card>
      </div>

      <Card>
        <SectionTitle>Rincian per metode · {periodText}</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          {ACTIVE_PAYMENT_METHODS.map((m) => (
            <div key={m} className="rounded-2xl bg-canvas p-3 text-sm">
              <p className="font-semibold">{paymentMethodLabel[m]}</p>
              <p className="text-success">Masuk {formatRupiah(summary.byMethod[m].in)}</p>
              <p className="text-danger">Keluar {formatRupiah(summary.byMethod[m].out)}</p>
            </div>
          ))}
        </div>
      </Card>

      <section aria-labelledby="tx-title">
        <h2 id="tx-title" className="mb-3 text-lg font-bold">
          Transaksi
        </h2>
        {entries.length === 0 ? (
          <Card>
            <p className="text-sm text-muted">Belum ada transaksi pada {periodText.toLowerCase()}.</p>
          </Card>
        ) : (
          <DataList
            id="cashbook"
            items={rows}
            rowKey={(e) => e.id}
            actions={actions}
            normalClassName="space-y-2"
            columns={[
            { key: 'desc', label: 'Keterangan', primary: true, sort: (e) => e.description, render: (e) => e.description },
            { key: 'at', label: 'Waktu', hideBelow: 'sm', sort: (e) => e.at, render: (e) => dateTime.format(new Date(e.at)) },
            { key: 'category', label: 'Kategori', hideBelow: 'md', sort: (e) => e.category, render: (e) => `${e.category}${e.manual ? ' (manual)' : ''}` },
            { key: 'method', label: 'Metode', hideBelow: 'md', render: (e) => paymentMethodLabel[e.method] },
            { key: 'amount', label: 'Jumlah', align: 'right', compact: true, sort: (e) => (e.direction === 'in' ? e.amount : -e.amount), render: (e) => <span className={e.direction === 'in' ? 'font-bold text-success' : 'font-bold text-danger'}>{e.direction === 'in' ? '+' : '−'}{formatRupiah(e.amount)}</span> },
            ]}
            renderNormal={(e) => (
<li className="flex items-center gap-3 rounded-2xl bg-surface p-3 shadow-card">
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold ${
                    e.direction === 'in' ? 'bg-lime-soft text-success' : 'bg-peach text-danger'
                  }`}
                  aria-hidden
                >
                  {e.direction === 'in' ? '+' : '−'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{e.description}</span>
                  <span className="block truncate text-xs text-muted">
                    {e.category}{e.manual ? ' (manual)' : ''} · {paymentMethodLabel[e.method]} · {dateTime.format(new Date(e.at))}
                  </span>
                </span>
                <span className={`text-sm font-bold ${e.direction === 'in' ? 'text-success' : 'text-danger'}`}>
                  {e.direction === 'in' ? '+' : '−'}
                  {formatRupiah(e.amount)}
                </span>
                {actions(e)}
</li>
            )}
          />
        )}
        {entries.length > INITIAL_ROWS && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="btn btn-outline btn-sm mt-3"
          >
            {showAll ? 'Tampilkan lebih sedikit' : `Lihat semua (${entries.length})`}
          </button>
        )}
      </section>
    </div>
  )
}
