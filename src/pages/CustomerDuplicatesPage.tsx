import { ArrowLeft, History, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Card, Hint, SectionTitle, StatusChip } from '@/components/ui'
import { setCustomerActive, useStore, type ContactImportMethod } from '@/data/store'
import { useAuth } from '@/lib/auth'
import { findExistingDuplicateGroups } from '@/lib/contacts'

const dtFmt = new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' })

const methodLabel: Record<ContactImportMethod, string> = {
  google_csv: 'Google CSV',
  vcf: 'VCF / vCard',
  excel: 'Excel / CSV',
  copy_paste: 'Copy & Paste',
  contact_picker: 'Kontak HP',
  manual_bulk: 'Input Massal',
}

export function CustomerDuplicatesPage() {
  const { session } = useAuth()
  const customers = useStore((s) => s.customers)
  const orders = useStore((s) => s.orders)
  const batches = useStore((s) => s.contactImportBatches ?? [])
  const isOwner = session?.role === 'owner'

  const [tab, setTab] = useState<'duplicates' | 'history'>('duplicates')

  const groups = useMemo(() => findExistingDuplicateGroups(customers), [customers])
  const orderCount = useMemo(() => {
    const map = new Map<string, number>()
    for (const o of orders) map.set(o.customerId, (map.get(o.customerId) ?? 0) + 1)
    return map
  }, [orders])

  if (!isOwner) {
    return (
      <div className="space-y-4">
        <Link to="/customers" className="btn btn-secondary btn-sm w-fit">
          <ArrowLeft className="size-4" aria-hidden /> Kembali ke Pelanggan
        </Link>
        <Card>
          <p className="font-semibold">Akses terbatas.</p>
          <p className="mt-1 text-sm text-muted">Hanya Owner yang dapat meninjau duplikat dan riwayat import kontak.</p>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link to="/customers" className="icon-btn icon-btn-sm" aria-label="Kembali ke Pelanggan">
            <ArrowLeft className="size-4" aria-hidden />
          </Link>
          <h1 className="text-2xl font-bold sm:text-3xl">Duplikat &amp; Riwayat Import</h1>
        </div>
        <Link to="/customers/import" className="btn btn-accent">
          Import Kontak Baru
        </Link>
      </div>

      <div className="seg w-full sm:w-fit">
        <button type="button" aria-pressed={tab === 'duplicates'} onClick={() => setTab('duplicates')} className="seg-item">
          <Users className="size-4" aria-hidden />
          Potensi Duplikat ({groups.length})
        </button>
        <button type="button" aria-pressed={tab === 'history'} onClick={() => setTab('history')} className="seg-item">
          <History className="size-4" aria-hidden />
          Riwayat Import ({batches.length})
        </button>
      </div>

      {tab === 'duplicates' ? (
        <div className="space-y-4">
          <Hint>
            Sistem <strong>tidak pernah menggabungkan atau menghapus pelanggan secara otomatis</strong>. Nomor yang sama bisa jadi milik anggota keluarga atau nomor kantor. Anda dapat meninjau histori transaksi tiap pelanggan atau menonaktifkan secara lunak.
          </Hint>
          {groups.length === 0 ? (
            <Card>
              <p className="font-semibold">Tidak ditemukan potensi duplikat.</p>
              <p className="mt-1 text-sm text-muted">Seluruh {customers.length} pelanggan saat ini memiliki nomor, email, dan nama yang unik.</p>
            </Card>
          ) : (
            groups.map((g) => (
              <Card key={g.key}>
                <SectionTitle>{g.label}</SectionTitle>
                <ul className="divide-y divide-line text-sm">
                  {g.customers.map((c) => {
                    const tx = orderCount.get(c.id) ?? 0
                    return (
                      <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <Link to={`/customers/${c.id}`} className="font-semibold underline-offset-2 hover:underline">
                            {c.name}
                          </Link>
                          <p className="text-xs text-muted">
                            {c.phone} · {tx} transaksi{c.email ? ` · ${c.email}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusChip tone={c.active ? 'lime' : 'peach'}>{c.active ? 'Aktif' : 'Nonaktif'}</StatusChip>
                          <button type="button" onClick={() => setCustomerActive(c.id, !c.active)} className="btn btn-secondary btn-sm">
                            {c.active ? 'Nonaktifkan' : 'Aktifkan'}
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </Card>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-3">
          <Hint>
            Setiap proses import kontak dicatat beserta jumlah kontak baru, diperbarui, dilewati, dan durasi proses tanpa menyimpan data pribadi pelanggan di log.
          </Hint>
          {batches.length === 0 ? (
            <Card>
              <p className="font-semibold">Belum ada riwayat import kontak.</p>
              <p className="mt-1 text-sm text-muted">Gunakan tombol Import Kontak untuk memulai impor massal.</p>
            </Card>
          ) : (
            <div className="space-y-3">
              {batches.map((b) => (
                <Card key={b.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {methodLabel[b.method]} · <span className="font-mono text-xs text-muted">{b.id}</span>
                      </p>
                      <p className="text-xs text-muted">
                        {dtFmt.format(new Date(b.createdAt))} · Oleh {b.actor} · Sumber: {b.sourceLabel || '-'} · {b.durationMs} ms
                      </p>
                    </div>
                    <StatusChip tone={b.status === 'COMPLETED' ? 'lime' : b.status === 'PARTIAL' ? 'cream' : 'peach'}>
                      {b.status}
                    </StatusChip>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs sm:grid-cols-6">
                    <div className="rounded-xl bg-canvas p-2">
                      <p className="text-muted">Total</p>
                      <p className="font-bold">{b.totalRows}</p>
                    </div>
                    <div className="rounded-xl bg-canvas p-2">
                      <p className="text-muted">Baru</p>
                      <p className="font-bold text-success">{b.createdCount}</p>
                    </div>
                    <div className="rounded-xl bg-canvas p-2">
                      <p className="text-muted">Diperbarui</p>
                      <p className="font-bold">{b.updatedCount}</p>
                    </div>
                    <div className="rounded-xl bg-canvas p-2">
                      <p className="text-muted">Dilewati</p>
                      <p className="font-bold">{b.skippedCount}</p>
                    </div>
                    <div className="rounded-xl bg-canvas p-2">
                      <p className="text-muted">Konflik</p>
                      <p className="font-bold">{b.conflictCount}</p>
                    </div>
                    <div className="rounded-xl bg-canvas p-2">
                      <p className="text-muted">Invalid</p>
                      <p className="font-bold text-danger">{b.invalidCount}</p>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
