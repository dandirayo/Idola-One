import { describe, expect, it } from 'vitest'
import {
  applyColumnMapping,
  autoMapColumns,
  buildCustomersCsv,
  buildCustomersVcf,
  buildCustomersXlsx,
  buildGoogleContactsCsv,
  buildTemplateCsv,
  buildTemplateXlsx,
  evaluateImportDrafts,
  findExistingDuplicateGroups,
  normalizeContactPhone,
  parseBulkCopyPaste,
  parseCsvText,
  parseVcfText,
  parseXlsxBuffer,
} from './index'

describe('Contact Phase A-C — Normalization, Parsers, Duplicate & Export', () => {
  it('normalisasi nomor Indonesia, internasional, scientific notation, dan angka 0 hilang', () => {
    expect(normalizeContactPhone('081234567890').canonical).toBe('+6281234567890')
    expect(normalizeContactPhone('6281234567890').canonical).toBe('+6281234567890')
    expect(normalizeContactPhone('+62 812-3456-7890').canonical).toBe('+6281234567890')
    expect(normalizeContactPhone('+65 9123 4567').canonical).toBe('+6591234567')
    expect(normalizeContactPhone('+65 9123 4567').country).toBe('INTL')
    expect(normalizeContactPhone('8.12346E+10').status).toBe('invalid')
    expect(normalizeContactPhone('=SUM(A1:A2)').status).toBe('invalid')
    expect(normalizeContactPhone('81234567890').status).toBe('ambiguous')
  })

  it('parse Google Contacts CSV dengan BOM, multiline, dan auto column mapping', () => {
    const csv = '\uFEFFName,Phone 1 - Value,E-mail 1 - Value,Address 1 - Formatted,Notes\r\n"Budi Santoso","0812-3456-7890","budi@example.com","Jl. Melati\nBekasi","Pelanggan VIP"'
    const parsed = parseCsvText(csv)
    const mapping = autoMapColumns(parsed.headers)
    const drafts = applyColumnMapping(parsed.rows, mapping)
    expect(drafts).toHaveLength(1)
    expect(drafts[0].name).toBe('Budi Santoso')
    expect(drafts[0].email).toBe('budi@example.com')
    expect(drafts[0].address).toContain('Bekasi')
  })

  it('parse VCF 2.1/3.0 multi-contact, quoted-printable, dan abaikan PHOTO binary', () => {
    const vcf = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      'FN:Siti Aminah',
      'TEL;TYPE=CELL:+62 812-2222-2222',
      'PHOTO;ENCODING=BASE64:AAAA',
      'END:VCARD',
      'BEGIN:VCARD',
      'VERSION:2.1',
      'N;ENCODING=QUOTED-PRINTABLE:;Andi=20Saputra;;;',
      'TEL:081333333333',
      'END:VCARD',
    ].join('\r\n')
    const res = parseVcfText(vcf)
    expect(res.drafts).toHaveLength(2)
    expect(res.skippedBinaryProps).toBe(1)
    expect(res.drafts[1].name).toBe('Andi Saputra')
  })

  it('roundtrip XLSX template mempertahankan angka 0 di depan nomor HP', async () => {
    const bytes = buildTemplateXlsx()
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
    const parsed = await parseXlsxBuffer(buf)
    expect(parsed.sheets).toHaveLength(1)
    expect(parsed.sheets[0].rows[0][1]).toBe('081234567890')
  })

  it('parse Copy & Paste dan klasifikasi duplikat 7 kategori tanpa auto-merge', () => {
    const { drafts } = parseBulkCopyPaste(
      'Budi Santoso,081234567890\nBu Sinta,081200000001\nKeluarga Sinta,081200000001\n,081999999999\nRusak,8.12E+10',
    )
    const { rows, summary } = evaluateImportDrafts(drafts, [
      { id: 'c1', name: 'Bu Sinta', phone: '081200000001', active: true },
    ])
    expect(summary.newCount).toBe(1)
    expect(summary.exactMatchCount).toBe(1)
    expect(summary.phoneMatchCount).toBe(1)
    expect(summary.incompleteCount).toBe(1)
    expect(summary.invalidCount).toBe(1)
    expect(rows[1].defaultAction).toBe('skip')
    expect(rows[2].defaultAction).toBe('skip')
  })

  it('export CSV menetralkan formula injection dan tidak memuat data keuangan', () => {
    const sample = [{ id: 'c1', name: '=CMD()', phone: '081234567890', active: true }]
    const csv = buildCustomersCsv(sample)
    expect(csv).toContain("'=CMD()")
    expect(csv.toLowerCase()).not.toContain('piutang')
    expect(buildGoogleContactsCsv(sample)).toContain('Phone 1 - Value')
    expect(buildCustomersVcf(sample)).toContain('BEGIN:VCARD')
    expect(buildTemplateCsv()).toContain('Budi Santoso')
    expect(buildCustomersXlsx(sample).byteLength).toBeGreaterThan(200)
    expect(findExistingDuplicateGroups([
      { id: 'c1', name: 'A', phone: '081234567890', active: true },
      { id: 'c2', name: 'B', phone: '+6281234567890', active: true },
    ])).toHaveLength(1)
  })
})
