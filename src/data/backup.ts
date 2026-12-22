// Backup dan pemulihan data pratinjau. Berkas JSON memakai format yang sama dengan
// penyimpanan browser (persist.ts), jadi versi dan bentuknya selalu diperiksa.
// Memulihkan MENGGANTI data sekarang dan tercatat di Audit.

import { hydrateState, serializeState, STORAGE_VERSION } from './persist'
import { getState, makeAudit, update, type State } from './store'
import { toCsv } from '@/lib/reports'

/** Checksum deterministik 64-bit hex (dua FNV-1a independen) untuk verifikasi integritas sinkron di browser & Node. */
export function computeChecksum(input: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i)
    h1 ^= c
    h1 = Math.imul(h1, 0x01000193)
    h2 ^= (c + i) & 0xff
    h2 = Math.imul(h2, 0x85ebca6b)
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`
}

export interface BackupManifest {
  backupId: string
  createdAt: string
  storageVersion: number
  checksum: string
  byteLength: number
}

export interface ReconciliationRow {
  component: string
  before: number
  after: number
  diff: number
  ok: boolean
}

export function createBackupWithManifest(state: State = getState(), now = new Date()): { raw: string; manifest: BackupManifest } {
  const raw = serializeState(state)
  const ts = now.toISOString().replace(/[:.]/g, '-')
  return {
    raw,
    manifest: {
      backupId: `bkp-${ts}`,
      createdAt: now.toISOString(),
      storageVersion: STORAGE_VERSION,
      checksum: computeChecksum(raw),
      byteLength: raw.length,
    },
  }
}

export function verifyBackupIntegrity(raw: string, manifest: BackupManifest): { ok: boolean; error?: string } {
  if (raw.length !== manifest.byteLength) {
    return { ok: false, error: 'Ukuran berkas backup tidak cocok dengan manifest.' }
  }
  if (computeChecksum(raw) !== manifest.checksum) {
    return { ok: false, error: 'Checksum berkas backup rusak atau telah dimodifikasi.' }
  }
  const preview = previewBackup(raw)
  if (!preview.ok) return { ok: false, error: preview.error }
  return { ok: true }
}

function summarizeStateMetrics(s: State): Record<string, number> {
  const activeOrders = s.orders.filter((o) => o.status !== 'cancelled')
  const orderTotalSum = activeOrders.reduce((sum, o) => sum + o.total, 0)
  const paymentCount = s.orders.reduce((sum, o) => sum + o.payments.length, 0)
  const sumPaid = (payments: { amount: number }[]) => payments.reduce((sum, p) => sum + p.amount, 0)
  const paymentTotalSum = activeOrders.reduce((sum, o) => sum + sumPaid(o.payments), 0)
  const receivableSum = activeOrders.reduce((sum, o) => sum + Math.max(0, o.total - sumPaid(o.payments)), 0)
  const cashBalance = s.cash.reduce((sum, e) => sum + (e.direction === 'in' ? e.amount : -e.amount), 0)
  const stockBalance = Math.round(s.inventory.reduce((sum, i) => sum + i.stock, 0) * 1000) / 1000
  return {
    'Pelanggan': s.customers.length,
    'Karyawan': s.employees.length,
    'Jumlah transaksi': s.orders.length,
    'Jumlah pembayaran': paymentCount,
    'Total transaksi (Rp)': orderTotalSum,
    'Total pembayaran (Rp)': paymentTotalSum,
    'Total piutang (Rp)': receivableSum,
    'Saldo kas (Rp)': cashBalance,
    'Jumlah absensi': s.attendance.length,
    'Master barang': s.inventory.length,
    'Total inventory movement': s.movements.length,
    'Saldo stok': stockBalance,
    'Approval / Pengajuan': s.requests.length,
  }
}

/** Membandingkan snapshot sebelum backup dan sesudah restore untuk memastikan selisih = 0. */
export function reconcileStates(before: State, after: State): { ok: boolean; rows: ReconciliationRow[] } {
  const b = summarizeStateMetrics(before)
  const a = summarizeStateMetrics(after)
  const rows: ReconciliationRow[] = Object.keys(b).map((component) => {
    const diff = Math.round((a[component] - b[component]) * 1000) / 1000
    return { component, before: b[component], after: a[component], diff, ok: diff === 0 }
  })
  return { ok: rows.every((r) => r.ok), rows }
}

export function backupFilename(now = new Date()): string {
  const d = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`
  return `idola-one-backup-${d}.json`
}

export function backupJson(state: State = getState()): string {
  return serializeState(state)
}

export interface BackupPreview {
  ok: boolean
  error?: string
  counts: { label: string; count: number }[]
}

const LABELS: [keyof State, string][] = [
  ['customers', 'Pelanggan'],
  ['services', 'Layanan'],
  ['orders', 'Pesanan'],
  ['cash', 'Transaksi kas'],
  ['expenses', 'Pengeluaran'],
  ['employees', 'Karyawan'],
  ['inventory', 'Barang stok'],
]

/** Memeriksa berkas sebelum dipakai: JSON valid, versi sama, dan memuat data. */
export function previewBackup(raw: string): BackupPreview {
  try {
    const parsed = JSON.parse(raw) as { version?: number; state?: Record<string, unknown> }
    if (!parsed || typeof parsed !== 'object' || !parsed.state || typeof parsed.state !== 'object') {
      return { ok: false, error: 'Berkas bukan backup Idola One.', counts: [] }
    }
    if (parsed.version !== STORAGE_VERSION) {
      return { ok: false, error: `Versi backup ${String(parsed.version)} tidak cocok dengan aplikasi (versi ${STORAGE_VERSION}).`, counts: [] }
    }
    const counts = LABELS.map(([key, label]) => {
      const v = parsed.state?.[key]
      return { label, count: Array.isArray(v) ? v.length : 0 }
    })
    return { ok: true, counts }
  } catch {
    return { ok: false, error: 'Berkas bukan JSON yang valid.', counts: [] }
  }
}

/** Mengganti seluruh data dengan isi backup. Mengembalikan false bila berkas tidak valid. */
export function restoreBackup(raw: string): boolean {
  const preview = previewBackup(raw)
  if (!preview.ok) return false
  update((s) => {
    const next = hydrateState(raw, s)
    const summary = preview.counts.map((c) => `${c.label} ${c.count}`).join(', ')
    return { ...next, audit: [makeAudit('Backup', '-', 'Backup', 'Pulihkan dari backup', 'Data sebelumnya diganti', summary), ...next.audit] }
  })
  return true
}

export function customersCsv(state: State = getState()): string {
  return toCsv([
    ['Nama', 'WhatsApp', 'Status'],
    ...state.customers.map((c) => [c.name, c.phone, c.active ? 'Aktif' : 'Nonaktif']),
  ])
}

export function servicesCsv(state: State = getState()): string {
  return toCsv([
    ['Nama', 'Kategori', 'Satuan', 'Harga', 'Status'],
    ...state.services.map((s) => [s.name, s.category ?? '', s.unit, s.price, s.active ? 'Aktif' : 'Nonaktif']),
  ])
}
