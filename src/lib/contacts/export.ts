/**
 * Template Generator & Customer Contact Exporter (CSV, Google CSV, XLSX, VCF)
 *
 * Keamanan:
 * - Proteksi CSV Formula Injection via escapeCsvCell.
 * - TIDAK PERNAH menyertakan histori pembayaran, piutang, atau informasi keuangan.
 * - Nomor HP di XLSX ditulis sebagai inlineStr (Text) agar angka 0 di depan tetap utuh.
 */

import { escapeCsvCell } from './csv'
import { buildVcfExport } from './vcf'
import { buildXlsxBytes } from './xlsx'
import type { EvaluatedContactRow } from './duplicate'

export interface ExportableCustomer {
  id: string
  name: string
  phone: string
  whatsapp?: string
  email?: string
  address?: string
  note?: string
  category?: string
  active: boolean
  createdAt?: string
}

export const TEMPLATE_HEADERS = [
  'Nama Pelanggan',
  'Nomor HP',
  'Nomor WhatsApp',
  'Email',
  'Alamat',
  'Catatan',
  'Kategori Pelanggan',
]

export const TEMPLATE_SAMPLE_ROWS: string[][] = [
  ['Budi Santoso', '081234567890', '081234567890', 'budi@example.com', 'Bekasi', 'Pelanggan reguler', 'Retail'],
  ['Siti Aminah', '081222222222', '081222222222', 'siti@example.com', 'Jakarta Timur', 'Langganan kiloan', 'Retail'],
  ['Hotel Melati', '+6281333333333', '081333333333', 'admin@example.com', 'Depok', 'Kontrak sprei mingguan', 'B2B'],
]

export function buildTemplateCsv(): string {
  const rows = [TEMPLATE_HEADERS, ...TEMPLATE_SAMPLE_ROWS]
  return rows.map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
}

export function buildTemplateXlsx(): Uint8Array {
  return buildXlsxBytes('Template Pelanggan', TEMPLATE_HEADERS, TEMPLATE_SAMPLE_ROWS)
}

export function buildCustomersCsv(customers: ExportableCustomer[]): string {
  const rows = customers.map((c) => [
    c.name,
    c.phone,
    c.whatsapp || c.phone,
    c.email || '',
    c.address || '',
    c.note || '',
    c.category || '',
  ])
  return [TEMPLATE_HEADERS, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
}

export function buildGoogleContactsCsv(customers: ExportableCustomer[]): string {
  const headers = ['Name', 'Phone 1 - Type', 'Phone 1 - Value', 'E-mail 1 - Value', 'Address 1 - Formatted', 'Notes', 'Labels']
  const rows = customers.map((c) => [
    c.name,
    'Mobile',
    c.phone,
    c.email || '',
    c.address || '',
    c.note || '',
    c.category || 'Idola One',
  ])
  return [headers, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
}

export function buildCustomersXlsx(customers: ExportableCustomer[]): Uint8Array {
  const rows = customers.map((c) => [
    c.name,
    c.phone,
    c.whatsapp || c.phone,
    c.email || '',
    c.address || '',
    c.note || '',
    c.category || '',
  ])
  return buildXlsxBytes('Pelanggan Idola One', TEMPLATE_HEADERS, rows)
}

export function buildCustomersVcf(customers: ExportableCustomer[]): string {
  return buildVcfExport(customers)
}

export function buildValidationReportCsv(rows: EvaluatedContactRow[]): string {
  const headers = ['Baris', 'Nama', 'Nomor Asli', 'Nomor Normalisasi', 'Klasifikasi', 'Aksi', 'Keterangan']
  const body = rows.map((r) => [
    String(r.lineNumber),
    r.draft.name,
    r.phone.original,
    r.phone.canonical || '',
    r.classification,
    r.action,
    r.reasons.join('; '),
  ])
  return [headers, ...body].map((r) => r.map(escapeCsvCell).join(',')).join('\r\n')
}

/** Helper unduh file biner/teks di browser. */
export function triggerFileDownload(filename: string, content: string | Uint8Array, mimeType: string): void {
  const part: BlobPart = typeof content === 'string' ? content : new Uint8Array(content)
  const blob = new Blob([part], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
