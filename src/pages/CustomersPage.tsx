import { matches } from '@/lib/search'
import { CustomerExportDialog } from '@/components/CustomerExportDialog'
import { GoogleContactsCard } from '@/components/GoogleContactsCard'
import { pushNewCustomer } from '@/lib/google-contacts'
import { Download, Pencil, Plus, Search, Upload, Users } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { DataList } from '@/components/DataList'
import { DeleteButton } from '@/components/ConfirmDialog'
import { customerUsage, deleteCustomer } from '@/data/admin'
import { Card, Hint, inputClass, primaryButton, StatusChip } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { findExistingDuplicateGroups } from '@/lib/contacts'
import { sanitizeLettersOnlyInput, sanitizePhoneInput } from '@/lib/input-sanitize'
import { customerPoints } from '@/lib/points'
import { addCustomer, setCustomerActive, updateCustomer, useStore, type Customer } from '@/data/store'

export function CustomersPage() {
  const { session } = useAuth()
  const isOwner = session?.role === 'owner'
  const customers = useStore((s) => s.customers)
  const orders = useStore((s) => s.orders)

  const [query, setQuery] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [editing, setEditing] = useState<Customer | 'new' | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [error, setError] = useState<string | null>(null)

  const duplicateCount = useMemo(() => (isOwner ? findExistingDuplicateGroups(customers).length : 0), [customers, isOwner])

  const orderCount = useMemo(() => {
    const map = new Map<string, number>()
    for (const o of orders) map.set(o.customerId, (map.get(o.customerId) ?? 0) + 1)
    return map
  }, [orders])

  const visible = useMemo(() => {
    return customers.filter((c) => (showInactive || c.active) && matches(query, [c.name], [c.phone]))
  }, [customers, query, showInactive])

  function open(target: Customer | 'new') {
    setError(null)
    setEditing(target)
    setName(target === 'new' ? '' : target.name)
    setPhone(target === 'new' ? '' : target.phone)
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    try {
      if (editing === 'new') pushNewCustomer(addCustomer(name, phone))
      else if (editing) updateCustomer(editing.id, name, phone)
      setEditing(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pelanggan.')
    }
  }

  const actions = (c: Customer) => (
    <>
      <button type="button" onClick={() => open(c)} aria-label={`Ubah ${c.name}`} className="icon-btn icon-btn-sm">
        <Pencil className="size-4" aria-hidden />
      </button>
      <button type="button" onClick={() => setCustomerActive(c.id, !c.active)} className="btn btn-secondary btn-sm">
        {c.active ? 'Nonaktifkan' : 'Aktifkan'}
      </button>
      <DeleteButton
        label={`Hapus ${c.name}`}
        title={`Hapus pelanggan ${c.name}?`}
        blockedBy={customerUsage(c.id).reasons}
        onConfirm={() => deleteCustomer(c.id)}
      />
    </>
  )

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold sm:text-3xl">Pelanggan</h1>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => open('new')}
            className="btn btn-accent"
          >
            <Plus className="size-4" aria-hidden />
            Tambah Pelanggan
          </button>
          {isOwner && (
            <>
              <Link to="/customers/import" className="btn btn-secondary">
                <Upload className="size-4" aria-hidden />
                Import Kontak
              </Link>
              <button type="button" onClick={() => setExportOpen(true)} className="btn btn-secondary">
                <Download className="size-4" aria-hidden />
                Export Kontak
              </button>
              <Link to="/customers/duplicates" className="btn btn-secondary">
                <Users className="size-4" aria-hidden />
                Kelola Duplikat{duplicateCount > 0 ? ` (${duplicateCount})` : ''}
              </Link>
            </>
          )}
        </div>
      </div>

      {exportOpen && <CustomerExportDialog onClose={() => setExportOpen(false)} />}

      <Hint>Data pelanggan tersimpan di browser ini sampai backend tersedia.</Hint>

      <GoogleContactsCard />

      {editing && (
        <Card>
          <form onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end">
            <label className="block text-sm font-semibold">
              Nama
              <input value={name} onChange={(e) => setName(sanitizeLettersOnlyInput(e.target.value))} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Nomor WhatsApp
              <input
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))}
                className={`${inputClass} mt-1.5`}
              />
            </label>
            <button type="submit" className={primaryButton}>
              {editing === 'new' ? 'Simpan' : 'Perbarui'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="btn btn-secondary"
            >
              Batal
            </button>
          </form>
          {error && (
            <p role="alert" className="mt-3 text-sm font-medium text-danger">
              {error}
            </p>
          )}
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-4">
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Cari nama atau nomor</span>
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama atau nomor"
            className="field field-search"
          />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Tampilkan yang nonaktif
        </label>
      </div>

      {visible.length === 0 ? (
        <Card>
          <p className="font-semibold">Tidak ada pelanggan yang cocok.</p>
        </Card>
      ) : (
        <DataList
          id="customers"
          items={visible}
          rowKey={(c) => c.id}
          actions={actions}
          columns={[
            {
              key: 'name',
              label: 'Nama',
              primary: true,
              sort: (c) => c.name,
              render: (c) => (
                <Link to={`/customers/${c.id}`} className="hover:underline">
                  {c.name}
                </Link>
              ),
            },
            { key: 'phone', label: 'WhatsApp', compact: true, render: (c) => c.phone },
            { key: 'orders', label: 'Pesanan', align: 'right', compact: true, sort: (c) => orderCount.get(c.id) ?? 0, render: (c) => `${orderCount.get(c.id) ?? 0} pesanan` },
            { key: 'points', label: 'Poin', align: 'right', hideBelow: 'sm', sort: (c) => customerPoints(orders, c.id).balance, render: (c) => customerPoints(orders, c.id).balance },
            { key: 'status', label: 'Status', hideBelow: 'sm', sort: (c) => (c.active ? 1 : 0), render: (c) => <StatusChip label={c.active ? 'Aktif' : 'Nonaktif'} tone={c.active ? 'lime' : 'peach'} /> },
          ]}
          renderNormal={(c) => (
            <li className="flex flex-wrap items-center gap-3 rounded-card bg-surface p-4 shadow-card">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-lilac font-bold">{c.name.charAt(0)}</span>
              <div className="min-w-0 flex-1 basis-40">
                <Link to={`/customers/${c.id}`} className="block truncate font-semibold hover:underline">
                  {c.name}
                </Link>
                <p className="truncate text-xs text-muted">
                  {c.phone} · {orderCount.get(c.id) ?? 0} pesanan · {customerPoints(orders, c.id).balance} poin
                </p>
              </div>
              {!c.active && <StatusChip label="Nonaktif" tone="peach" />}
              {actions(c)}
            </li>
          )}
        />
      )}
    </div>
  )
}
