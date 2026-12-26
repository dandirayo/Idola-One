// Abstraksi transport printer thermal, manajemen koneksi, pengaturan lokal non-destruktif,
// proteksi klik ganda (_busy), dan status cetak jujur dalam Bahasa Indonesia.
//
// Aturan keamanan & integritas data:
//  1. Tidak pernah menyimpan data transaksi/pelanggan sensitif di konfigurasi printer.
//  2. Tidak pernah menyentuh key penyimpanan transaksi (`idola-one:data:v1`).
//  3. Tidak pernah menampilkan "Berhasil dicetak" bila transport hanya mengirim byte tanpa konfirmasi fisik.
//  4. Tidak pernah melakukan auto-retry pada pengiriman parsial agar struk tidak tercetak ganda.

import type { BusinessKind } from '@/lib/access'
import { bytesToBase64 } from '@/lib/escpos'

export const PRINTER_CONFIG_KEY = 'idola-one:printer:v1'

export type PrintTransportMode = 'rawbt' | 'web-bluetooth' | 'native-bridge' | 'browser'

/**
 * Feature flag format nota (Section 24 — Rollback Plan):
 * - 'laundryapp' (default): reproduksi presisi Golden Reference LaundryApp (75bbb45).
 * - 'legacy-web': format pratinjau web Idola One sebelum Development 2.
 */
export type ReceiptFormatMode = 'laundryapp' | 'legacy-web'

export type PrinterConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'unsupported'

export type PrintJobStatus =
  | 'idle'
  | 'connecting'
  | 'preparing'
  | 'sending'
  | 'sent'
  | 'confirmed'
  | 'failed'
  | 'uncertain'

export interface PrinterConfig {
  transport: PrintTransportMode
  receiptFormat: ReceiptFormatMode
  printerName: string | null
  printerId: string | null
  includeLogo: boolean
  /** Menjaga kompatibilitas pengaturan kertas/profil per perangkat tanpa mengubah data toko. */
  profileNote: string
}

export interface PrintResult {
  status: 'sent' | 'confirmed' | 'failed' | 'uncertain'
  message: string
  bytesSent?: number
  totalBytes?: number
  errorCode?: PrinterErrorCode
}

export type PrinterErrorCode =
  | 'BUSY'
  | 'BLUETOOTH_OFF'
  | 'PERMISSION_DENIED'
  | 'PRINTER_NOT_SELECTED'
  | 'PRINTER_NOT_FOUND'
  | 'PRINTER_OFFLINE'
  | 'UNSUPPORTED_BROWSER'
  | 'CONNECTION_LOST'
  | 'TIMEOUT'
  | 'PARTIAL_WRITE'
  | 'USER_CANCELLED'
  | 'BRIDGE_UNAVAILABLE'
  | 'ACCESS_DENIED'
  | 'UNKNOWN'

export class PrinterError extends Error {
  readonly code: PrinterErrorCode
  readonly partialBytesSent: number

  constructor(code: PrinterErrorCode, message: string, partialBytesSent = 0) {
    super(message)
    this.name = 'PrinterError'
    this.code = code
    this.partialBytesSent = partialBytesSent
  }
}

export const transportLabel: Record<PrintTransportMode, string> = {
  rawbt: 'RawBT Thermal (Android Bluetooth Classic)',
  'web-bluetooth': 'Web Bluetooth (Printer BLE GATT)',
  'native-bridge': 'Native Android Bridge (Wrapper)',
  browser: 'Dialog Cetak Browser / PDF',
}

export const receiptFormatLabel: Record<ReceiptFormatMode, string> = {
  laundryapp: 'Standar LaundryApp (Golden Reference)',
  'legacy-web': 'Format Web Lama (Fallback Rollback)',
}

export const jobStatusLabel: Record<PrintJobStatus, string> = {
  idle: 'Siap mencetak',
  connecting: 'Menghubungkan ke printer...',
  preparing: 'Menyiapkan nota...',
  sending: 'Mengirim data ke printer...',
  sent: 'Data terkirim',
  confirmed: 'Cetak terkonfirmasi',
  failed: 'Gagal mencetak',
  uncertain: 'Status hasil cetak tidak diketahui',
}

export function isAndroidUserAgent(ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''): boolean {
  return /android/i.test(ua)
}

export function defaultPrinterConfig(): PrinterConfig {
  return {
    transport: isAndroidUserAgent() ? 'rawbt' : 'browser',
    receiptFormat: 'laundryapp',
    printerName: null,
    printerId: null,
    includeLogo: true,
    profileNote: '',
  }
}

const VALID_TRANSPORTS: PrintTransportMode[] = ['rawbt', 'web-bluetooth', 'native-bridge', 'browser']
const VALID_FORMATS: ReceiptFormatMode[] = ['laundryapp', 'legacy-web']

/** Memuat konfigurasi printer tersimpan secara defensif tanpa menghapus atau merusak nilai lama. */
export function loadPrinterConfig(): PrinterConfig {
  const fallback = defaultPrinterConfig()
  try {
    if (typeof localStorage === 'undefined') return fallback
    const raw = localStorage.getItem(PRINTER_CONFIG_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<PrinterConfig>
    if (!parsed || typeof parsed !== 'object') return fallback
    return {
      transport: VALID_TRANSPORTS.includes(parsed.transport as PrintTransportMode)
        ? (parsed.transport as PrintTransportMode)
        : fallback.transport,
      receiptFormat: VALID_FORMATS.includes(parsed.receiptFormat as ReceiptFormatMode)
        ? (parsed.receiptFormat as ReceiptFormatMode)
        : fallback.receiptFormat,
      printerName: typeof parsed.printerName === 'string' && parsed.printerName.trim() ? parsed.printerName.trim() : null,
      printerId: typeof parsed.printerId === 'string' && parsed.printerId.trim() ? parsed.printerId.trim() : null,
      includeLogo: typeof parsed.includeLogo === 'boolean' ? parsed.includeLogo : fallback.includeLogo,
      profileNote: typeof parsed.profileNote === 'string' ? parsed.profileNote.slice(0, 80) : '',
    }
  } catch {
    return fallback
  }
}

/** Menyimpan konfigurasi printer (hanya preferensi perangkat, nol data transaksi sensitif). */
export function savePrinterConfig(patch: Partial<PrinterConfig>): PrinterConfig {
  const next: PrinterConfig = {
    ...loadPrinterConfig(),
    ...patch,
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PRINTER_CONFIG_KEY, JSON.stringify(next))
    }
  } catch {
    // mode privat / kuota penuh: perubahan tetap berlaku di sesi ini
  }
  return next
}

/** Memastikan konteks usaha sesuai sebelum mencetak transaksi laundry (isolasi antar-usaha). */
export function assertLaundryPrintAccess(activeBusinessKind: BusinessKind | null | undefined) {
  if (activeBusinessKind && activeBusinessKind !== 'laundry') {
    throw new PrinterError(
      'ACCESS_DENIED',
      'Transaksi laundry hanya dapat dicetak saat berada di unit usaha Laundry.',
    )
  }
}

/** Kontrak minimum bridge native Android yang aman (tanpa akses sistem bebas). */
export interface IdolaNativePrinterBridge {
  isAvailable?: () => boolean
  getSelectedPrinter?: () => Promise<{ id: string; name: string } | null>
  selectPrinter?: () => Promise<{ id: string; name: string } | null>
  testConnection?: () => Promise<boolean>
  writeBytes: (base64Payload: string) => Promise<boolean>
}

declare global {
  interface Window {
    IdolaPrinterBridge?: IdolaNativePrinterBridge
  }
}

/** Cek ketersediaan bridge native yang sah di window (hanya konteks HTTPS/localhost aman). */
export function getNativePrinterBridge(): IdolaNativePrinterBridge | null {
  if (typeof window === 'undefined') return null
  const secure = window.isSecureContext || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  if (!secure) return null
  const bridge = window.IdolaPrinterBridge
  if (!bridge || typeof bridge.writeBytes !== 'function') return null
  if (typeof bridge.isAvailable === 'function' && !bridge.isAvailable()) return null
  return bridge
}

/** Abstraksi transport cetak agar mudah diuji dengan mock transport terisolasi. */
export interface PrintTransportAdapter {
  readonly mode: PrintTransportMode
  isSupported(): boolean
  connect?(timeoutMs?: number): Promise<{ id: string; name: string }>
  disconnect?(): Promise<void>
  testConnection?(timeoutMs?: number): Promise<void>
  send(payload: Uint8Array, options?: { timeoutMs?: number; onBrowserPrint?: () => void }): Promise<PrintResult>
}

const BLE_PRINTER_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ff00-0000-1000-8000-00805f9b34fb',
]

interface BleCharacteristicLike {
  properties: { write?: boolean; writeWithoutResponse?: boolean }
  writeValueWithResponse?: (v: BufferSource) => Promise<void>
  writeValueWithoutResponse?: (v: BufferSource) => Promise<void>
  writeValue?: (v: BufferSource) => Promise<void>
}

interface BleDeviceLike {
  id: string
  name?: string
  gatt?: {
    connected: boolean
    connect(): Promise<{
      getPrimaryServices(): Promise<{ getCharacteristics(): Promise<BleCharacteristicLike[]> }[]>
    }>
    disconnect(): void
  }
}

interface NavigatorBluetoothLike {
  requestDevice(opts: Record<string, unknown>): Promise<BleDeviceLike>
}

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new PrinterError('TIMEOUT', message)), ms)
    promise.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (err) => {
        clearTimeout(timer)
        reject(err)
      },
    )
  })
}

/** Memetakan error teknis browser/Bluetooth ke pesan operasional Bahasa Indonesia yang ramah. */
export function mapPrinterError(err: unknown): PrinterError {
  if (err instanceof PrinterError) return err
  const name = err instanceof Error ? err.name : ''
  const raw = err instanceof Error ? err.message : String(err ?? '')
  const lower = raw.toLowerCase()

  if (name === 'NotFoundError' || lower.includes('cancelled') || lower.includes('canceled')) {
    return new PrinterError('USER_CANCELLED', 'Pemilihan printer dibatalkan oleh pengguna.')
  }
  if (name === 'NotAllowedError' || name === 'SecurityError' || lower.includes('permission')) {
    return new PrinterError(
      'PERMISSION_DENIED',
      'Izin Bluetooth ditolak. Izinkan akses Perangkat di sekitar pada browser/HP lalu coba lagi.',
    )
  }
  if (lower.includes('adapter not available') || lower.includes('bluetooth') && lower.includes('off')) {
    return new PrinterError('BLUETOOTH_OFF', 'Aktifkan Bluetooth di HP terlebih dahulu lalu coba lagi.')
  }
  if (lower.includes('gatt') || lower.includes('disconnect') || lower.includes('networkerror')) {
    return new PrinterError(
      'CONNECTION_LOST',
      'Koneksi ke printer terputus. Periksa daya dan jarak printer, lalu hubungkan kembali.',
    )
  }
  if (lower.includes('timeout')) {
    return new PrinterError('TIMEOUT', 'Koneksi ke printer habis waktu. Pastikan printer menyala dan tidak dipakai HP lain.')
  }
  return new PrinterError(
    'UNKNOWN',
    'Gagal mengirim cetakan. Periksa daya, kertas, dan sambungan printer sebelum mencoba lagi.',
  )
}

/** Transport RawBT Android (`rawbt:base64,...`) untuk printer thermal Bluetooth Classic (SPP/RFCOMM). */
export function createRawBtTransport(
  launcher?: (uri: string) => void,
): PrintTransportAdapter {
  const openUri =
    launcher ??
    ((uri: string) => {
      if (typeof document === 'undefined') {
        throw new PrinterError('UNSUPPORTED_BROWSER', 'Jalur RawBT hanya tersedia di browser Android.')
      }
      const a = document.createElement('a')
      a.href = uri
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      a.remove()
    })

  return {
    mode: 'rawbt',
    isSupported: () => typeof window !== 'undefined',
    async send(payload) {
      if (payload.length === 0) {
        throw new PrinterError('UNKNOWN', 'Data nota kosong, tidak ada yang dikirim.')
      }
      const b64 = bytesToBase64(payload)
      openUri(`rawbt:base64,${b64}`)
      return {
        status: 'sent',
        bytesSent: payload.length,
        totalBytes: payload.length,
        message: 'Data ESC/POS terkirim ke RawBT. Periksa kertas pada printer sebelum mencetak ulang.',
      }
    },
  }
}

/** Transport Web Bluetooth untuk printer thermal yang mendukung BLE GATT (bukan Bluetooth Classic SPP). */
export function createWebBluetoothTransport(): PrintTransportAdapter {
  let device: BleDeviceLike | null = null
  let writeChar: BleCharacteristicLike | null = null

  const getBt = (): NavigatorBluetoothLike | null => {
    if (typeof navigator === 'undefined') return null
    const nav = navigator as Navigator & { bluetooth?: NavigatorBluetoothLike }
    return nav.bluetooth ?? null
  }

  async function ensureCharacteristic(timeoutMs = 12_000): Promise<BleCharacteristicLike> {
    if (!device?.gatt) {
      throw new PrinterError('PRINTER_NOT_SELECTED', 'Pilih printer Bluetooth BLE terlebih dahulu di Pengaturan Printer.')
    }
    if (device.gatt.connected && writeChar) return writeChar
    const server = await withTimeout(
      device.gatt.connect(),
      timeoutMs,
      'Koneksi Bluetooth habis waktu. Pastikan printer menyala dan dekat dengan HP.',
    )
    const services = await server.getPrimaryServices()
    for (const svc of services) {
      const chars = await svc.getCharacteristics()
      const found = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse)
      if (found) {
        writeChar = found
        return found
      }
    }
    throw new PrinterError(
      'PRINTER_OFFLINE',
      'Printer ini tidak menyediakan layanan tulis BLE GATT. Jika printer memakai Bluetooth Classic (SPP), gunakan jalur RawBT.',
    )
  }

  return {
    mode: 'web-bluetooth',
    isSupported: () => Boolean(getBt()) && (typeof window === 'undefined' || window.isSecureContext),
    async connect(timeoutMs = 15_000) {
      const bt = getBt()
      if (!bt) {
        throw new PrinterError(
          'UNSUPPORTED_BROWSER',
          'Browser ini tidak mendukung Web Bluetooth. Gunakan Chrome Android atau jalur RawBT.',
        )
      }
      try {
        const picked = await bt.requestDevice({
          acceptAllDevices: true,
          optionalServices: BLE_PRINTER_SERVICES,
        })
        device = picked
        writeChar = null
        await ensureCharacteristic(timeoutMs)
        const info = { id: picked.id, name: picked.name?.trim() || 'Printer BLE' }
        savePrinterConfig({ printerId: info.id, printerName: info.name, transport: 'web-bluetooth' })
        return info
      } catch (err) {
        throw mapPrinterError(err)
      }
    },
    async disconnect() {
      try {
        device?.gatt?.disconnect()
      } finally {
        writeChar = null
      }
    },
    async testConnection(timeoutMs = 10_000) {
      try {
        await ensureCharacteristic(timeoutMs)
      } catch (err) {
        throw mapPrinterError(err)
      }
    },
    async send(payload, options) {
      const timeoutMs = options?.timeoutMs ?? 15_000
      let sentBytes = 0
      try {
        const char = await ensureCharacteristic(timeoutMs)
        const chunkSize = 100
        for (let offset = 0; offset < payload.length; offset += chunkSize) {
          const slice = new Uint8Array(payload.subarray(offset, Math.min(offset + chunkSize, payload.length)))
          const writePromise = char.properties.writeWithoutResponse && char.writeValueWithoutResponse
            ? char.writeValueWithoutResponse(slice)
            : char.writeValueWithResponse
              ? char.writeValueWithResponse(slice)
              : char.writeValue
                ? char.writeValue(slice)
                : Promise.reject(new PrinterError('PRINTER_OFFLINE', 'Karakteristik printer tidak mendukung penulisan data.'))
          await withTimeout(writePromise, timeoutMs, 'Pengiriman ke printer habis waktu.')
          sentBytes += slice.length
        }
        return {
          status: 'sent',
          bytesSent: sentBytes,
          totalBytes: payload.length,
          message: 'Data terkirim ke printer BLE. Periksa kertas untuk memastikan hasil cetak keluar utuh.',
        }
      } catch (err) {
        if (sentBytes > 0 && sentBytes < payload.length) {
          return {
            status: 'uncertain',
            bytesSent: sentBytes,
            totalBytes: payload.length,
            errorCode: 'PARTIAL_WRITE',
            message:
              'Pengiriman terputus sebagian. Periksa kertas pada printer sebelum mencetak ulang agar struk tidak tercetak ganda.',
          }
        }
        const mapped = mapPrinterError(err)
        return {
          status: 'failed',
          bytesSent: sentBytes,
          totalBytes: payload.length,
          errorCode: mapped.code,
          message: mapped.message,
        }
      }
    },
  }
}

/** Transport Native Android Bridge (`window.IdolaPrinterBridge`) bila dijalankan dalam wrapper resmi. */
export function createNativeBridgeTransport(): PrintTransportAdapter {
  return {
    mode: 'native-bridge',
    isSupported: () => getNativePrinterBridge() !== null,
    async connect() {
      const bridge = getNativePrinterBridge()
      if (!bridge?.selectPrinter) {
        throw new PrinterError(
          'BRIDGE_UNAVAILABLE',
          'Native Android Bridge tidak terdeteksi di browser ini. Gunakan jalur RawBT atau Dialog Cetak Browser.',
        )
      }
      const picked = await bridge.selectPrinter()
      if (!picked) throw new PrinterError('USER_CANCELLED', 'Pemilihan printer dibatalkan.')
      savePrinterConfig({ printerId: picked.id, printerName: picked.name, transport: 'native-bridge' })
      return picked
    },
    async testConnection() {
      const bridge = getNativePrinterBridge()
      if (!bridge) {
        throw new PrinterError('BRIDGE_UNAVAILABLE', 'Native Android Bridge tidak tersedia di browser ini.')
      }
      if (bridge.testConnection) {
        const ok = await bridge.testConnection()
        if (!ok) {
          throw new PrinterError('PRINTER_OFFLINE', 'Printer tidak terhubung. Periksa daya dan jarak printer.')
        }
      }
    },
    async send(payload) {
      const bridge = getNativePrinterBridge()
      if (!bridge) {
        return {
          status: 'failed',
          errorCode: 'BRIDGE_UNAVAILABLE',
          message: 'Native Android Bridge tidak tersedia di browser ini. Alihkan ke RawBT atau Dialog Cetak Browser.',
        }
      }
      try {
        const ok = await bridge.writeBytes(bytesToBase64(payload))
        if (!ok) {
          return {
            status: 'uncertain',
            errorCode: 'PARTIAL_WRITE',
            message:
              'Pengiriman gagal atau tidak tuntas. Periksa printer dan kertas sebelum mencoba lagi agar struk tidak tercetak ganda.',
          }
        }
        return {
          status: 'sent',
          bytesSent: payload.length,
          totalBytes: payload.length,
          message: 'Data ESC/POS terkirim ke printer Bluetooth. Sobek kertas sebelum cetakan berikutnya.',
        }
      } catch (err) {
        const mapped = mapPrinterError(err)
        return { status: 'failed', errorCode: mapped.code, message: mapped.message }
      }
    },
  }
}

/** Transport fallback dialog cetak browser / Simpan sebagai PDF. */
export function createBrowserPrintTransport(): PrintTransportAdapter {
  return {
    mode: 'browser',
    isSupported: () => typeof window !== 'undefined' && typeof window.print === 'function',
    async send(_payload, options) {
      if (options?.onBrowserPrint) {
        options.onBrowserPrint()
      } else if (typeof window !== 'undefined' && typeof window.print === 'function') {
        window.print()
      } else {
        return {
          status: 'failed',
          errorCode: 'UNSUPPORTED_BROWSER',
          message: 'Dialog cetak browser tidak tersedia di lingkungan ini.',
        }
      }
      return {
        status: 'sent',
        message: 'Dialog cetak browser dibuka. Pilih printer atau Simpan sebagai PDF.',
      }
    },
  }
}

/**
 * PrintJobManager: menerapkan lock eksklusif `_busy` (seperti LaundryApp `_exclusive()`),
 * mencegah double-click / concurrent print, dan melaporkan status secara jujur.
 */
export class PrintJobManager {
  private busy = false
  private status: PrintJobStatus = 'idle'
  private lastJobKey: string | null = null
  private lastJobAt = 0
  private readonly dedupWindowMs: number

  constructor(dedupWindowMs = 1500) {
    this.dedupWindowMs = dedupWindowMs
  }

  get isBusy(): boolean {
    return this.busy
  }

  get currentStatus(): PrintJobStatus {
    return this.status
  }

  async execute(
    adapter: PrintTransportAdapter,
    payload: Uint8Array,
    options?: {
      jobKey?: string
      timeoutMs?: number
      onStatus?: (s: PrintJobStatus) => void
      onBrowserPrint?: () => void
    },
  ): Promise<PrintResult> {
    if (this.busy) {
      return {
        status: 'failed',
        errorCode: 'BUSY',
        message: 'Printer sedang bekerja. Tunggu sebentar.',
      }
    }
    const now = Date.now()
    if (options?.jobKey && options.jobKey === this.lastJobKey && now - this.lastJobAt < this.dedupWindowMs) {
      return {
        status: 'failed',
        errorCode: 'BUSY',
        message: 'Cetakan yang sama baru saja dikirim. Periksa kertas sebelum mencetak ulang.',
      }
    }

    this.busy = true
    const setStatus = (s: PrintJobStatus) => {
      this.status = s
      options?.onStatus?.(s)
    }

    try {
      setStatus('preparing')
      setStatus('sending')
      const result = await adapter.send(payload, {
        timeoutMs: options?.timeoutMs,
        onBrowserPrint: options?.onBrowserPrint,
      })
      if (result.status === 'sent' || result.status === 'confirmed') {
        this.lastJobKey = options?.jobKey ?? null
        this.lastJobAt = Date.now()
      }
      setStatus(result.status)
      return result
    } catch (err) {
      const mapped = mapPrinterError(err)
      if (mapped.partialBytesSent > 0) {
        setStatus('uncertain')
        return {
          status: 'uncertain',
          bytesSent: mapped.partialBytesSent,
          totalBytes: payload.length,
          errorCode: 'PARTIAL_WRITE',
          message:
            'Pengiriman terputus sebagian. Periksa kertas pada printer sebelum mencetak ulang agar struk tidak tercetak ganda.',
        }
      }
      setStatus('failed')
      return {
        status: 'failed',
        errorCode: mapped.code,
        message: mapped.message,
      }
    } finally {
      this.busy = false
    }
  }
}

const sharedAdapters: Record<PrintTransportMode, PrintTransportAdapter> = {
  rawbt: createRawBtTransport(),
  'web-bluetooth': createWebBluetoothTransport(),
  'native-bridge': createNativeBridgeTransport(),
  browser: createBrowserPrintTransport(),
}

export function getPrintTransport(mode: PrintTransportMode): PrintTransportAdapter {
  return sharedAdapters[mode]
}

export const sharedPrintManager = new PrintJobManager()

export interface PrinterReadyInfo {
  ready: boolean
  label: string
  detail: string
}

/** Ringkasan status kesiapan printer untuk ditampilkan di Beranda Owner, Karyawan, Profil, dan Dialog Cetak. */
export function getPrinterReadyInfo(config: PrinterConfig = loadPrinterConfig()): PrinterReadyInfo {
  if (config.transport === 'rawbt') {
    return {
      ready: true,
      label: 'Printer is ready',
      detail: config.printerName ? `${config.printerName} · RawBT` : 'RawBT Thermal (Android)',
    }
  }
  if (config.transport === 'web-bluetooth') {
    if (config.printerName) {
      return {
        ready: true,
        label: 'Printer is ready',
        detail: `${config.printerName} · Web Bluetooth`,
      }
    }
    return {
      ready: false,
      label: 'Printer belum terhubung',
      detail: 'Ketuk untuk pilih printer Bluetooth',
    }
  }
  if (config.transport === 'native-bridge') {
    const avail = getNativePrinterBridge() !== null
    return {
      ready: avail,
      label: avail ? 'Printer is ready' : 'Printer bridge tidak aktif',
      detail: avail ? (config.printerName ?? 'Native Bridge') : 'Ganti ke RawBT atau Browser',
    }
  }
  return {
    ready: true,
    label: 'Printer is ready',
    detail: 'Dialog Cetak Browser / PDF',
  }
}
