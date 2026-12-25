import { ClipboardCheck, Download, Pencil, Plus, Search } from 'lucide-react'
import { useMemo, useRef, useState, type FormEvent } from 'react'
import { DeleteButton } from '@/components/ConfirmDialog'
import { DataList } from '@/components/DataList'
import { Card, Hint, inputClass, primaryButton, SectionTitle, StatusChip } from '@/components/ui'
import { addInventoryItem, deleteInventoryItem, inventoryUsage, updateInventoryItem } from '@/data/admin'
import {
  adjustStock,
  buyStock,
  consumeStock,
  setInventoryItemActive,
  submitStockOpname,
  useStore,
  type InventoryItem,
} from '@/data/store'
import { useAuth } from '@/lib/auth'
import { formatQty } from '@/lib/format'
import { sanitizeDecimalInput, sanitizeIntegerInput, sanitizeLettersOnlyInput } from '@/lib/input-sanitize'
import {
  convertToBaseUnit,
  inventoryCsv,
  movementReasonLabel,
  movementsCsv,
  roundStockQty,
  STOCK_CATEGORIES,
  stockHealth,
  stockHealthLabel,
  type StockHealthStatus,
} from '@/lib/inventory'
import { paymentMethodLabel, type PaymentMethod } from '@/lib/orders'

type Mode = 'buy' | 'use' | 'adjust'

const modeLabel: Record<Mode, string> = {
  buy: 'Beli Stok',
  use: 'Pakai Stok',
  adjust: 'Koreksi +/−',
}

const typeLabel = { IN: 'Masuk', OUT: 'Keluar', ADJ: 'Koreksi' } as const
const dateTime = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

const toNumber = (v: string) => Number(v.replace(/\./g, '').replace(',', '.'))

const healthTone = (h: StockHealthStatus) =>
  h === 'ok' ? 'lime' : h === 'inactive' ? 'cream' : 'peach'

function downloadCsv(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function InventoryPage() {
  const inventory = useStore((s) => s.inventory)
  const movements = useStore((s) => s.movements)

  const { session } = useAuth()
  const isOwner = session?.role === 'owner'
  const modes: Mode[] = isOwner ? ['buy', 'use', 'adjust'] : ['use']

  const [query, setQuery] = useState('')
  const [catFilter, setCatFilter] = useState('all')
  const [showInactive, setShowInactive] = useState(false)

  const [target, setTarget] = useState<{ item: InventoryItem; mode: Mode } | null>(null)
  const [qty, setQty] = useState('')
  const [usePurchaseUnit, setUsePurchaseUnit] = useState(false)
  const [useReason, setUseReason] = useState<'usage' | 'waste' | 'damaged'>('usage')
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<PaymentMethod>('cash')
  const [note, setNote] = useState('')
  const [error, setError] = useState<string | null>(null)
  const submittingRef = useRef(false)

  const [master, setMaster] = useState<InventoryItem | 'new' | null>(null)
  const [mName, setMName] = useState('')
  const [mUnit, setMUnit] = useState('')
  const [mMin, setMMin] = useState('')
  const [mCategory, setMCategory] = useState('')
  const [mPurchaseUnit, setMPurchaseUnit] = useState('')
  const [mFactor, setMFactor] = useState('')
  const [mError, setMError] = useState<string | null>(null)

  const [opnameOpen, setOpnameOpen] = useState(false)
  const [opnameSnapshot, setOpnameSnapshot] = useState<Record<string, number>>({})
  const [opnamePhysical, setOpnamePhysical] = useState<Record<string, string>>({})
  const [opnameReason, setOpnameReason] = useState('')
  const [opnameError, setOpnameError] = useState<string | null>(null)
  const [opnameDone, setOpnameDone] = useState<string | null>(null)

  function openMaster(item: InventoryItem | 'new') {
    setMaster(item)
    setMName(item === 'new' ? '' : item.name)
    setMUnit(item === 'new' ? '' : item.unit)
    setMMin(item === 'new' ? '' : String(item.min))
    setMCategory(item === 'new' ? '' : (item.category ?? ''))
    setMPurchaseUnit(item === 'new' ? '' : (item.purchaseUnit ?? ''))
    setMFactor(item === 'new' ? '' : item.conversionFactor ? String(item.conversionFactor) : '')
    setMError(null)
  }

  function submitMaster(e: FormEvent) {
    e.preventDefault()
    setMError(null)
    try {
      const min = toNumber(mMin || '0')
      const factor = mFactor.trim() ? toNumber(mFactor) : undefined
      const extras = {
        category: mCategory.trim() || undefined,
        purchaseUnit: mPurchaseUnit.trim() || undefined,
        conversionFactor: factor,
      }
      if (master === 'new') addInventoryItem(mName, mUnit, min, extras)
      else if (master) updateInventoryItem(master.id, mName, mUnit, min, extras)
      setMaster(null)
    } catch (err) {
      setMError(err instanceof Error ? err.message : 'Gagal menyimpan barang.')
    }
  }

  function open(item: InventoryItem, mode: Mode) {
    setTarget({ item, mode })
    setQty('')
    setUsePurchaseUnit(Boolean(mode === 'buy' && item.purchaseUnit && item.conversionFactor))
    setUseReason('usage')
    setAmount('')
    setNote('')
    setError(null)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!target || submittingRef.current) return
    submittingRef.current = true
    setError(null)
    const idemKey = `inv-${target.mode}-${target.item.id}-${Date.now()}`
    try {
      const { item, mode } = target
      if (mode === 'buy') {
        buyStock(item.id, toNumber(qty), toNumber(amount), method, note.trim(), {
          usePurchaseUnit: usePurchaseUnit && Boolean(item.purchaseUnit && item.conversionFactor),
          idempotencyKey: idemKey,
        })
      } else if (mode === 'use') {
        consumeStock(item.id, toNumber(qty), note.trim(), { reason: useReason, idempotencyKey: idemKey })
      } else {
        adjustStock(item.id, toNumber(qty), note.trim(), { idempotencyKey: idemKey })
      }
      setTarget(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan.')
    } finally {
      submittingRef.current = false
    }
  }

  function openOpname() {
    const activeItems = inventory.filter((i) => i.active !== false)
    const snap: Record<string, number> = {}
    const phys: Record<string, string> = {}
    for (const i of activeItems) {
      snap[i.id] = i.stock
      phys[i.id] = String(i.stock)
    }
    setOpnameSnapshot(snap)
    setOpnamePhysical(phys)
    setOpnameReason('')
    setOpnameError(null)
    setOpnameDone(null)
    setOpnameOpen(true)
  }

  function submitOpname(e: FormEvent) {
    e.preventDefault()
    if (submittingRef.current) return
    submittingRef.current = true
    setOpnameError(null)
    try {
      const entries = Object.keys(opnameSnapshot).map((id) => ({
        itemId: id,
        physicalQty: toNumber(opnamePhysical[id] ?? '0'),
        expectedSystemStock: opnameSnapshot[id],
        reason: opnameReason,
      }))
      const res = submitStockOpname(entries, { idempotencyKey: `opn-${Date.now()}` })
      setOpnameOpen(false)
      setOpnameDone(
        res.adjustedCount > 0
          ? `Stock opname tersimpan (${res.adjustedCount} barang disesuaikan, tercatat di Audit).`
          : 'Stock opname selesai: seluruh stok fisik sesuai dengan stok sistem.',
      )
    } catch (err) {
      setOpnameError(err instanceof Error ? err.message : 'Gagal menyimpan stock opname.')
    } finally {
      submittingRef.current = false
    }
  }

  const activeItems = useMemo(() => inventory.filter((i) => i.active !== false), [inventory])
  const outCount = activeItems.filter((i) => stockHealth(i) === 'out').length
  const lowOrCritCount = activeItems.filter((i) => {
    const h = stockHealth(i)
    return h === 'low' || h === 'critical'
  }).length
  const categories = useMemo(() => {
    const set = new Set<string>(STOCK_CATEGORIES)
    for (const i of inventory) if (i.category) set.add(i.category)
    return [...set]
  }, [inventory])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return inventory.filter((i) => {
      if (!showInactive && i.active === false) return false
      if (catFilter !== 'all' && (i.category ?? '') !== catFilter) return false
      if (q && !i.name.toLowerCase().includes(q) && !(i.category ?? '').toLowerCase().includes(q)) return false
      return true
    })
  }, [inventory, query, catFilter, showInactive])

  const itemName = (id: string) => inventory.find((i) => i.id === id)?.name ?? id

  const previewBaseQty = useMemo(() => {
    if (!target || target.mode !== 'buy' || !usePurchaseUnit || !target.item.conversionFactor) return null
    const parsed = toNumber(qty)
    if (!Number.isFinite(parsed) || parsed <= 0) return null
    return convertToBaseUnit(parsed, target.item.conversionFactor)
  }, [target, qty, usePurchaseUnit])

  const previewAfterUse = useMemo(() => {
    if (!target || target.mode !== 'use') return null
    const parsed = toNumber(qty)
    if (!Number.isFinite(parsed) || parsed <= 0) return null
    return roundStockQty(target.item.stock - parsed)
  }, [target, qty])

  const actions = (i: InventoryItem) => (
    <div className="flex flex-wrap gap-2">
      {i.active !== false &&
        modes.map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => open(i, m)}
            aria-label={`${modeLabel[m]} ${i.name}`}
            className="btn btn-secondary btn-sm"
          >
            {modeLabel[m]}
          </button>
        ))}
      {isOwner && (
        <>
          <button type="button" onClick={() => openMaster(i)} aria-label={`Ubah ${i.name}`} className="icon-btn icon-btn-sm">
            <Pencil className="size-4" aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setInventoryItemActive(i.id, i.active === false)}
            className="btn btn-secondary btn-sm"
          >
            {i.active === false ? 'Aktifkan' : 'Nonaktifkan'}
          </button>
          <DeleteButton
            label={`Hapus ${i.name}`}
            title={`Hapus barang ${i.name}?`}
            blockedBy={inventoryUsage(i.id).reasons}
            onConfirm={() => deleteInventoryItem(i.id)}
          />
        </>
      )}
    </div>
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">Stok</h1>
          <p className="mt-1 text-sm text-muted">
            {activeItems.length} barang aktif · {lowOrCritCount} menipis/kritis · {outCount} habis
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isOwner && (
            <>
              <button type="button" onClick={openOpname} className="btn btn-secondary btn-sm">
                <ClipboardCheck className="size-4" aria-hidden />
                Stock Opname
              </button>
              <button
                type="button"
                onClick={() => downloadCsv('stok-barang.csv', inventoryCsv(inventory))}
                className="btn btn-secondary btn-sm"
              >
                <Download className="size-4" aria-hidden />
                CSV
              </button>
              <button type="button" onClick={() => openMaster('new')} className="btn btn-accent">
                <Plus className="size-4" aria-hidden />
                Tambah Barang
              </button>
            </>
          )}
        </div>
      </div>

      <Hint>Pembelian stok otomatis mencatat pengeluaran & kas keluar; pemakaian/rusak hanya mengurangi stok. Pengurangan stok otomatis dari pesanan tidak diaktifkan tanpa persetujuan owner.</Hint>

      {opnameDone && (
        <p role="status" className="rounded-2xl bg-lime-soft p-3 text-sm font-semibold text-success">
          {opnameDone}
        </p>
      )}

      {opnameOpen && (
        <Card>
          <SectionTitle>Stock Opname (Hitung Fisik)</SectionTitle>
          <form onSubmit={submitOpname} noValidate className="space-y-3">
            <div className="space-y-2">
              {activeItems.map((item) => {
                const phys = toNumber(opnamePhysical[item.id] ?? '0')
                const diff = Number.isFinite(phys) ? roundStockQty(phys - item.stock) : 0
                return (
                  <div key={item.id} className="grid gap-2 rounded-xl bg-canvas p-3 sm:grid-cols-[1fr_7rem_7rem_7rem] sm:items-center">
                    <div>
                      <p className="text-sm font-semibold">{item.name}</p>
                      <p className="text-xs text-muted">Satuan: {item.unit}</p>
                    </div>
                    <p className="text-xs text-muted">
                      Sistem: <strong>{formatQty(item.stock)}</strong>
                    </p>
                    <label className="text-xs font-semibold">
                      Fisik
                      <input
                        inputMode="decimal"
                        value={opnamePhysical[item.id] ?? ''}
                        onChange={(e) => setOpnamePhysical((p) => ({ ...p, [item.id]: sanitizeDecimalInput(e.target.value) }))}
                        className={`${inputClass} mt-1`}
                      />
                    </label>
                    <p className={`text-right text-sm font-bold ${diff === 0 ? 'text-muted' : diff > 0 ? 'text-success' : 'text-danger'}`}>
                      {diff > 0 ? '+' : ''}
                      {formatQty(diff)} {item.unit}
                    </p>
                  </div>
                )
              })}
            </div>
            <label className="block text-sm font-semibold">
              Alasan selisih (wajib min. 5 karakter bila ada selisih)
              <input
                value={opnameReason}
                onChange={(e) => setOpnameReason(e.target.value)}
                placeholder="Contoh: Opname akhir minggu"
                className={`${inputClass} mt-1.5`}
              />
            </label>
            {opnameError && (
              <p role="alert" className="text-sm font-medium text-danger">
                {opnameError}
              </p>
            )}
            <div className="flex gap-2">
              <button type="submit" className={primaryButton}>
                Simpan Opname
              </button>
              <button type="button" onClick={() => setOpnameOpen(false)} className="btn btn-secondary">
                Batal
              </button>
            </div>
          </form>
        </Card>
      )}

      {master && (
        <Card>
          <SectionTitle>{master === 'new' ? 'Barang baru' : `Ubah ${master.name}`}</SectionTitle>
          <form onSubmit={submitMaster} noValidate className="grid gap-3 sm:grid-cols-3 sm:items-end">
            <label className="block text-sm font-semibold">
              Nama
              <input value={mName} onChange={(e) => setMName(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Kategori (opsional)
              <input
                list="stock-categories"
                value={mCategory}
                onChange={(e) => setMCategory(e.target.value)}
                placeholder="Bahan Cuci, Kemasan"
                className={`${inputClass} mt-1.5`}
              />
              <datalist id="stock-categories">
                {STOCK_CATEGORIES.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <label className="block text-sm font-semibold">
              Satuan dasar (pemakaian)
              <input value={mUnit} onChange={(e) => setMUnit(sanitizeLettersOnlyInput(e.target.value))} placeholder="ml, gram, pcs, roll" className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Batas minimum
              <input inputMode="decimal" value={mMin} onChange={(e) => setMMin(sanitizeDecimalInput(e.target.value))} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Satuan beli (opsional)
              <input value={mPurchaseUnit} onChange={(e) => setMPurchaseUnit(sanitizeLettersOnlyInput(e.target.value))} placeholder="jeriken, karung, pack" className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Isi per satuan beli (opsional)
              <input inputMode="decimal" value={mFactor} onChange={(e) => setMFactor(sanitizeDecimalInput(e.target.value))} placeholder="misal 5000" className={`${inputClass} mt-1.5`} />
            </label>
            <div className="flex gap-2 sm:col-span-3">
              <button type="submit" className={primaryButton}>
                Simpan
              </button>
              <button type="button" onClick={() => setMaster(null)} className="btn btn-secondary">
                Batal
              </button>
            </div>
          </form>
          {mPurchaseUnit.trim() && toNumber(mFactor) > 0 && mUnit.trim() && (
            <p className="mt-2 text-xs text-muted">
              Konversi aktif: 1 {mPurchaseUnit.trim()} = {formatQty(toNumber(mFactor))} {mUnit.trim()} (perubahan faktor tidak mengubah mutasi lama).
            </p>
          )}
          {master === 'new' && <p className="mt-2 text-xs text-muted">Stok awal 0. Isi lewat Beli Stok atau Koreksi.</p>}
          {mError && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {mError}
            </p>
          )}
        </Card>
      )}

      {target && (
        <Card>
          <SectionTitle>
            {modeLabel[target.mode]}: {target.item.name}
          </SectionTitle>
          <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
            <label className="block text-sm font-semibold">
              {target.mode === 'adjust'
                ? `Selisih (${target.item.unit}, boleh minus)`
                : target.mode === 'buy' && usePurchaseUnit && target.item.purchaseUnit
                  ? `Jumlah (${target.item.purchaseUnit})`
                  : `Jumlah (${target.item.unit})`}
              <input
                inputMode="decimal"
                value={qty}
                onChange={(e) => setQty(sanitizeDecimalInput(e.target.value, { allowNegative: target.mode === 'adjust' }))}
                className={`${inputClass} mt-1.5`}
              />
            </label>
            {target.mode === 'buy' && (
              <>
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
                  Metode bayar
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as PaymentMethod)}
                    className={`${inputClass} mt-1.5`}
                  >
                    {(Object.keys(paymentMethodLabel) as PaymentMethod[]).map((m) => (
                      <option key={m} value={m}>
                        {paymentMethodLabel[m]}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}
            {target.mode === 'use' && (
              <label className="block text-sm font-semibold">
                Jenis pemakaian
                <select
                  value={useReason}
                  onChange={(e) => setUseReason(e.target.value as 'usage' | 'waste' | 'damaged')}
                  className={`${inputClass} mt-1.5`}
                >
                  <option value="usage">Pemakaian operasional</option>
                  <option value="waste">Terbuang / tumpah</option>
                  <option value="damaged">Barang rusak</option>
                </select>
              </label>
            )}
            <label className="block text-sm font-semibold">
              Catatan
              <input value={note} onChange={(e) => setNote(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            {target.mode === 'buy' && target.item.purchaseUnit && target.item.conversionFactor && (
              <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2 lg:col-span-4">
                <input
                  type="checkbox"
                  checked={usePurchaseUnit}
                  onChange={(e) => setUsePurchaseUnit(e.target.checked)}
                />
                Input dalam satuan beli ({target.item.purchaseUnit} × {formatQty(target.item.conversionFactor)} {target.item.unit})
              </label>
            )}
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
              <button type="submit" className={primaryButton}>
                Simpan
              </button>
              <button type="button" onClick={() => setTarget(null)} className="btn btn-secondary">
                Batal
              </button>
            </div>
          </form>
          {previewBaseQty !== null && (
            <p className="mt-2 text-xs font-semibold text-success">
              Hasil konversi: +{formatQty(previewBaseQty)} {target.item.unit} (stok menjadi {formatQty(roundStockQty(target.item.stock + previewBaseQty))} {target.item.unit}).
            </p>
          )}
          {previewAfterUse !== null && (
            <p className={`mt-2 text-xs font-semibold ${previewAfterUse < 0 ? 'text-danger' : 'text-muted'}`}>
              Stok sebelum: {formatQty(target.item.stock)} {target.item.unit} → Estimasi sesudah: {formatQty(previewAfterUse)} {target.item.unit}.
            </p>
          )}
          {target.mode === 'buy' && (
            <p className="mt-2 text-xs text-muted">
              Beli stok sekaligus mencatat pengeluaran kategori Stok dan kas keluar.
            </p>
          )}
          {target.mode === 'use' && (
            <p className="mt-2 text-xs text-muted">Pakai / rusak stok tidak membuat pengeluaran kas.</p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Cari barang</span>
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari barang atau kategori"
            className="field field-search"
          />
        </label>
        <select
          aria-label="Filter kategori"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="field field-pill"
        >
          <option value="all">Semua kategori</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Tampilkan nonaktif
        </label>
      </div>

      {visible.length === 0 ? (
        <Card>
          <p className="font-semibold">Tidak ada barang yang sesuai filter.</p>
        </Card>
      ) : (
        <DataList
          id="inventory"
          items={visible}
          rowKey={(i) => i.id}
          actions={actions}
          columns={[
            { key: 'name', label: 'Barang', primary: true, sort: (i) => i.name, render: (i) => i.name },
            { key: 'category', label: 'Kategori', hideBelow: 'md', sort: (i) => i.category ?? '', render: (i) => i.category ?? '—' },
            { key: 'stock', label: 'Stok', align: 'right', compact: true, sort: (i) => i.stock, render: (i) => `${formatQty(i.stock)} ${i.unit}` },
            { key: 'min', label: 'Minimum', align: 'right', hideBelow: 'sm', sort: (i) => i.min, render: (i) => `${i.min} ${i.unit}` },
            {
              key: 'state',
              label: 'Kondisi',
              compact: true,
              sort: (i) => i.stock - i.min,
              render: (i) => {
                const h = stockHealth(i)
                return <StatusChip label={stockHealthLabel[h]} tone={healthTone(h)} />
              },
            },
          ]}
          renderNormal={(i) => {
            const h = stockHealth(i)
            return (
              <li className="flex flex-wrap items-center gap-3 rounded-card bg-surface p-4 shadow-card">
                <div className="min-w-0 flex-1 basis-40">
                  <p className="truncate font-semibold">{i.name}</p>
                  <p className="text-xs text-muted">
                    {i.category ? `${i.category} · ` : ''}Minimum {i.min} {i.unit}
                    {i.purchaseUnit && i.conversionFactor ? ` · 1 ${i.purchaseUnit} = ${formatQty(i.conversionFactor)} ${i.unit}` : ''}
                  </p>
                </div>
                <p className="w-28 text-right font-semibold tabular-nums">
                  {formatQty(i.stock)} {i.unit}
                </p>
                <StatusChip label={stockHealthLabel[h]} tone={healthTone(h)} />
                {actions(i)}
              </li>
            )
          }}
        />
      )}

      <section aria-labelledby="mv-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 id="mv-title" className="text-lg font-bold">
            Riwayat Mutasi
          </h2>
          {isOwner && movements.length > 0 && (
            <button
              type="button"
              onClick={() => downloadCsv('mutasi-stok.csv', movementsCsv(movements, inventory))}
              className="btn btn-secondary btn-sm"
            >
              <Download className="size-4" aria-hidden />
              CSV Mutasi
            </button>
          )}
        </div>
        {movements.length === 0 ? (
          <Card>
            <p className="text-sm text-muted">Belum ada mutasi pada sesi ini.</p>
          </Card>
        ) : (
          <ul className="space-y-2">
            {movements.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 rounded-2xl bg-surface p-3 text-sm shadow-card">
                <span className="min-w-0">
                  <span className="font-semibold">{itemName(m.itemId)}</span>
                  <span className="block truncate text-xs text-muted">
                    {m.reason ? movementReasonLabel[m.reason] : typeLabel[m.type]} · {dateTime.format(new Date(m.at))}
                    {m.inputQty && m.inputUnit ? ` · ${formatQty(m.inputQty)} ${m.inputUnit}` : ''}
                    {m.note ? ` · ${m.note}` : ''}
                  </span>
                </span>
                <span className="font-semibold tabular-nums">
                  {m.type === 'OUT' ? '−' : m.qty > 0 ? '+' : ''}
                  {formatQty(m.qty)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-muted">Pembelian stok juga tercatat sebagai kas keluar di Buku Kas.</p>
      </section>
    </div>
  )
}
