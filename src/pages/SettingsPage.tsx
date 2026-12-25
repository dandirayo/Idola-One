import { Bluetooth, Printer, RefreshCw, Unplug } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { PrintDialog } from '@/components/PrintDialog'
import { resetSavedData } from '@/data/persist'
import { Card, Hint, inputClass, primaryButton, SectionTitle } from '@/components/ui'
import { resetToZeroState, updateShop, useStore } from '@/data/store'
import {
  buildLaundryAppPreviewLines,
  buildLaundryAppTestLines,
  encodeDocumentEscPos,
  encodeTestPageEscPos,
} from '@/lib/escpos'
import {
  getPrintTransport,
  loadPrinterConfig,
  receiptFormatLabel,
  savePrinterConfig,
  transportLabel,
  type PrinterConfig,
  type PrintTransportMode,
  type ReceiptFormatMode,
} from '@/lib/printer'
import { buildDocument, buildTestPage, COLUMNS, docKindLabel, type DocKind, type PaperWidth } from '@/lib/receipt'
import { sanitizePhoneInput } from '@/lib/input-sanitize'

const AUTO_PRINT_KEY = 'idola-one:auto-print'

function readAutoPrint(): boolean {
  try {
    return localStorage.getItem(AUTO_PRINT_KEY) !== '0'
  } catch {
    return true
  }
}

export function SettingsPage() {
  const shop = useStore((s) => s.shop)
  const latestOrder = useStore((s) => s.orders[0])

  const [name, setName] = useState(shop.name)
  const [phone, setPhone] = useState(shop.phone)
  const [address, setAddress] = useState(shop.address)
  const [footer, setFooter] = useState(shop.footer)
  const [paperWidth, setPaperWidth] = useState<PaperWidth>(shop.paperWidth)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const [testOpen, setTestOpen] = useState(false)
  const [previewLatestOpen, setPreviewLatestOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  const [zeroOpen, setZeroOpen] = useState(false)

  const [printerCfg, setPrinterCfg] = useState<PrinterConfig>(() => loadPrinterConfig())
  const [autoPrint, setAutoPrintState] = useState(readAutoPrint)
  const [btBusy, setBtBusy] = useState(false)
  const [btStatus, setBtStatus] = useState<string>('Siap. Pilih jalur cetak dan gunakan Cetak Uji untuk memeriksa hasil.')
  const [btError, setBtError] = useState<string | null>(null)

  function updatePrinter(patch: Partial<PrinterConfig>) {
    const next = savePrinterConfig(patch)
    setPrinterCfg(next)
    setBtError(null)
  }

  function setAutoPrint(v: boolean) {
    setAutoPrintState(v)
    try {
      localStorage.setItem(AUTO_PRINT_KEY, v ? '1' : '0')
    } catch {
      // mode privat
    }
  }

  async function handleConnectPrinter() {
    if (btBusy) return
    setBtBusy(true)
    setBtError(null)
    try {
      const adapter = getPrintTransport(printerCfg.transport)
      if (!adapter.connect) {
        setBtStatus('Jalur ini tidak memerlukan pemilihan perangkat dari browser. Gunakan Cetak Uji.')
        return
      }
      setBtStatus('Menghubungkan ke printer...')
      const picked = await adapter.connect()
      setPrinterCfg(loadPrinterConfig())
      setBtStatus(`Terhubung ke ${picked.name}. Gunakan Cetak Uji untuk memastikan hasil cetak.`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Koneksi gagal. Periksa Bluetooth dan coba lagi.'
      setBtError(msg)
      setBtStatus('Belum terhubung.')
    } finally {
      setBtBusy(false)
    }
  }

  async function handleTestConnection() {
    if (btBusy) return
    setBtBusy(true)
    setBtError(null)
    try {
      const adapter = getPrintTransport(printerCfg.transport)
      if (!adapter.testConnection) {
        setBtStatus('Jalur aktif siap digunakan. Tekan Cetak Uji untuk mengirim tes cetak.')
        return
      }
      setBtStatus('Memeriksa koneksi printer...')
      await adapter.testConnection()
      setBtStatus('Koneksi tersedia. Gunakan Cetak Uji untuk memastikan printer merespons.')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Printer tidak terhubung.'
      setBtError(msg)
    } finally {
      setBtBusy(false)
    }
  }

  async function handleDisconnectPrinter() {
    if (btBusy) return
    setBtBusy(true)
    setBtError(null)
    try {
      const adapter = getPrintTransport(printerCfg.transport)
      await adapter.disconnect?.()
      updatePrinter({ printerName: null, printerId: null })
      setBtStatus('Koneksi printer diputus.')
    } catch (err) {
      setBtError(err instanceof Error ? err.message : 'Gagal memutus koneksi.')
    } finally {
      setBtBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(false)
    try {
      updateShop({ name, phone, address, footer, paperWidth })
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.')
    }
  }

  const supportsDirectConnect =
    printerCfg.transport === 'web-bluetooth' || printerCfg.transport === 'native-bridge'

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold sm:text-3xl">Pengaturan Toko</h1>

      <Hint>Perubahan identitas toko dan printer tersimpan di browser perangkat ini (tidak menghapus data transaksi).</Hint>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <Card>
          <SectionTitle>Identitas toko dan nota</SectionTitle>
          <form onSubmit={submit} noValidate className="space-y-4">
            <label className="block text-sm font-semibold">
              Nama toko
              <input value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Telepon
              <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Alamat
              <input value={address} onChange={(e) => setAddress(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>
            <label className="block text-sm font-semibold">
              Pesan di bawah nota
              <input value={footer} onChange={(e) => setFooter(e.target.value)} className={`${inputClass} mt-1.5`} />
            </label>

            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Lebar kertas printer</legend>
              <div className="seg w-full">
                {([58, 80] as PaperWidth[]).map((w) => (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={paperWidth === w}
                    onClick={() => setPaperWidth(w)}
                    className="seg-item flex-1"
                  >
                    {w} mm<span className="hidden sm:inline"> · {COLUMNS[w]} kolom</span>
                  </button>
                ))}
              </div>
            </fieldset>

            {error && (
              <p role="alert" className="text-sm font-medium text-danger">
                {error}
              </p>
            )}
            {saved && (
              <p role="status" className="text-sm font-medium text-success">
                Pengaturan disimpan.
              </p>
            )}
            <button type="submit" className={primaryButton}>
              Simpan
            </button>
          </form>
        </Card>

        <Card>
          <SectionTitle>Printer Thermal & Nota</SectionTitle>
          <div className="space-y-4 text-sm">
            <label className="block font-semibold">
              Jalur cetak perangkat ini
              <select
                value={printerCfg.transport}
                onChange={(e) => updatePrinter({ transport: e.target.value as PrintTransportMode })}
                className={`${inputClass} mt-1.5`}
              >
                {(Object.keys(transportLabel) as PrintTransportMode[]).map((m) => (
                  <option key={m} value={m}>
                    {transportLabel[m]}
                  </option>
                ))}
              </select>
            </label>

            <p className="rounded-xl bg-canvas p-3 text-xs text-muted">
              {printerCfg.transport === 'rawbt' &&
                'Direkomendasikan untuk printer Bluetooth Classic (SPP/RFCOMM) yang dipakai LaundryApp. Pasang aplikasi RawBT di HP Android toko, pilih printer di RawBT sekali saja, lalu cetak 1-klik dari Idola One.'}
              {printerCfg.transport === 'web-bluetooth' &&
                'Web Bluetooth Chrome hanya mendukung printer BLE GATT. Bila printer lama memakai Bluetooth Classic (SPP), alihkan ke jalur RawBT.'}
              {printerCfg.transport === 'native-bridge' &&
                'Khusus bila Idola One dibuka melalui wrapper Android resmi yang menyediakan IdolaPrinterBridge.'}
              {printerCfg.transport === 'browser' &&
                'Menggunakan dialog cetak bawaan browser atau Simpan sebagai PDF (cocok untuk laptop/desktop Owner).'}
            </p>

            <label className="block font-semibold">
              Format nota
              <select
                value={printerCfg.receiptFormat}
                onChange={(e) => updatePrinter({ receiptFormat: e.target.value as ReceiptFormatMode })}
                className={`${inputClass} mt-1.5`}
              >
                {(Object.keys(receiptFormatLabel) as ReceiptFormatMode[]).map((f) => (
                  <option key={f} value={f}>
                    {receiptFormatLabel[f]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={printerCfg.includeLogo}
                onChange={(e) => updatePrinter({ includeLogo: e.target.checked })}
              />
              Sertakan logo pada nota thermal
            </label>

            <label className="flex items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={autoPrint}
                onChange={(e) => setAutoPrint(e.target.checked)}
              />
              Cetak otomatis setelah simpan pesanan baru
            </label>

            <div className="rounded-xl border border-line bg-canvas p-3 text-xs">
              <p className="font-semibold">
                Printer dipilih: {printerCfg.printerName ?? (printerCfg.transport === 'rawbt' ? 'Dikelola aplikasi RawBT' : 'Belum dipilih')}
              </p>
              <p className="mt-1 text-muted" role="status">
                {btStatus}
              </p>
              {btError && (
                <p role="alert" className="mt-1 font-medium text-danger">
                  {btError}
                </p>
              )}
            </div>

            {supportsDirectConnect && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={btBusy}
                  onClick={() => void handleConnectPrinter()}
                  className="btn btn-primary btn-sm flex-1"
                >
                  <Bluetooth className="size-4" aria-hidden />
                  {btBusy ? 'Menghubungkan...' : 'Pilih Printer'}
                </button>
                <button
                  type="button"
                  disabled={btBusy}
                  onClick={() => void handleTestConnection()}
                  className="btn btn-secondary btn-sm"
                >
                  <RefreshCw className="size-4" aria-hidden />
                  Test Koneksi
                </button>
                {printerCfg.printerName && (
                  <button
                    type="button"
                    disabled={btBusy}
                    onClick={() => void handleDisconnectPrinter()}
                    className="btn btn-secondary btn-sm"
                    aria-label="Putuskan printer"
                  >
                    <Unplug className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setTestOpen(true)}
                className="btn btn-accent w-full"
              >
                <Printer className="size-4" aria-hidden />
                Cetak Uji
              </button>
              <button
                type="button"
                disabled={!latestOrder}
                onClick={() => setPreviewLatestOpen(true)}
                className="btn btn-secondary w-full"
              >
                {latestOrder ? `Preview Struk Terakhir (${latestOrder.number})` : 'Belum ada struk'}
              </button>
            </div>
            <p className="text-xs text-muted">
              Cetak uji memakai pengaturan yang sudah disimpan. Pengaturan printer tersimpan per perangkat.
            </p>
          </div>
        </Card>
      </div>

      <Card>
        <SectionTitle>Reset data uji coba</SectionTitle>
        <p className="text-sm text-muted">
          Gunakan <strong>Mulai dari 0</strong> untuk mengosongkan semua pelanggan, pesanan, kas, stok, dan absensi agar Anda dapat menguji fitur satu per satu dari nol (katalog layanan &amp; akun tetap aman).
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => setZeroOpen(true)} className="btn btn-danger">
            Mulai dari 0 (Kosongkan Data)
          </button>
          <button type="button" onClick={() => setResetOpen(true)} className="btn btn-secondary">
            Reset ke data contoh
          </button>
        </div>
      </Card>

      {zeroOpen && (
        <ConfirmDialog
          title="Kosongkan semua data operasional ke 0?"
          impacts={[
            'Pelanggan, pesanan, pembayaran, buku kas (saldo Rp0), stok, absensi, pengajuan, proyek, audit, dan sampah akan dikosongkan.',
            'Daftar usaha, katalog layanan, produk POS, dan pengaturan toko tetap dipertahankan.',
          ]}
          confirmLabel="Kosongkan ke 0"
          restorable={false}
          onConfirm={() => {
            resetToZeroState()
            setZeroOpen(false)
          }}
          onClose={() => setZeroOpen(false)}
        />
      )}

      {resetOpen && (
        <ConfirmDialog
          title="Reset semua data ke data contoh?"
          impacts={['Semua perubahan, termasuk isi Sampah, hilang dari browser ini.', 'Tidak bisa dipulihkan.']}
          confirmLabel="Reset"
          restorable={false}
          onConfirm={() => resetSavedData()}
          onClose={() => setResetOpen(false)}
        />
      )}

      {testOpen && (
        <PrintDialog
          title="Cetak Uji"
          jobContextId="test-print"
          build={(w) => {
            const cfg = loadPrinterConfig()
            const shopForWidth = { ...shop, paperWidth: w }
            return [
              {
                kind: 'test',
                title: 'Cetak Uji',
                lines:
                  cfg.receiptFormat === 'laundryapp'
                    ? buildLaundryAppTestLines(w)
                    : buildTestPage(shopForWidth),
                buildEscPos: () => encodeTestPageEscPos(w),
              },
            ]
          }}
          paperWidth={shop.paperWidth}
          onClose={() => setTestOpen(false)}
        />
      )}

      {previewLatestOpen && latestOrder && (
        <PrintDialog
          title={`Preview Struk Terakhir · ${latestOrder.number}`}
          jobContextId={`preview-${latestOrder.number}`}
          requireLaundryContext
          build={(w) => {
            const cfg = loadPrinterConfig()
            const shopForWidth = { ...shop, paperWidth: w }
            return (['receipt', 'label', 'pickup'] as DocKind[]).map((k) => ({
              kind: k,
              title: docKindLabel[k],
              lines:
                cfg.receiptFormat === 'laundryapp'
                  ? buildLaundryAppPreviewLines(k, latestOrder, shopForWidth, cfg.includeLogo)
                  : buildDocument(k, latestOrder, shopForWidth),
              buildEscPos: (logoRaster) => encodeDocumentEscPos(k, latestOrder, shopForWidth, { logoRaster }),
            }))
          }}
          paperWidth={shop.paperWidth}
          onClose={() => setPreviewLatestOpen(false)}
        />
      )}
    </div>
  )
}
