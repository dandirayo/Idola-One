import { AlertTriangle, Bluetooth, CheckCircle2, Printer, Scissors, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { LogoMark } from '@/components/LogoMark'
import { renderDefaultLogoRaster } from '@/lib/escpos'
import {
  assertLaundryPrintAccess,
  getPrinterReadyInfo,
  getPrintTransport,
  jobStatusLabel,
  loadPrinterConfig,
  savePrinterConfig,
  sharedPrintManager,
  transportLabel,
  type PrintJobStatus,
  type PrintResult,
  type PrintTransportMode,
  type ReceiptFormatMode,
} from '@/lib/printer'
import { useStore } from '@/data/store'
import { useAuth } from '@/lib/auth'
import { COLUMNS, type DocKind, type Line, type PaperWidth } from '@/lib/receipt'

export interface PrintDoc {
  title: string
  lines: Line[]
  kind?: DocKind | 'test'
  /** Opsional: menyusun payload byte ESC/POS persis LaundryApp dari sumber data yang sama. */
  buildEscPos?: (logoRaster?: Uint8Array) => Uint8Array
}

/** Tampilan dokumen monospace selebar kolom kertas, dipakai untuk pratinjau dan hasil cetak browser. */
function ReceiptView({
  lines,
  paperWidth,
  formatMode,
  className = '',
}: {
  lines: Line[]
  paperWidth: PaperWidth
  formatMode: ReceiptFormatMode
  className?: string
}) {
  const largeStyle =
    formatMode === 'laundryapp'
      ? { fontSize: '2em', lineHeight: 1.15 }
      : { fontSize: '1.5em', lineHeight: 1.25 }
  return (
    <div
      className={`receipt bg-white text-black ${className}`}
      style={{ width: `${COLUMNS[paperWidth]}ch` }}
      data-paper={paperWidth}
      data-format={formatMode}
    >
      {lines.map((l, i) =>
        l.logo ? (
          <div key={i} className="mb-1 flex justify-center">
            <LogoMark variant="dark" className={paperWidth === 80 ? 'size-14' : 'size-11'} />
          </div>
        ) : (
          <div
            key={i}
            className={`whitespace-pre ${l.bold ? 'font-bold' : ''} ${l.center ? 'text-center' : ''}`}
            style={l.large ? largeStyle : undefined}
          >
            {l.text || ' '}
          </div>
        ),
      )}
    </div>
  )
}

/**
 * Dialog pratinjau & cetak thermal/browser.
 * - Mendukung jalur ESC/POS (RawBT Android BT Classic, Web Bluetooth BLE, Native Bridge)
 *   serta fallback Dialog Cetak Browser / PDF.
 * - Menggunakan lock eksklusif `sharedPrintManager` agar double-click tidak mengirim struk ganda.
 * - Pada mode thermal ESC/POS dengan banyak dokumen (misal Nota + Label), pengguna mencetak satu
 *   per satu ("Sobek kertas sebelum mencetak berikutnya") persis perilaku LaundryApp.
 */
export function PrintDialog({
  title,
  build,
  paperWidth,
  onClose,
  jobContextId,
  requireLaundryContext = false,
}: {
  title: string
  /** Menyusun dokumen untuk lebar kertas yang dipilih. */
  build: (paperWidth: PaperWidth) => PrintDoc[]
  paperWidth: PaperWidth
  onClose: () => void
  /** Pengenal konteks dokumen (misal nomor nota) untuk deduplikasi cetak singkat. */
  jobContextId?: string
  /** Bila true, tolak cetak jika pengguna tidak sedang di unit usaha Laundry. */
  requireLaundryContext?: boolean
}) {
  const { businessId } = useAuth()
  const business = useStore((s) => s.businesses.find((b) => b.id === businessId))
  const [config, setConfig] = useState(() => loadPrinterConfig())
  const [width, setWidth] = useState<PaperWidth>(paperWidth)
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [jobStatus, setJobStatus] = useState<PrintJobStatus>('idle')
  const [result, setResult] = useState<PrintResult | null>(null)
  const [busy, setBusy] = useState(false)

  const docs = build(width)
  const safeIndex = selectedIndex < docs.length ? selectedIndex : 0
  const activeDoc = docs[safeIndex]
  const isThermalMode = config.transport !== 'browser' && Boolean(activeDoc?.buildEscPos)
  const printerReady = getPrinterReadyInfo(config)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, busy])

  function changeTransport(mode: PrintTransportMode) {
    const updated = savePrinterConfig({ transport: mode })
    setConfig(updated)
    setResult(null)
    setJobStatus('idle')
  }

  async function handlePrint() {
    if (busy || !activeDoc) return
    setResult(null)
    setBusy(true)
    try {
      if (requireLaundryContext) {
        assertLaundryPrintAccess(business?.kind)
      }
      const adapter = getPrintTransport(config.transport)
      if (!isThermalMode || config.transport === 'browser' || !activeDoc.buildEscPos) {
        const res = await sharedPrintManager.execute(getPrintTransport('browser'), new Uint8Array(0), {
          jobKey: `${jobContextId ?? title}:browser:${width}:${docs.length}`,
          onStatus: setJobStatus,
          onBrowserPrint: () => window.print(),
        })
        setResult(res)
        return
      }

      setJobStatus('preparing')
      const needsLogo = config.includeLogo && activeDoc.kind !== 'label' && activeDoc.kind !== 'test'
      const logoRaster = needsLogo ? await renderDefaultLogoRaster(width) : undefined
      const payload = activeDoc.buildEscPos(logoRaster)
      const res = await sharedPrintManager.execute(adapter, payload, {
        jobKey: `${jobContextId ?? title}:${activeDoc.title}:${config.transport}:${width}`,
        onStatus: setJobStatus,
      })
      setResult(res)
    } catch (err) {
      setJobStatus('failed')
      setResult({
        status: 'failed',
        message: err instanceof Error ? err.message : 'Gagal menyiapkan cetakan.',
      })
    } finally {
      setBusy(false)
    }
  }

  const docsForPreview = isThermalMode && docs.length > 1 && activeDoc ? [activeDoc] : docs

  return createPortal(
    <>
      <div
        className="screen-only fixed inset-0 z-50 grid place-items-end sm:place-items-center sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button
          type="button"
          aria-label="Tutup pratinjau"
          className="absolute inset-0 bg-ink/50"
          onClick={() => !busy && onClose()}
        />
        <div className="relative flex max-h-[92vh] w-full max-w-md flex-col rounded-t-[1.5rem] bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-card sm:rounded-[1.5rem] sm:pb-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="min-w-0 flex items-center gap-2">
              <h2 className="truncate text-lg font-bold">{title}</h2>
              <span
                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  printerReady.ready ? 'bg-lime-soft text-success' : 'bg-peach text-danger'
                }`}
              >
                {printerReady.label}
              </span>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              aria-label="Tutup"
              className="icon-btn icon-btn-sm"
            >
              <X className="size-4" aria-hidden />
            </button>
          </div>

          {docs.length > 1 && isThermalMode && (
            <div className="mb-3 space-y-1.5">
              <div className="seg w-full" role="tablist" aria-label="Pilih jenis cetakan">
                {docs.map((d, idx) => (
                  <button
                    key={d.title}
                    type="button"
                    role="tab"
                    aria-selected={safeIndex === idx}
                    aria-pressed={safeIndex === idx}
                    onClick={() => {
                      setSelectedIndex(idx)
                      setResult(null)
                      setJobStatus('idle')
                    }}
                    className="seg-item flex-1"
                  >
                    {d.title}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted">
                Pilih satu jenis cetakan. Sobek kertas sebelum mencetak berikutnya.
              </p>
            </div>
          )}

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="seg" role="group" aria-label="Lebar kertas">
              {([80, 58] as PaperWidth[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  aria-pressed={width === w}
                  onClick={() => setWidth(w)}
                  className="seg-item"
                >
                  {w} mm
                </button>
              ))}
            </div>
            <select
              aria-label="Jalur cetak"
              value={config.transport}
              onChange={(e) => changeTransport(e.target.value as PrintTransportMode)}
              className="field h-9 max-w-[13rem] py-1 text-xs"
            >
              {(Object.keys(transportLabel) as PrintTransportMode[]).map((m) => (
                <option key={m} value={m}>
                  {m === 'rawbt'
                    ? 'RawBT (BT Classic)'
                    : m === 'web-bluetooth'
                      ? 'Web Bluetooth (BLE)'
                      : m === 'native-bridge'
                        ? 'Native Bridge'
                        : 'Browser / PDF'}
                </option>
              ))}
            </select>
          </div>

          <p className="mb-3 text-xs text-muted">
            {config.transport === 'rawbt'
              ? 'Jalur RawBT mengirim byte ESC/POS persis LaundryApp ke printer Bluetooth Classic.'
              : config.transport === 'web-bluetooth'
                ? `Jalur Web Bluetooth BLE${config.printerName ? ` (${config.printerName})` : ''}. Hanya untuk printer BLE GATT.`
                : config.transport === 'native-bridge'
                  ? `Jalur Native Android Bridge${config.printerName ? ` (${config.printerName})` : ''}.`
                  : 'Di dialog cetak browser pilih printer, atau pilih "Simpan sebagai PDF".'}
          </p>

          <div className="min-h-0 flex-1 space-y-3 overflow-auto rounded-xl border border-line bg-canvas p-3">
            {docsForPreview.map((d, i) => (
              <div key={`${d.title}-${i}`}>
                {i > 0 && (
                  <p className="mb-3 flex items-center gap-2 text-xs font-semibold text-muted">
                    <Scissors className="size-3.5" aria-hidden /> Potong di sini · {d.title}
                  </p>
                )}
                <ReceiptView
                  lines={d.lines}
                  paperWidth={width}
                  formatMode={config.receiptFormat}
                  className="receipt-screen mx-auto text-[12px] leading-snug"
                />
              </div>
            ))}
          </div>

          {(busy || result) && (
            <div
              role={result?.status === 'failed' || result?.status === 'uncertain' ? 'alert' : 'status'}
              aria-live="polite"
              className={`mt-3 flex items-start gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                result?.status === 'failed'
                  ? 'bg-peach text-danger'
                  : result?.status === 'uncertain'
                    ? 'bg-peach text-warning'
                    : 'bg-lime-soft text-ink'
              }`}
            >
              {result?.status === 'failed' || result?.status === 'uncertain' ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0" aria-hidden />
              )}
              <div>
                <p className="font-bold">{jobStatusLabel[jobStatus]}</p>
                {result?.message && <p className="mt-0.5 font-normal">{result.message}</p>}
              </div>
            </div>
          )}

          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePrint()}
              className="btn btn-primary flex-1"
            >
              {isThermalMode ? <Bluetooth className="size-4" aria-hidden /> : <Printer className="size-4" aria-hidden />}
              {busy
                ? 'Mengirim...'
                : isThermalMode && activeDoc
                  ? `Cetak ${activeDoc.title}`
                  : 'Cetak'}
            </button>
            {isThermalMode && (
              <button
                type="button"
                disabled={busy}
                onClick={() => window.print()}
                className="btn btn-secondary"
                title="Cadangan dialog cetak browser / PDF"
              >
                PDF
              </button>
            )}
            <button type="button" disabled={busy} onClick={onClose} className="btn btn-secondary">
              Tutup
            </button>
          </div>
        </div>
      </div>

      <div className="print-only">
        {docs.map((d, i) => (
          <div key={i} className="receipt-page">
            <ReceiptView
              lines={d.lines}
              paperWidth={width}
              formatMode={config.receiptFormat}
              className="receipt-print text-[12px] leading-snug"
            />
          </div>
        ))}
      </div>
    </>,
    document.body,
  )
}
