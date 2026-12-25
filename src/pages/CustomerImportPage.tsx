import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  Smartphone,
  Table2,
  Trash2,
  Upload,
} from 'lucide-react'
import { useMemo, useState, type ChangeEvent } from 'react'
import { Link } from 'react-router'
import { Card, Hint, inputClass, primaryButton, SectionTitle, StatusChip } from '@/components/ui'
import {
  executeContactImportBatch,
  useStore,
  type ContactImportBatch,
  type ContactImportMethod,
} from '@/data/store'
import { useAuth } from '@/lib/auth'
import {
  applyColumnMapping,
  autoMapColumns,
  buildTemplateCsv,
  buildTemplateXlsx,
  buildValidationReportCsv,
  evaluateImportDrafts,
  isContactPickerSupported,
  MAX_CSV_BYTES,
  parseBulkCopyPaste,
  parseCsvText,
  parseVcfText,
  parseXlsxBuffer,
  pickContactsFromDevice,
  summarizeEvaluatedRows,
  triggerFileDownload,
  type ContactClassification,
  type ContactFieldKey,
  type EvaluatedContactRow,
  type ImportRowAction,
  type RawContactDraft,
  type XlsxSheet,
} from '@/lib/contacts'

const FIELD_OPTIONS: { value: ContactFieldKey; label: string }[] = [
  { value: 'ignore', label: '— Abaikan kolom —' },
  { value: 'name', label: 'Nama Pelanggan (Wajib)' },
  { value: 'firstName', label: 'Nama Depan' },
  { value: 'middleName', label: 'Nama Tengah' },
  { value: 'lastName', label: 'Nama Belakang' },
  { value: 'phone', label: 'Nomor HP (Wajib)' },
  { value: 'phone2', label: 'Nomor HP Alternatif' },
  { value: 'whatsapp', label: 'Nomor WhatsApp' },
  { value: 'email', label: 'Email' },
  { value: 'address', label: 'Alamat' },
  { value: 'organization', label: 'Instansi / Perusahaan' },
  { value: 'note', label: 'Catatan' },
  { value: 'category', label: 'Kategori / Label' },
]

const CLASS_LABEL: Record<ContactClassification, string> = {
  NEW: 'Baru',
  EXACT_MATCH: 'Sudah terdaftar',
  PHONE_MATCH: 'Nomor sama',
  POSSIBLE_DUPLICATE: 'Potensi duplikat',
  CONFLICT: 'Konflik',
  INVALID: 'Tidak valid',
  INCOMPLETE: 'Belum lengkap',
}

const PAGE_SIZE = 25

function makeManualRow(idx: number): RawContactDraft {
  return {
    lineNumber: idx,
    name: '',
    phone: '',
    altPhones: [],
    whatsapp: '',
    email: '',
    address: '',
    organization: '',
    note: '',
    category: '',
  }
}

export function CustomerImportPage() {
  const { session, businessId } = useAuth()
  const customers = useStore((s) => s.customers)
  const isOwner = session?.role === 'owner'
  const pickerSupported = useMemo(() => isContactPickerSupported(), [])

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6 | 7>(1)
  const [method, setMethod] = useState<ContactImportMethod>('excel')
  const [sourceLabel, setSourceLabel] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [parseWarnings, setParseWarnings] = useState<string[]>([])

  // Tabular state (CSV / Google CSV / Excel)
  const [sheets, setSheets] = useState<XlsxSheet[]>([])
  const [sheetIdx, setSheetIdx] = useState(0)
  const [headers, setHeaders] = useState<string[]>([])
  const [rawRows, setRawRows] = useState<string[][]>([])
  const [mapping, setMapping] = useState<Record<number, ContactFieldKey>>({})

  // Copy & Paste + Manual Bulk state
  const [pasteText, setPasteText] = useState('')
  const [manualRows, setManualRows] = useState<RawContactDraft[]>([makeManualRow(1), makeManualRow(2), makeManualRow(3)])

  // Step 4–7 state
  const [evaluated, setEvaluated] = useState<EvaluatedContactRow[]>([])
  const [filterClass, setFilterClass] = useState<'ALL' | 'VALID' | ContactClassification>('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [confirmed, setConfirmed] = useState(false)
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [progressPct, setProgressPct] = useState(0)
  const [resultBatch, setResultBatch] = useState<ContactImportBatch | null>(null)
  const [replayed, setReplayed] = useState(false)

  const summary = useMemo(() => summarizeEvaluatedRows(evaluated), [evaluated])

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return evaluated.filter((r) => {
      if (filterClass === 'VALID' && r.action === 'skip') return false
      if (filterClass !== 'ALL' && filterClass !== 'VALID' && r.classification !== filterClass) return false
      if (q && !`${r.draft.name} ${r.phone.original} ${r.phone.canonical ?? ''} ${r.draft.address}`.toLowerCase().includes(q)) {
        return false
      }
      return true
    })
  }, [evaluated, filterClass, search])

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE))
  const pageRows = filteredRows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  function startMethod(m: ContactImportMethod) {
    setMethod(m)
    setError(null)
    setParseWarnings([])
    setConfirmed(false)
    setResultBatch(null)
    setIdempotencyKey(`imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
    setStep(2)
  }

  function goToPreview(drafts: RawContactDraft[], label: string) {
    if (drafts.length === 0) {
      setError('Tidak ditemukan kontak untuk diproses.')
      return
    }
    const { rows } = evaluateImportDrafts(drafts, customers)
    setEvaluated(rows)
    setSourceLabel(label)
    setFilterClass('ALL')
    setSearch('')
    setPage(1)
    setConfirmed(false)
    setError(null)
    setStep(4)
  }

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setError(null)
    setParseWarnings([])

    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    if (!['csv', 'xlsx', 'vcf'].includes(ext)) {
      setError('Format file tidak didukung. Gunakan CSV, XLSX, atau VCF.')
      return
    }
    if (file.size > MAX_CSV_BYTES) {
      setError('Ukuran file melebihi batas maksimal 5 MB.')
      return
    }

    try {
      if (ext === 'vcf') {
        const text = await file.text()
        const parsed = parseVcfText(text)
        setParseWarnings(parsed.warnings)
        if (parsed.drafts.length === 0) {
          setError(parsed.warnings[0] || 'File VCF tidak berisi kontak yang valid.')
          return
        }
        goToPreview(parsed.drafts, file.name)
        return
      }

      if (ext === 'xlsx') {
        const buf = await file.arrayBuffer()
        const parsed = await parseXlsxBuffer(buf)
        setParseWarnings(parsed.warnings)
        if (parsed.sheets.length === 0) {
          setError(parsed.warnings[0] || 'Tidak ditemukan sheet pada file XLSX.')
          return
        }
        setSheets(parsed.sheets)
        setSheetIdx(0)
        const first = parsed.sheets[0]
        setHeaders(first.headers)
        setRawRows(first.rows)
        setMapping(autoMapColumns(first.headers))
        setSourceLabel(file.name)
        setStep(3)
        return
      }

      // CSV / Google CSV
      const text = await file.text()
      const parsed = parseCsvText(text)
      setParseWarnings(parsed.warnings)
      if (parsed.headers.length === 0) {
        setError(parsed.warnings[0] || 'File CSV kosong atau tidak terbaca.')
        return
      }
      setSheets([])
      setHeaders(parsed.headers)
      setRawRows(parsed.rows)
      setMapping(autoMapColumns(parsed.headers))
      setSourceLabel(file.name)
      setStep(3)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca file import.')
    }
  }

  async function handleDevicePicker() {
    setError(null)
    try {
      const picked = await pickContactsFromDevice()
      if (picked.length === 0) {
        setError('Tidak ada kontak yang dipilih.')
        return
      }
      goToPreview(picked, 'Kontak HP')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka kontak HP.')
    }
  }

  function handleSelectSheet(idx: number) {
    setSheetIdx(idx)
    const s = sheets[idx]
    if (!s) return
    setHeaders(s.headers)
    setRawRows(s.rows)
    setMapping(autoMapColumns(s.headers))
  }

  function handleMappingContinue() {
    const mappedFields = new Set(Object.values(mapping))
    const hasName = mappedFields.has('name') || mappedFields.has('firstName')
    const hasPhone = mappedFields.has('phone') || mappedFields.has('whatsapp')
    if (!hasName || !hasPhone) {
      setError('Pastikan minimal kolom Nama Pelanggan dan Nomor HP sudah dipetakan.')
      return
    }
    const drafts = applyColumnMapping(rawRows, mapping, 2)
    goToPreview(drafts, sourceLabel || 'File Import')
  }

  function updateRowDraft(rowId: string, patch: Partial<RawContactDraft>) {
    const nextDrafts = evaluated.map((r) => (r.rowId === rowId ? { ...r.draft, ...patch } : r.draft))
    const { rows } = evaluateImportDrafts(nextDrafts, customers)
    setEvaluated(rows)
  }

  function updateRowAction(rowId: string, action: ImportRowAction) {
    setEvaluated((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, action } : r)))
  }

  function bulkSetValid(select: boolean) {
    setEvaluated((prev) =>
      prev.map((r) => {
        if (r.classification === 'NEW') return { ...r, action: select ? 'import' : 'skip' }
        return r
      }),
    )
  }

  function handleRunImport() {
    if (!confirmed) return
    setStep(6)
    setProgressPct(30)

    const decisions = evaluated.map((r) => ({
      action: r.action,
      name: r.draft.name,
      phone: r.phone.display || r.phone.original,
      normalizedPhone: r.phone.canonical ?? undefined,
      whatsapp: r.phone.whatsapp ?? (r.draft.whatsapp || undefined),
      email: r.draft.email || undefined,
      address: r.draft.address || undefined,
      note: r.draft.note || undefined,
      category: r.draft.category || undefined,
      altPhones: r.altPhones.map((p) => p.canonical || p.original).filter(Boolean),
      matchedCustomerId: r.matchedCustomerId,
      classification: r.classification,
    }))

    const { batch, replayed: wasReplayed } = executeContactImportBatch({
      idempotencyKey,
      businessId: businessId ?? 'b1',
      actor: session?.name ?? 'Owner',
      method,
      sourceLabel: sourceLabel || method,
      rows: decisions,
    })
    setProgressPct(100)
    setResultBatch(batch)
    setReplayed(wasReplayed)
    setStep(7)
  }

  if (!isOwner) {
    return (
      <div className="space-y-4">
        <Link to="/customers" className="btn btn-secondary btn-sm w-fit">
          <ArrowLeft className="size-4" aria-hidden /> Kembali ke Pelanggan
        </Link>
        <Card>
          <p className="font-semibold">Akses terbatas.</p>
          <p className="mt-1 text-sm text-muted">Import kontak massal hanya dapat dilakukan oleh Owner. Kasir tetap dapat menambah pelanggan satu per satu.</p>
        </Card>
      </div>
    )
  }

  const willCreate = evaluated.filter((r) => r.action === 'import' || r.action === 'create_separate').length
  const willUpdate = evaluated.filter((r) => r.action === 'fill_missing' || r.action === 'update_selected').length
  const willSkip = evaluated.filter((r) => r.action === 'skip').length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Link to="/customers" className="icon-btn icon-btn-sm" aria-label="Kembali ke Pelanggan">
            <ArrowLeft className="size-4" aria-hidden />
          </Link>
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">Import Kontak Pelanggan</h1>
            <p className="text-xs text-muted">Langkah {step} dari 7 · Proses import tidak mengubah transaksi pelanggan.</p>
          </div>
        </div>
        <Link to="/customers/duplicates" className="btn btn-secondary btn-sm">
          Riwayat Import
        </Link>
      </div>

      {error && (
        <Card className="border-danger/40">
          <p role="alert" className="text-sm font-semibold text-danger">
            {error}
          </p>
        </Card>
      )}

      {parseWarnings.length > 0 && (
        <Hint>{parseWarnings.join(' ')}</Hint>
      )}

      {/* STEP 1 — PILIH METODE */}
      {step === 1 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button type="button" onClick={() => startMethod('google_csv')} className="card p-4 text-left transition hover:border-ink">
            <FileText className="mb-2 size-5" aria-hidden />
            <p className="font-bold">Google Contacts CSV</p>
            <p className="mt-1 text-xs text-muted">Impor langsung file CSV ekspor dari Google Contacts dengan deteksi kolom otomatis.</p>
          </button>

          <button type="button" onClick={() => startMethod('vcf')} className="card p-4 text-left transition hover:border-ink">
            <Smartphone className="mb-2 size-5" aria-hidden />
            <p className="font-bold">File Kontak HP (VCF / vCard)</p>
            <p className="mt-1 text-xs text-muted">Mendukung vCard 2.1, 3.0, &amp; 4.0 dari Android, Samsung, iPhone, dan Google Contacts.</p>
          </button>

          <button type="button" onClick={() => startMethod('excel')} className="card p-4 text-left transition hover:border-ink">
            <FileSpreadsheet className="mb-2 size-5" aria-hidden />
            <p className="font-bold">Excel (.xlsx) / CSV</p>
            <p className="mt-1 text-xs text-muted">Unggah spreadsheet pelanggan atau unduh template Excel/CSV yang sudah disiapkan.</p>
          </button>

          <button type="button" onClick={() => startMethod('copy_paste')} className="card p-4 text-left transition hover:border-ink">
            <ClipboardList className="mb-2 size-5" aria-hidden />
            <p className="font-bold">Copy &amp; Paste Massal</p>
            <p className="mt-1 text-xs text-muted">Tempel daftar nama &amp; nomor langsung dari WhatsApp, catatan, atau tabel Excel.</p>
          </button>

          <button type="button" onClick={() => startMethod('manual_bulk')} className="card p-4 text-left transition hover:border-ink">
            <Table2 className="mb-2 size-5" aria-hidden />
            <p className="font-bold">Input Massal (Tabel)</p>
            <p className="mt-1 text-xs text-muted">Ketik banyak pelanggan sekaligus dalam tabel ringkas sebelum disimpan.</p>
          </button>

          <div className="card p-4 text-left">
            <Smartphone className="mb-2 size-5" aria-hidden />
            <p className="font-bold">Pilih dari Kontak HP</p>
            {pickerSupported ? (
              <>
                <p className="mt-1 text-xs text-muted">Pilih kontak tertentu langsung dari buku telepon perangkat (izin eksplisit).</p>
                <button
                  type="button"
                  onClick={() => {
                    setMethod('contact_picker')
                    setIdempotencyKey(`imp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
                    void handleDevicePicker()
                  }}
                  className="btn btn-primary btn-sm mt-3"
                >
                  Pilih dari Kontak HP
                </button>
              </>
            ) : (
              <p className="mt-1 text-xs text-muted">
                Browser ini belum mendukung Contact Picker API. Gunakan <strong>VCF / vCard</strong>, <strong>Google CSV</strong>, atau <strong>Excel</strong>.
              </p>
            )}
          </div>
        </div>
      )}

      {/* STEP 2 — UPLOAD / INPUT */}
      {step === 2 && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionTitle>
              {method === 'google_csv' && 'Unggah File Google Contacts CSV'}
              {method === 'vcf' && 'Unggah File VCF / vCard'}
              {method === 'excel' && 'Unggah File Excel (.xlsx) atau CSV'}
              {method === 'copy_paste' && 'Copy & Paste Daftar Kontak'}
              {method === 'manual_bulk' && 'Input Massal Berbentuk Tabel'}
            </SectionTitle>
            <button type="button" onClick={() => setStep(1)} className="btn btn-secondary btn-sm">
              Ganti Metode
            </button>
          </div>

          {(method === 'excel' || method === 'google_csv') && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  triggerFileDownload(
                    'customer_import_template.xlsx',
                    buildTemplateXlsx(),
                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                  )
                }
                className="btn btn-secondary btn-sm"
              >
                <Download className="size-4" aria-hidden /> Download Template Excel (.xlsx)
              </button>
              <button
                type="button"
                onClick={() => triggerFileDownload('customer_import_template.csv', '\uFEFF' + buildTemplateCsv(), 'text/csv;charset=utf-8')}
                className="btn btn-secondary btn-sm"
              >
                <Download className="size-4" aria-hidden /> Download Template CSV
              </button>
            </div>
          )}

          {(method === 'google_csv' || method === 'vcf' || method === 'excel') && (
            <div className="space-y-3">
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-line bg-canvas p-8 text-center">
                <Upload className="mb-2 size-7 text-muted" aria-hidden />
                <span className="font-semibold">Pilih file dari perangkat (HP / Tablet / Desktop)</span>
                <span className="mt-1 text-xs text-muted">
                  Format: {method === 'vcf' ? '.vcf' : method === 'google_csv' ? '.csv' : '.xlsx, .csv'} · Maksimal 5 MB · Diproses lokal di perangkat (tidak dikirim ke pihak ketiga).
                </span>
                <input
                  type="file"
                  accept={method === 'vcf' ? '.vcf,text/vcard' : method === 'google_csv' ? '.csv,text/csv' : '.xlsx,.csv'}
                  onChange={(e) => void handleFileChange(e)}
                  className="sr-only"
                />
              </label>
            </div>
          )}

          {method === 'copy_paste' && (
            <div className="space-y-3">
              <p className="text-xs text-muted">
                Satu kontak per baris. Mendukung pemisah koma (<code>,</code>), titik koma (<code>;</code>), atau Tab dari Excel. Contoh: <code>Budi Santoso,081234567890</code>
              </p>
              <textarea
                rows={8}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={'Budi Santoso,081234567890\nSiti Aminah,081222222222\nAndi Saputra,081333333333'}
                className="field field-area font-mono text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  const { drafts } = parseBulkCopyPaste(pasteText)
                  goToPreview(drafts, 'Copy & Paste')
                }}
                className={primaryButton}
              >
                Periksa &amp; Pratinjau
              </button>
            </div>
          )}

          {method === 'manual_bulk' && (
            <div className="space-y-3">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs text-muted">
                      <th className="py-2 pr-2">Nama Pelanggan</th>
                      <th className="py-2 pr-2">Nomor HP</th>
                      <th className="py-2 pr-2">Alamat</th>
                      <th className="py-2 pr-2">Catatan</th>
                      <th className="py-2">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {manualRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-2 pr-2">
                          <input
                            value={row.name}
                            onChange={(e) =>
                              setManualRows((prev) => prev.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r)))
                            }
                            placeholder="Nama"
                            className={inputClass}
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            type="tel"
                            inputMode="tel"
                            value={row.phone}
                            onChange={(e) =>
                              setManualRows((prev) => prev.map((r, i) => (i === idx ? { ...r, phone: e.target.value } : r)))
                            }
                            placeholder="0812..."
                            className={inputClass}
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            value={row.address}
                            onChange={(e) =>
                              setManualRows((prev) => prev.map((r, i) => (i === idx ? { ...r, address: e.target.value } : r)))
                            }
                            placeholder="Opsional"
                            className={inputClass}
                          />
                        </td>
                        <td className="py-2 pr-2">
                          <input
                            value={row.note}
                            onChange={(e) =>
                              setManualRows((prev) => prev.map((r, i) => (i === idx ? { ...r, note: e.target.value } : r)))
                            }
                            placeholder="Opsional"
                            className={inputClass}
                          />
                        </td>
                        <td className="py-2">
                          <button
                            type="button"
                            disabled={manualRows.length === 1}
                            onClick={() => setManualRows((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Hapus baris"
                            className="icon-btn icon-btn-sm"
                          >
                            <Trash2 className="size-4 text-muted" aria-hidden />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setManualRows((prev) => [...prev, makeManualRow(prev.length + 1)])}
                  className="btn btn-secondary btn-sm"
                >
                  <Plus className="size-4" aria-hidden /> Tambah Baris
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nonEmpty = manualRows
                      .map((r, i) => ({ ...r, lineNumber: i + 1 }))
                      .filter((r) => r.name.trim() || r.phone.trim())
                    goToPreview(nonEmpty, 'Input Massal')
                  }}
                  className={primaryButton}
                >
                  Periksa &amp; Pratinjau
                </button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* STEP 3 — COLUMN MAPPING */}
      {step === 3 && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionTitle>Pemetaan Kolom ({sourceLabel})</SectionTitle>
            <button type="button" onClick={() => setStep(2)} className="btn btn-secondary btn-sm">
              Kembali
            </button>
          </div>

          {sheets.length > 1 && (
            <label className="block max-w-xs text-sm font-semibold">
              Pilih Sheet Excel
              <select value={sheetIdx} onChange={(e) => handleSelectSheet(Number(e.target.value))} className={`${inputClass} mt-1.5`}>
                {sheets.map((s, i) => (
                  <option key={s.name} value={i}>
                    {s.name} ({s.rows.length} baris)
                  </option>
                ))}
              </select>
            </label>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted">
                  <th className="py-2 pr-3">Kolom di File</th>
                  <th className="py-2 pr-3">Contoh Data</th>
                  <th className="py-2">Petakan ke Field Idola One</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {headers.map((h, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-3 font-semibold">{h || `Kolom ${i + 1}`}</td>
                    <td className="py-2 pr-3 font-mono text-xs text-muted">{rawRows[0]?.[i] || '-'}</td>
                    <td className="py-2">
                      <select
                        value={mapping[i] ?? 'ignore'}
                        onChange={(e) => setMapping((prev) => ({ ...prev, [i]: e.target.value as ContactFieldKey }))}
                        className={inputClass}
                      >
                        {FIELD_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={handleMappingContinue} className={primaryButton}>
              Lanjut ke Validasi &amp; Pratinjau ({rawRows.length} baris)
            </button>
          </div>
        </Card>
      )}

      {/* STEP 4 — VALIDATION & PREVIEW */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Card className="p-3"><p className="text-xs text-muted">Total kontak</p><p className="text-xl font-bold">{summary.total}</p></Card>
            <Card className="p-3"><p className="text-xs text-muted">Kontak baru</p><p className="text-xl font-bold text-success">{summary.newCount}</p></Card>
            <Card className="p-3"><p className="text-xs text-muted">Sudah terdaftar</p><p className="text-xl font-bold">{summary.exactMatchCount}</p></Card>
            <Card className="p-3"><p className="text-xs text-muted">Nomor sama</p><p className="text-xl font-bold">{summary.phoneMatchCount}</p></Card>
            <Card className="p-3"><p className="text-xs text-muted">Konflik / Duplikat</p><p className="text-xl font-bold">{summary.conflictCount + summary.possibleDuplicateCount}</p></Card>
            <Card className="p-3"><p className="text-xs text-muted">Tidak valid</p><p className="text-xl font-bold text-danger">{summary.invalidCount + summary.incompleteCount}</p></Card>
          </div>

          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['ALL', 'NEW', 'EXACT_MATCH', 'PHONE_MATCH', 'POSSIBLE_DUPLICATE', 'CONFLICT', 'INVALID', 'INCOMPLETE'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => { setFilterClass(f); setPage(1) }}
                    className={`btn btn-sm ${filterClass === f ? 'btn-primary' : 'btn-secondary'}`}
                  >
                    {f === 'ALL' ? 'Semua' : CLASS_LABEL[f]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={() => bulkSetValid(true)} className="btn btn-secondary btn-sm">Pilih semua baru</button>
                <button type="button" onClick={() => bulkSetValid(false)} className="btn btn-secondary btn-sm">Lewati semua</button>
                <button
                  type="button"
                  onClick={() => triggerFileDownload('laporan-validasi-kontak.csv', '\uFEFF' + buildValidationReportCsv(evaluated), 'text/csv;charset=utf-8')}
                  className="btn btn-secondary btn-sm"
                >
                  <Download className="size-4" aria-hidden /> Laporan Validasi
                </button>
              </div>
            </div>

            <input
              type="search"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1) }}
              placeholder="Cari nama atau nomor di pratinjau..."
              className={`${inputClass} sm:max-w-xs`}
            />

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-line text-left text-xs text-muted">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 pr-2">Nama Pelanggan</th>
                    <th className="py-2 pr-2">Nomor HP</th>
                    <th className="py-2 pr-2">Status</th>
                    <th className="py-2 pr-2">Keterangan</th>
                    <th className="py-2">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {pageRows.map((r) => (
                    <tr key={r.rowId}>
                      <td className="py-2 pr-2 font-mono text-xs text-muted">{r.lineNumber}</td>
                      <td className="py-2 pr-2">
                        <input
                          value={r.draft.name}
                          onChange={(e) => updateRowDraft(r.rowId, { name: e.target.value })}
                          className={`${inputClass} min-w-[9rem]`}
                        />
                      </td>
                      <td className="py-2 pr-2">
                        <input
                          value={r.draft.phone}
                          onChange={(e) => updateRowDraft(r.rowId, { phone: e.target.value })}
                          className={`${inputClass} min-w-[8.5rem] font-mono text-xs`}
                        />
                        {r.phone.canonical && <span className="mt-0.5 block font-mono text-[11px] text-muted">{r.phone.canonical}</span>}
                      </td>
                      <td className="py-2 pr-2">
                        <StatusChip
                          tone={r.classification === 'NEW' ? 'lime' : r.classification === 'INVALID' || r.classification === 'INCOMPLETE' ? 'peach' : 'cream'}
                          label={CLASS_LABEL[r.classification]}
                        />
                      </td>
                      <td className="py-2 pr-2 text-xs text-muted">
                        {r.reasons.join(' ') || 'Siap diimpor.'}
                      </td>
                      <td className="py-2">
                        <select
                          value={r.action}
                          onChange={(e) => updateRowAction(r.rowId, e.target.value as ImportRowAction)}
                          disabled={r.classification === 'INVALID' || r.classification === 'INCOMPLETE'}
                          className={`${inputClass} min-w-[9rem]`}
                        >
                          <option value="skip">Lewati (Skip)</option>
                          {r.classification === 'NEW' && <option value="import">Impor Baru</option>}
                          {(r.classification === 'EXACT_MATCH' || r.classification === 'PHONE_MATCH' || r.classification === 'POSSIBLE_DUPLICATE') && (
                            <>
                              <option value="fill_missing">Lengkapi Field Kosong</option>
                              <option value="update_selected">Perbarui Field Opsional</option>
                              <option value="create_separate">Buat Pelanggan Terpisah</option>
                            </>
                          )}
                          {r.classification === 'CONFLICT' && r.phone.canonical && (
                            <option value="create_separate">Tetap Impor</option>
                          )}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">Halaman {page} dari {totalPages} ({filteredRows.length} baris)</span>
                <div className="flex gap-2">
                  <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn btn-secondary btn-sm">Sebelumnya</button>
                  <button type="button" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="btn btn-secondary btn-sm">Berikutnya</button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-between gap-2 pt-2">
              <button type="button" onClick={() => setStep(headers.length > 0 ? 3 : 2)} className="btn btn-secondary">
                Kembali
              </button>
              <button
                type="button"
                disabled={willCreate + willUpdate === 0}
                onClick={() => setStep(5)}
                className={primaryButton}
              >
                Lanjut ke Konfirmasi ({willCreate + willUpdate} diproses)
              </button>
            </div>
          </Card>
        </div>
      )}

      {/* STEP 5 — CONFIRMATION */}
      {step === 5 && (
        <Card className="max-w-xl space-y-4">
          <SectionTitle>Konfirmasi Import Kontak</SectionTitle>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Sumber data</dt><dd className="font-semibold">{sourceLabel}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Kontak baru ditambahkan</dt><dd className="font-bold text-success">{willCreate}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Kontak diperbarui (non-destruktif)</dt><dd className="font-bold">{willUpdate}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Kontak dilewati</dt><dd className="font-semibold">{willSkip}</dd></div>
          </dl>
          <Hint>
            Proses import <strong>tidak mengubah transaksi pelanggan</strong>, tidak menghapus pelanggan existing, dan dilindungi kunci idempotensi agar klik ganda tidak membuat duplikat.
          </Hint>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            Saya telah memeriksa data yang akan diimpor.
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setStep(4)} className="btn btn-secondary">
              Kembali ke Pratinjau
            </button>
            <button type="button" disabled={!confirmed} onClick={handleRunImport} className={primaryButton}>
              Jalankan Import Sekarang
            </button>
          </div>
        </Card>
      )}

      {/* STEP 6 — PROCESSING */}
      {step === 6 && (
        <Card className="max-w-xl space-y-3">
          <SectionTitle>Memproses Import Kontak...</SectionTitle>
          <div className="h-3 overflow-hidden rounded-full bg-canvas">
            <div className="h-full bg-ink transition-all" style={{ width: `${progressPct}%` }} />
          </div>
          <p className="text-xs text-muted">Menyimpan kontak secara aman ({progressPct}%)...</p>
        </Card>
      )}

      {/* STEP 7 — RESULT */}
      {step === 7 && resultBatch && (
        <Card className="max-w-xl space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-6 text-success" aria-hidden />
            <SectionTitle>
              {resultBatch.status === 'COMPLETED'
                ? 'Import Berhasil'
                : resultBatch.status === 'PARTIAL'
                  ? 'Import Sebagian Selesai'
                  : 'Import Gagal / Tidak Ada Data Valid'}
            </SectionTitle>
          </div>
          {replayed && (
            <Hint>Batch ini sudah pernah diproses sebelumnya (idempotency aktif, 0 duplikasi dibuat).</Hint>
          )}
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Batch ID</dt><dd className="font-mono text-xs">{resultBatch.id}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Kontak baru ditambahkan</dt><dd className="font-bold text-success">{resultBatch.createdCount}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Kontak diperbarui</dt><dd className="font-bold">{resultBatch.updatedCount}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Kontak dilewati</dt><dd className="font-semibold">{resultBatch.skippedCount}</dd></div>
            <div className="flex justify-between"><dt className="text-muted">Durasi</dt><dd className="font-mono text-xs">{resultBatch.durationMs} ms</dd></div>
          </dl>
          <div className="flex flex-wrap gap-2">
            <Link to="/customers" className={primaryButton}>
              Lihat Pelanggan
            </Link>
            <Link to="/customers/duplicates" className="btn btn-secondary">
              Lihat Riwayat Import
            </Link>
            <button
              type="button"
              onClick={() => triggerFileDownload(`hasil-import-${resultBatch.id}.csv`, '\uFEFF' + buildValidationReportCsv(evaluated), 'text/csv;charset=utf-8')}
              className="btn btn-secondary"
            >
              <Download className="size-4" aria-hidden /> Unduh Laporan
            </button>
          </div>
        </Card>
      )}
    </div>
  )
}
