import { Bluetooth, Printer } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Card, Hint, inputClass, primaryButton, SectionTitle, StatusChip } from '@/components/ui'
import { updateEmployeeProfile, updateShop, useStore } from '@/data/store'
import { useAuth } from '@/lib/auth'
import { encodeTestPageEscPos } from '@/lib/escpos'
import { sanitizeLettersOnlyInput, sanitizePhoneInput } from '@/lib/input-sanitize'
import {
  getPrinterReadyInfo,
  getPrintTransport,
  loadPrinterConfig,
  savePrinterConfig,
  sharedPrintManager,
  transportLabel,
  type PrintTransportMode,
} from '@/lib/printer'

/**
 * Profil pengguna & Pengaturan Printer Thermal per perangkat (bisa diakses Owner maupun Karyawan).
 */
export function ProfilePage() {
  const { session } = useAuth()
  const employees = useStore((s) => s.employees)
  const shop = useStore((s) => s.shop)
  const me = employees.find((e) => e.id === session?.employeeId)

  const [name, setName] = useState(me?.name ?? session?.name ?? '')
  const [phone, setPhone] = useState(session?.role === 'owner' ? (shop.ownerPhone ?? '') : (me?.phone ?? ''))
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const [printerCfg, setPrinterCfg] = useState(() => loadPrinterConfig())
  const [printerBusy, setPrinterBusy] = useState(false)
  const [printerMsg, setPrinterMsg] = useState<{ ok: boolean; text: string } | null>(null)

  if (!session) return null
  const isOwner = session.role === 'owner'
  const readyInfo = getPrinterReadyInfo(printerCfg)

  function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(false)
    try {
      if (isOwner) {
        const digits = phone.replace(/\D/g, '')
        if (digits && digits.length < 9) throw new Error('Nomor telepon tidak valid.')
        updateShop({ ownerPhone: digits })
      } else if (me) {
        updateEmployeeProfile(me.id, name, phone)
      }
      setSaved(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil.')
    }
  }

  function updatePrinter(patch: Partial<typeof printerCfg>) {
    setPrinterCfg(savePrinterConfig(patch))
    setPrinterMsg(null)
  }

  async function connectBle() {
    setPrinterBusy(true)
    setPrinterMsg(null)
    try {
      const adapter = getPrintTransport('web-bluetooth')
      if (!adapter.connect) throw new Error('Browser tidak mendukung Web Bluetooth.')
      const info = await adapter.connect()
      setPrinterCfg(loadPrinterConfig())
      setPrinterMsg({ ok: true, text: `Printer is ready: terhubung ke ${info.name}.` })
    } catch (err) {
      setPrinterMsg({ ok: false, text: err instanceof Error ? err.message : 'Gagal menghubungkan printer.' })
    } finally {
      setPrinterBusy(false)
    }
  }

  async function runTestPrint() {
    setPrinterBusy(true)
    setPrinterMsg(null)
    try {
      const adapter = getPrintTransport(printerCfg.transport)
      const payload = encodeTestPageEscPos(shop.paperWidth ?? 58)
      const res = await sharedPrintManager.execute(adapter, payload, {
        jobKey: `profile-test:${Date.now()}`,
        onBrowserPrint: () => window.print(),
      })
      setPrinterMsg({ ok: res.status === 'sent' || res.status === 'confirmed', text: res.message })
    } catch (err) {
      setPrinterMsg({ ok: false, text: err instanceof Error ? err.message : 'Gagal mengirim tes cetak.' })
    } finally {
      setPrinterBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold sm:text-3xl">Profil &amp; Printer</h1>
      <Hint>Atur profil akun dan koneksi printer thermal Bluetooth untuk perangkat ini.</Hint>

      <section id="printer" className="max-w-xl">
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Printer className="size-5" aria-hidden />
            <h2 className="text-lg font-bold">Printer Thermal</h2>
          </div>
          <StatusChip label={readyInfo.label} tone={readyInfo.ready ? 'lime' : 'peach'} />
        </div>
        <p className="text-xs text-muted">{readyInfo.detail}</p>

        <label className="block text-sm font-semibold">
          Jalur cetak perangkat ini
          <select
            value={printerCfg.transport}
            onChange={(e) => updatePrinter({ transport: e.target.value as PrintTransportMode })}
            className={`${inputClass} mt-1.5`}
          >
            {(['rawbt', 'web-bluetooth', 'browser'] as PrintTransportMode[]).map((m) => (
              <option key={m} value={m}>
                {transportLabel[m]}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-sm font-semibold">
          Nama printer (opsional, untuk penanda)
          <input
            value={printerCfg.printerName ?? ''}
            onChange={(e) => updatePrinter({ printerName: e.target.value.trim() || null })}
            placeholder="Contoh: RPP02N / Thermal 58mm"
            className={`${inputClass} mt-1.5`}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {printerCfg.transport === 'web-bluetooth' && (
            <button type="button" disabled={printerBusy} onClick={() => void connectBle()} className="btn btn-outline">
              <Bluetooth className="size-4" aria-hidden />
              {printerBusy ? 'Menghubungkan...' : 'Hubungkan Printer BLE'}
            </button>
          )}
          <button type="button" disabled={printerBusy} onClick={() => void runTestPrint()} className="btn btn-primary">
            <Printer className="size-4" aria-hidden />
            {printerBusy ? 'Mencetak...' : 'Tes Cetak Printer'}
          </button>
        </div>

        {printerMsg && (
          <p role="status" className={`rounded-xl px-3 py-2 text-xs font-semibold ${printerMsg.ok ? 'bg-lime-soft text-success' : 'bg-peach text-danger'}`}>
            {printerMsg.text}
          </p>
        )}

        <div className="rounded-2xl bg-canvas p-3 text-xs text-muted">
          <p className="font-semibold text-ink">Cara cepat printer Bluetooth yang sama dengan LaundryApp (HP Android):</p>
          <ol className="mt-1 list-decimal space-y-0.5 pl-4">
            <li>Install aplikasi gratis <strong>RawBT Print Service</strong> dari Play Store.</li>
            <li>Buka RawBT → pilih <strong>Bluetooth</strong> → pilih printer thermal toko.</li>
            <li>Pastikan pilihan di atas <strong>RawBT Thermal</strong>, lalu klik <strong>Tes Cetak Printer</strong>.</li>
          </ol>
        </div>
      </Card>
      </section>

      <Card className="max-w-xl">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-14 place-items-center rounded-full bg-lilac text-xl font-bold">{session.name.charAt(0)}</span>
          <div>
            <p className="text-lg font-bold">{session.name}</p>
            <p className="text-sm text-muted">{isOwner ? 'Owner' : (me?.position ?? 'Karyawan')}</p>
          </div>
        </div>

        <SectionTitle>{isOwner ? 'Penerima laporan pembayaran' : 'Data saya'}</SectionTitle>
        <form onSubmit={submit} noValidate className="space-y-4">
          {!isOwner && (
            <label className="block text-sm font-semibold">
              Nama
              <input value={name} onChange={(e) => setName(sanitizeLettersOnlyInput(e.target.value))} className={`${inputClass} mt-1.5`} />
            </label>
          )}
          <label className="block text-sm font-semibold">
            {isOwner ? 'Nomor WhatsApp owner' : 'Nomor HP'}
            <input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(sanitizePhoneInput(e.target.value))} className={`${inputClass} mt-1.5`} />
            {isOwner && <span className="mt-1 block text-xs font-normal text-muted">Draf Laporan Pembayaran dikirim ke nomor ini. Kosong: memakai telepon toko.</span>}
          </label>
          {error && (
            <p role="alert" className="text-sm font-medium text-danger">
              {error}
            </p>
          )}
          {saved && <p className="text-sm font-semibold text-success">Tersimpan.</p>}
          <button type="submit" className={primaryButton}>
            Simpan
          </button>
        </form>
      </Card>
    </div>
  )
}
