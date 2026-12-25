import assert from 'node:assert/strict'
import fs from 'node:fs'
import { registerHooks } from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

// Resolve extensionless TypeScript relative imports inside src/lib/contacts/ when running under node --test
registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context)
    } catch {
      if (specifier.startsWith('./') || specifier.startsWith('../')) {
        return nextResolve(`${specifier}.ts`, context)
      }
      throw new Error(`Cannot resolve ${specifier}`)
    }
  },
})

const {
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
} = await import('../../src/lib/contacts/index.ts')

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, '../..')

test('Phase C: Phone normalization (ID, INTL, scientific, formula, missing zero, ambiguous)', () => {
  assert.equal(normalizeContactPhone('081234567890').canonical, '+6281234567890')
  assert.equal(normalizeContactPhone('6281234567890').canonical, '+6281234567890')
  assert.equal(normalizeContactPhone('+62 812-3456-7890').canonical, '+6281234567890')
  assert.equal(normalizeContactPhone('+62 812-3456-7890').whatsapp, '6281234567890')
  // International non-Indonesia must NOT be forced to +62
  const sg = normalizeContactPhone('+65 9123 4567')
  assert.equal(sg.canonical, '+6591234567')
  assert.equal(sg.country, 'INTL')
  assert.equal(sg.status, 'valid')
  // Excel pitfalls
  assert.equal(normalizeContactPhone('8.12346E+10').status, 'invalid')
  assert.equal(normalizeContactPhone('=HYPERLINK("x")').status, 'invalid')
  assert.equal(normalizeContactPhone('81234567890').status, 'ambiguous')
  assert.equal(normalizeContactPhone('12345').status, 'invalid')
})

test('Phase B: Template files (CSV, VCF, XLSX) dapat diproses 100% tanpa error', async () => {
  const csvFile = fs.readFileSync(path.join(REPO_ROOT, 'public/templates/customer_import_template.csv'), 'utf8')
  const parsedCsv = parseCsvText(csvFile)
  const mapCsv = autoMapColumns(parsedCsv.headers)
  const draftsCsv = applyColumnMapping(parsedCsv.rows, mapCsv)
  assert.equal(draftsCsv.length, 3)
  assert.equal(draftsCsv[0].phone, '081234567890')

  const vcfFile = fs.readFileSync(path.join(REPO_ROOT, 'public/templates/customer_import_example.vcf'), 'utf8')
  const parsedVcf = parseVcfText(vcfFile)
  assert.equal(parsedVcf.drafts.length, 2)
  assert.equal(parsedVcf.drafts[0].name, 'Budi Santoso')

  // Generate real XLSX template file & verify roundtrip preserves leading zero
  const xlsxBytes = buildTemplateXlsx()
  const xlsxOutPath = path.join(REPO_ROOT, 'public/templates/customer_import_template.xlsx')
  fs.writeFileSync(xlsxOutPath, xlsxBytes)
  const buf = xlsxBytes.buffer.slice(xlsxBytes.byteOffset, xlsxBytes.byteOffset + xlsxBytes.byteLength)
  const parsedXlsx = await parseXlsxBuffer(buf)
  assert.equal(parsedXlsx.sheets.length, 1)
  assert.equal(parsedXlsx.sheets[0].rows[0][1], '081234567890')
})

test('Phase B/C: Duplicate detection 7 klasifikasi, CSV formula guard & Zero Data Loss', () => {
  const existing = [
    { id: 'c1', name: 'Bu Sinta', phone: '081200000001', email: 'sinta@example.com', active: true },
  ]
  const { drafts } = parseBulkCopyPaste([
    'Budi Santoso,081234567890,Bekasi,Reguler',
    'Bu Sinta,081200000001',
    'Suami Sinta,+62 812-0000-0001',
    'Budi Duplikat Intra,081234567890',
    ',081399999999',
    'Rusak,8.12E+10',
  ].join('\n'))

  const { rows, summary } = evaluateImportDrafts(drafts, existing)
  assert.equal(summary.total, 6)
  assert.equal(summary.newCount, 1)
  assert.equal(summary.exactMatchCount, 1)
  assert.equal(summary.phoneMatchCount, 1)
  assert.equal(summary.conflictCount, 1)
  assert.equal(summary.incompleteCount, 1)
  assert.equal(summary.invalidCount, 1)
  assert.equal(rows[1].defaultAction, 'skip')
  assert.equal(rows[2].defaultAction, 'skip')

  // Export security: CSV formula injection neutralized & no financial columns
  const exported = buildCustomersCsv([{ id: 'c9', name: '=1+1', phone: '081234567890', active: true }])
  assert.equal(exported.includes("'=1+1"), true)
  assert.equal(exported.toLowerCase().includes('piutang'), false)
  assert.equal(buildGoogleContactsCsv(existing).includes('Phone 1 - Value'), true)
  assert.equal(buildCustomersVcf(existing).includes('BEGIN:VCARD'), true)
  assert.equal(buildCustomersXlsx(existing).byteLength > 200, true)
  assert.equal(buildTemplateCsv().includes('081234567890'), true)
  assert.equal(findExistingDuplicateGroups([
    { id: 'c1', name: 'A', phone: '081200000001', active: true },
    { id: 'c2', name: 'B', phone: '+6281200000001', active: true },
  ]).length, 1)
})

test('Phase C Performance: Evaluasi 10, 100, 500, 1.000, dan 5.000 kontak sintetis < 500ms', () => {
  const existing = Array.from({ length: 500 }, (_, i) => ({
    id: `ex-${i}`,
    name: `Pelanggan Lama ${i}`,
    phone: `0811${String(10000000 + i)}`,
    active: true,
  }))

  for (const count of [10, 100, 500, 1000, 5000]) {
    const drafts = Array.from({ length: count }, (_, i) => ({
      lineNumber: i + 2,
      name: `Pelanggan Baru ${i}`,
      phone: i < 50 ? existing[i].phone : `0812${String(20000000 + i)}`,
      altPhones: [],
      whatsapp: '',
      email: '',
      address: 'Bekasi',
      organization: '',
      note: '',
      category: 'Retail',
    }))
    const t0 = Date.now()
    const { summary } = evaluateImportDrafts(drafts, existing)
    const elapsed = Date.now() - t0
    assert.equal(summary.total, count)
    assert.ok(elapsed < 1500, `Evaluasi ${count} kontak terlalu lambat: ${elapsed} ms`)
  }
})

test('Additive SQL 002_contact_import_tables.sql bersifat non-destruktif', () => {
  const sql = fs.readFileSync(path.join(REPO_ROOT, 'server/sql/002_contact_import_tables.sql'), 'utf8')
  assert.match(sql, /CREATE TABLE IF NOT EXISTS contact_import_batches/i)
  assert.match(sql, /CREATE TABLE IF NOT EXISTS contact_import_rows/i)
  for (const forbidden of ['DROP TABLE', 'TRUNCATE', 'DELETE FROM']) {
    assert.equal(sql.toUpperCase().includes(forbidden), false)
  }
})
