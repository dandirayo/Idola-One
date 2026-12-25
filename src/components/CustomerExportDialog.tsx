import { Download, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { inputClass, primaryButton } from '@/components/ui'
import { recordCustomerExportAudit, useStore } from '@/data/store'
import { useAuth } from '@/lib/auth'
import {
  buildCustomersCsv,
  buildCustomersVcf,
  buildCustomersXlsx,
  buildGoogleContactsCsv,
  triggerFileDownload,
} from '@/lib/contacts'

type ExportFormat = 'csv' | 'google_csv' | 'xlsx' | 'vcf'

export function CustomerExportDialog({ onClose }: { onClose: () => void }) {
  const { session } = useAuth()
  const customers = useStore((s) => s.customers)
  const isOwner = session?.role === 'owner'

  const [format, setFormat] = useState<ExportFormat>('xlsx')
  const [onlyActive, setOnlyActive] = useState(true)
  const [category, setCategory] = useState('ALL')

  const categories = useMemo(() => {
    const set = new Set<string>()
    for (const c of customers) if (c.category?.trim()) set.add(c.category.trim())
    return Array.from(set).sort()
  }, [customers])

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (onlyActive && !c.active) return false
      if (category !== 'ALL' && (c.category?.trim() || '') !== category) return false
      return true
    })
  }, [customers, onlyActive, category])

  if (!isOwner) return null

  function handleExport() {
    if (filtered.length === 0) return
    const stamp = new Date().toISOString().slice(0, 10)
    if (format === 'csv') {
      triggerFileDownload(`pelanggan-idola-one-${stamp}.csv`, '\uFEFF' + buildCustomersCsv(filtered), 'text/csv;charset=utf-8')
    } else if (format === 'google_csv') {
      triggerFileDownload(`google-contacts-idola-one-${stamp}.csv`, '\uFEFF' + buildGoogleContactsCsv(filtered), 'text/csv;charset=utf-8')
    } else if (format === 'xlsx') {
      triggerFileDownload(
        `pelanggan-idola-one-${stamp}.xlsx`,
        buildCustomersXlsx(filtered),
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      )
    } else {
      triggerFileDownload(`pelanggan-idola-one-${stamp}.vcf`, buildCustomersVcf(filtered), 'text/vcard;charset=utf-8')
    }

    recordCustomerExportAudit({
      actor: session?.name ?? 'Owner',
      format,
      count: filtered.length,
      filterSummary: `${onlyActive ? 'Aktif saja' : 'Semua status'}${category !== 'ALL' ? ` · Kategori: ${category}` : ''}`,
    })
    onClose()
  }

  return createPortal(
    <div className="screen-only fixed inset-0 z-50 grid place-items-end sm:place-items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Export Kontak Pelanggan">
      <button type="button" aria-label="Tutup" className="absolute inset-0 bg-ink/50" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-[1.5rem] bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-card sm:rounded-[1.5rem] sm:pb-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Export Kontak Pelanggan</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="icon-btn icon-btn-sm">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <p className="text-xs text-muted">
          Khusus Owner. Export hanya menyertakan data kontak (nama, nomor HP, WA, email, alamat, catatan, kategori) dan <strong>tidak menyertakan histori pembayaran atau piutang</strong>. Aktivitas ini dicatat di Audit.
        </p>

        <label className="block text-sm font-semibold">
          Format file
          <select value={format} onChange={(e) => setFormat(e.target.value as ExportFormat)} className={`${inputClass} mt-1.5`}>
            <option value="xlsx">Excel (.xlsx) — nomor HP aman sebagai Text</option>
            <option value="csv">CSV Standar (.csv) — UTF-8 BOM</option>
            <option value="google_csv">Google Contacts CSV (.csv)</option>
            <option value="vcf">vCard (.vcf) — Android / iPhone</option>
          </select>
        </label>

        {categories.length > 0 && (
          <label className="block text-sm font-semibold">
            Filter kategori
            <select value={category} onChange={(e) => setCategory(e.target.value)} className={`${inputClass} mt-1.5`}>
              <option value="ALL">Semua kategori</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} />
          Hanya pelanggan aktif
        </label>

        <div className="rounded-xl bg-canvas p-3 text-sm">
          Siap diekspor: <strong>{filtered.length} kontak</strong>
        </div>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn btn-secondary">
            Batal
          </button>
          <button type="button" disabled={filtered.length === 0} onClick={handleExport} className={primaryButton}>
            <Download className="size-4" aria-hidden />
            Unduh ({filtered.length})
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
