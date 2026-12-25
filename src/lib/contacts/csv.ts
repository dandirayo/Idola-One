/**
 * RFC 4180 CSV & Bulk Text Parser + Auto Column Mapper (Google Contacts & Template Indonesia)
 * Mendukung UTF-8, UTF-8 BOM, delimiter koma/semicolon/tab, quoted/multiline values,
 * serta proteksi formula injection saat ekspor.
 */

export type ContactFieldKey =
  | 'name'
  | 'firstName'
  | 'middleName'
  | 'lastName'
  | 'phone'
  | 'phone2'
  | 'whatsapp'
  | 'email'
  | 'address'
  | 'organization'
  | 'note'
  | 'category'
  | 'ignore'

export interface ParsedTable {
  headers: string[]
  rows: string[][]
  delimiter: ',' | ';' | '\t'
  warnings: string[]
}

export const MAX_CSV_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_IMPORT_ROWS = 10_000

/** Deteksi delimiter dominan dari baris pertama (di luar tanda kutip). */
export function detectDelimiter(text: string): ',' | ';' | '\t' {
  const firstLine = text.replace(/^\uFEFF/, '').split(/\r?\n/, 1)[0] ?? ''
  let commas = 0
  let semis = 0
  let tabs = 0
  let inQuotes = false
  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i]
    if (ch === '"') inQuotes = !inQuotes
    else if (!inQuotes) {
      if (ch === ',') commas++
      else if (ch === ';') semis++
      else if (ch === '\t') tabs++
    }
  }
  if (tabs >= commas && tabs >= semis && tabs > 0) return '\t'
  if (semis > commas) return ';'
  return ','
}

/** Parser CSV RFC 4180 tahan multiline dan kutipan ganda (""). */
export function parseCsvText(rawText: string, explicitDelimiter?: ',' | ';' | '\t'): ParsedTable {
  const warnings: string[] = []
  const text = rawText.replace(/^\uFEFF/, '')
  if (!text.trim()) {
    return { headers: [], rows: [], delimiter: ',', warnings: ['File atau teks kosong.'] }
  }

  const delimiter = explicitDelimiter ?? detectDelimiter(text)
  const records: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else {
          inQuotes = false
        }
      } else {
        field += ch
      }
    } else if (ch === '"') {
      inQuotes = true
    } else if (ch === delimiter) {
      row.push(field.trim())
      field = ''
    } else if (ch === '\r' || ch === '\n') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field.trim())
      if (row.some((cell) => cell !== '')) {
        records.push(row)
        if (records.length > MAX_IMPORT_ROWS + 1) {
          warnings.push(`Melebihi batas ${MAX_IMPORT_ROWS.toLocaleString('id-ID')} baris; baris sisanya tidak dimuat.`)
          break
        }
      }
      row = []
      field = ''
    } else {
      field += ch
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim())
    if (row.some((cell) => cell !== '')) records.push(row)
  }

  if (records.length === 0) {
    return { headers: [], rows: [], delimiter, warnings: ['Tidak ditemukan baris data yang valid.'] }
  }

  const headers = records[0]
  const rows = records.slice(1)
  return { headers, rows, delimiter, warnings }
}

const HEADER_RULES: [ContactFieldKey, RegExp][] = [
  ['name', /^(name|full\s*name|nama|nama\s*pelanggan|nama\s*lengkap|customer\s*name|display\s*name)$/i],
  ['firstName', /^(first\s*name|given\s*name|nama\s*depan)$/i],
  ['middleName', /^(middle\s*name|additional\s*name|nama\s*tengah)$/i],
  ['lastName', /^(last\s*name|family\s*name|nama\s*belakang)$/i],
  ['whatsapp', /^(whatsapp|no\.?\s*wa|nomor\s*wa|nomor\s*whatsapp|wa)$/i],
  ['phone', /^(phone\s*1\s*-\s*value|phone|mobile|mobile\s*phone|tel|telepon|no\.?\s*hp|nomor\s*hp|nomor\s*telepon|hp)$/i],
  ['phone2', /^(phone\s*2\s*-\s*value|phone\s*2|secondary\s*phone|hp\s*2|nomor\s*alternatif)$/i],
  ['email', /^(e-?mail\s*1\s*-\s*value|e-?mail|email\s*address|surel)$/i],
  ['address', /^(address\s*1\s*-\s*formatted|address|street\s*address|alamat)$/i],
  ['organization', /^(organization(\s*1\s*-\s*name)?|company|perusahaan|instansi)$/i],
  ['note', /^(notes?|catatan|keterangan)$/i],
  ['category', /^(labels?|group\s*membership|kategori|kategori\s*pelanggan|category|segment)$/i],
]

/** Deteksi mapping kolom otomatis untuk Google Contacts CSV maupun template Excel/CSV. */
export function autoMapColumns(headers: string[]): Record<number, ContactFieldKey> {
  const mapping: Record<number, ContactFieldKey> = {}
  const usedSingle = new Set<ContactFieldKey>()

  headers.forEach((rawHeader, index) => {
    const clean = rawHeader.trim()
    let matched: ContactFieldKey = 'ignore'
    for (const [fieldKey, regex] of HEADER_RULES) {
      if (regex.test(clean)) {
        if (!usedSingle.has(fieldKey) || fieldKey === 'ignore') {
          matched = fieldKey
          usedSingle.add(fieldKey)
        }
        break
      }
    }
    mapping[index] = matched
  })

  return mapping
}

export interface RawContactDraft {
  lineNumber: number
  name: string
  phone: string
  altPhones: string[]
  whatsapp: string
  email: string
  address: string
  organization: string
  note: string
  category: string
}

/** Mengubah baris tabel + mapping kolom menjadi daftar RawContactDraft. */
export function applyColumnMapping(
  rows: string[][],
  mapping: Record<number, ContactFieldKey>,
  startLine = 2,
): RawContactDraft[] {
  return rows.map((row, idx) => {
    const bag: Partial<Record<ContactFieldKey, string>> = {}
    for (const [colIdxStr, fieldKey] of Object.entries(mapping)) {
      if (fieldKey === 'ignore') continue
      const colIdx = Number(colIdxStr)
      const val = (row[colIdx] ?? '').trim()
      if (val && !bag[fieldKey]) bag[fieldKey] = val
    }

    const composedName =
      bag.name ||
      [bag.firstName, bag.middleName, bag.lastName].filter(Boolean).join(' ').trim()

    const altPhones: string[] = []
    if (bag.phone2) altPhones.push(bag.phone2)

    const primaryPhone = bag.phone || bag.whatsapp || bag.phone2 || ''
    const noteParts = [bag.note, bag.organization ? `Instansi: ${bag.organization}` : ''].filter(Boolean)

    return {
      lineNumber: startLine + idx,
      name: composedName,
      phone: primaryPhone,
      altPhones,
      whatsapp: bag.whatsapp || '',
      email: bag.email || '',
      address: bag.address || '',
      organization: bag.organization || '',
      note: noteParts.join(' · '),
      category: (bag.category || '').replace(/\s*:::\s*/g, ', '),
    }
  })
}

/**
 * Parser Copy & Paste Massal (tanpa header):
 * Mendukung "Nama,0812...", "Nama;0812...", "Nama\t0812...", atau nomor saja per baris.
 */
export function parseBulkCopyPaste(rawText: string): { drafts: RawContactDraft[]; delimiter: ',' | ';' | '\t' } {
  const text = rawText.replace(/^\uFEFF/, '')
  const lines = text.split(/\r?\n/)
  const firstNonEmpty = lines.find((l) => l.trim() !== '') ?? ''
  const delimiter = detectDelimiter(firstNonEmpty)
  const drafts: RawContactDraft[] = []

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim()
    if (!line) return
    const parts = line.split(delimiter).map((p) => p.trim().replace(/^"(.*)"$/, '$1'))
    if (parts.length === 1) {
      // Baris hanya 1 kolom: cek apakah itu nomor telepon saja (kandidat review, TIDAK membuat nama fiktif!)
      const looksLikePhone = /^[\d+\s\-().]+$/.test(parts[0])
      drafts.push({
        lineNumber: idx + 1,
        name: looksLikePhone ? '' : parts[0],
        phone: looksLikePhone ? parts[0] : '',
        altPhones: [],
        whatsapp: '',
        email: '',
        address: '',
        organization: '',
        note: '',
        category: '',
      })
      return
    }

    // Jika baris pertama adalah header tabel (mis. "Nama,Nomor HP"), lewati otomatis
    if (
      idx === 0 &&
      /^(nama|name|full\s*name)/i.test(parts[0]) &&
      /(hp|phone|tel|wa|nomor)/i.test(parts[1] ?? '')
    ) {
      return
    }

    drafts.push({
      lineNumber: idx + 1,
      name: parts[0] ?? '',
      phone: parts[1] ?? '',
      altPhones: [],
      whatsapp: '',
      email: parts[4] ?? '',
      address: parts[2] ?? '',
      organization: '',
      note: parts[3] ?? '',
      category: '',
    })
  })

  return { drafts, delimiter }
}

/** Escape nilai CSV sekaligus mencegah CSV Formula Injection (=, +, -, @, tab, CR). */
export function escapeCsvCell(raw: string): string {
  let val = String(raw ?? '')
  // Lindungi dari formula injection di Excel/LibreOffice (kecuali nomor HP +62... tetap diberi kutip aman)
  if (/^[=+\-@\t\r]/.test(val)) {
    val = `'${val}`
  }
  if (/[",\r\n]/.test(val)) {
    return `"${val.replace(/"/g, '""')}"`
  }
  return val
}
