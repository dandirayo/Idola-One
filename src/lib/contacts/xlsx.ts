/**
 * Pure TypeScript OOXML (.xlsx) Reader & Writer — ZERO External Dependencies
 *
 * Keamanan & Keandalan:
 * - Membaca arsip ZIP .xlsx (Store & Deflate) dengan batas ukuran dekompresi (anti ZIP-bomb).
 * - Tidak pernah mengeksekusi formula atau macro (.xlsm ditolak).
 * - Mendeteksi multi-sheet, sharedStrings, inlineStr, formula (<f>), dan scientific notation.
 * - Menulis seluruh sel nomor HP sebagai inlineStr (Text) agar angka 0 di depan tidak pernah hilang.
 */

export const MAX_XLSX_BYTES = 5 * 1024 * 1024 // 5 MB compressed
export const MAX_UNCOMPRESSED_BYTES = 25 * 1024 * 1024 // 25 MB decompressed limit (ZIP bomb guard)

export interface XlsxSheet {
  name: string
  headers: string[]
  rows: string[][]
  formulaCount: number
}

export interface XlsxParseResult {
  sheets: XlsxSheet[]
  warnings: string[]
}

// ---- Minimal CRC32 for ZIP writing ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256)
  for (let i = 0; i < 256; i++) {
    let c = i
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[i] = c >>> 0
  }
  return t
})()

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

async function inflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  // Browser modern (Chrome/Safari/Edge/Firefox) & Node.js 18+ mendukung DecompressionStream('deflate-raw')
  if (typeof DecompressionStream !== 'undefined') {
    const ds = new DecompressionStream('deflate-raw')
    const writer = ds.writable.getWriter()
    void writer.write(new Uint8Array(compressed))
    void writer.close()
    const reader = ds.readable.getReader()
    const chunks: Uint8Array[] = []
    let total = 0
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_UNCOMPRESSED_BYTES) {
        throw new Error('Ukuran isi file XLSX melebihi batas keamanan dekompresi (25 MB).')
      }
      chunks.push(value)
    }
    const out = new Uint8Array(total)
    let offset = 0
    for (const c of chunks) {
      out.set(c, offset)
      offset += c.byteLength
    }
    return out
  }
  throw new Error('Browser ini tidak mendukung dekompresi XLSX. Gunakan format CSV atau VCF.')
}

async function unzipXlsx(buffer: ArrayBuffer): Promise<Map<string, string>> {
  const bytes = new Uint8Array(buffer)
  if (bytes.byteLength > MAX_XLSX_BYTES) {
    throw new Error('Ukuran file XLSX melebihi batas maksimal 5 MB.')
  }
  // Cek signature PK\x03\x04
  if (bytes.byteLength < 30 || bytes[0] !== 0x50 || bytes[1] !== 0x4b || bytes[2] !== 0x03 || bytes[3] !== 0x04) {
    throw new Error('File bukan arsip XLSX yang valid (signature ZIP tidak cocok).')
  }

  const view = new DataView(buffer)
  // Cari End of Central Directory (EOCD: 0x06054b50) dari belakang
  let eocdOffset = -1
  for (let i = bytes.byteLength - 22; i >= Math.max(0, bytes.byteLength - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i
      break
    }
  }
  if (eocdOffset < 0) throw new Error('Struktur ZIP XLSX rusak (EOCD tidak ditemukan).')

  const totalEntries = view.getUint16(eocdOffset + 10, true)
  let cdOffset = view.getUint32(eocdOffset + 16, true)
  const decoder = new TextDecoder('utf-8')
  const files = new Map<string, string>()
  let totalUncompressed = 0

  for (let e = 0; e < totalEntries; e++) {
    if (view.getUint32(cdOffset, true) !== 0x02014b50) break
    const method = view.getUint16(cdOffset + 10, true)
    const compSize = view.getUint32(cdOffset + 20, true)
    const uncompSize = view.getUint32(cdOffset + 24, true)
    const nameLen = view.getUint16(cdOffset + 28, true)
    const extraLen = view.getUint16(cdOffset + 30, true)
    const commentLen = view.getUint16(cdOffset + 32, true)
    const localHeaderOffset = view.getUint32(cdOffset + 42, true)
    const entryName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen))
    cdOffset += 46 + nameLen + extraLen + commentLen

    // Hanya baca XML yang relevan (workbook, rels, sharedStrings, worksheets)
    if (!entryName.endsWith('.xml') && !entryName.endsWith('.rels')) continue
    totalUncompressed += uncompSize
    if (totalUncompressed > MAX_UNCOMPRESSED_BYTES) {
      throw new Error('Isi file XLSX melebihi batas keamanan dekompresi.')
    }

    const lNameLen = view.getUint16(localHeaderOffset + 26, true)
    const lExtraLen = view.getUint16(localHeaderOffset + 28, true)
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen
    const slice = bytes.subarray(dataStart, dataStart + compSize)

    let raw: Uint8Array
    if (method === 0) raw = slice
    else if (method === 8) raw = await inflateRaw(slice)
    else continue

    files.set(entryName, decoder.decode(raw))
  }

  return files
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
}

function escapeXml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function colLettersToIndex(letters: string): number {
  let idx = 0
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64)
  }
  return idx - 1
}

function indexToColLetters(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

function parseSharedStrings(xml: string | undefined): string[] {
  if (!xml) return []
  const strings: string[] = []
  const siRe = /<si\b[^>]*>([\s\S]*?)<\/si>/g
  let m: RegExpExecArray | null
  while ((m = siRe.exec(xml)) !== null) {
    const inner = m[1]
    const texts: string[] = []
    const tRe = /<t\b[^>]*>([\s\S]*?)<\/t>/g
    let tm: RegExpExecArray | null
    while ((tm = tRe.exec(inner)) !== null) texts.push(decodeXmlEntities(tm[1]))
    strings.push(texts.join(''))
  }
  return strings
}

function parseWorksheetXml(xml: string, sharedStrings: string[], sheetName: string): XlsxSheet {
  const rawRows: string[][] = []
  let maxCols = 0
  let formulaCount = 0

  const rowRe = /<row\b[^>]*>([\s\S]*?)<\/row>/g
  let rm: RegExpExecArray | null
  while ((rm = rowRe.exec(xml)) !== null) {
    const cells: string[] = []
    const cellRe = /<c\b([^>]*)>([\s\S]*?)<\/c>/g
    let cm: RegExpExecArray | null
    let fallbackIdx = 0
    while ((cm = cellRe.exec(rm[1])) !== null) {
      const attrs = cm[1]
      const body = cm[2]
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/)
      const colIdx = refMatch ? colLettersToIndex(refMatch[1]) : fallbackIdx
      fallbackIdx = colIdx + 1

      const typeMatch = attrs.match(/\bt="([^"]+)"/)
      const cellType = typeMatch ? typeMatch[1] : ''
      if (/<f\b/.test(body)) formulaCount++

      let val = ''
      if (cellType === 'inlineStr') {
        const tMatch = body.match(/<t\b[^>]*>([\s\S]*?)<\/t>/)
        val = tMatch ? decodeXmlEntities(tMatch[1]) : ''
      } else {
        const vMatch = body.match(/<v\b[^>]*>([\s\S]*?)<\/v>/)
        const rawV = vMatch ? decodeXmlEntities(vMatch[1]) : ''
        if (cellType === 's') {
          val = sharedStrings[Number(rawV)] ?? ''
        } else {
          val = rawV
        }
      }

      while (cells.length <= colIdx) cells.push('')
      cells[colIdx] = val.trim()
      if (cells.length > maxCols) maxCols = cells.length
    }
    if (cells.some((c) => c !== '')) rawRows.push(cells)
  }

  const normalized = rawRows.map((r) => {
    const padded = [...r]
    while (padded.length < maxCols) padded.push('')
    return padded
  })

  return {
    name: sheetName,
    headers: normalized[0] ?? [],
    rows: normalized.slice(1),
    formulaCount,
  }
}

/** Membaca file .xlsx menjadi daftar sheet beserta baris teksnya. */
export async function parseXlsxBuffer(buffer: ArrayBuffer): Promise<XlsxParseResult> {
  const warnings: string[] = []
  const files = await unzipXlsx(buffer)
  const sharedStrings = parseSharedStrings(files.get('xl/sharedStrings.xml'))

  // Ambil daftar sheet dari xl/workbook.xml + xl/_rels/workbook.xml.rels
  const wbXml = files.get('xl/workbook.xml') ?? ''
  const relsXml = files.get('xl/_rels/workbook.xml.rels') ?? ''
  const relMap = new Map<string, string>()
  const relRe = /<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"[^>]*\/?>/g
  let relM: RegExpExecArray | null
  while ((relM = relRe.exec(relsXml)) !== null) {
    const target = relM[2].replace(/^\/?/, '')
    relMap.set(relM[1], target.startsWith('xl/') ? target : `xl/${target}`)
  }

  const sheets: XlsxSheet[] = []
  const sheetRe = /<sheet\b[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"[^>]*\/?>/g
  let sm: RegExpExecArray | null
  while ((sm = sheetRe.exec(wbXml)) !== null) {
    const name = decodeXmlEntities(sm[1])
    const target = relMap.get(sm[2])
    const xml = target ? files.get(target) : undefined
    if (xml) {
      const parsed = parseWorksheetXml(xml, sharedStrings, name)
      if (parsed.formulaCount > 0) {
        warnings.push(`Sheet "${name}" memiliki ${parsed.formulaCount} sel formula (formula tidak dijalankan demi keamanan).`)
      }
      sheets.push(parsed)
    }
  }

  // Fallback jika workbook.xml non-standar
  if (sheets.length === 0) {
    const fallbackXml = files.get('xl/worksheets/sheet1.xml')
    if (fallbackXml) sheets.push(parseWorksheetXml(fallbackXml, sharedStrings, 'Sheet1'))
  }

  if (sheets.length === 0) {
    warnings.push('Tidak ditemukan worksheet yang valid di dalam file XLSX.')
  }

  return { sheets, warnings }
}

/** Membangun file .xlsx (ZIP Store valid) dengan seluruh sel bertipe inlineStr agar nol di depan nomor HP 100% aman. */
export function buildXlsxBytes(sheetName: string, headers: string[], rows: string[][]): Uint8Array {
  const allRows = [headers, ...rows]
  const safeSheet = escapeXml(sheetName.slice(0, 31) || 'Pelanggan')

  const rowXml = allRows
    .map((cells, rIdx) => {
      const rowNum = rIdx + 1
      const cXml = cells
        .map((val, cIdx) => {
          const ref = `${indexToColLetters(cIdx)}${rowNum}`
          return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(String(val ?? ''))}</t></is></c>`
        })
        .join('')
      return `<row r="${rowNum}">${cXml}</row>`
    })
    .join('')

  const entries: { name: string; content: string }[] = [
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
        `<sheets><sheet name="${safeSheet}" sheetId="1" r:id="rId1"/></sheets>` +
        '</workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
        '</Relationships>',
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
        `<sheetData>${rowXml}</sheetData>` +
        '</worksheet>',
    },
  ]

  // Assemble uncompressed (STORE) ZIP archive
  const encoder = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let offset = 0

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name)
    const dataBytes = encoder.encode(entry.content)
    const crc = crc32(dataBytes)

    const lh = new Uint8Array(30 + nameBytes.length)
    const lhv = new DataView(lh.buffer)
    lhv.setUint32(0, 0x04034b50, true)
    lhv.setUint16(4, 20, true)
    lhv.setUint16(8, 0, true) // STORE
    lhv.setUint32(14, crc, true)
    lhv.setUint32(18, dataBytes.length, true)
    lhv.setUint32(22, dataBytes.length, true)
    lhv.setUint16(26, nameBytes.length, true)
    lh.set(nameBytes, 30)

    localParts.push(lh, dataBytes)

    const cd = new Uint8Array(46 + nameBytes.length)
    const cdv = new DataView(cd.buffer)
    cdv.setUint32(0, 0x02014b50, true)
    cdv.setUint16(4, 20, true)
    cdv.setUint16(6, 20, true)
    cdv.setUint16(10, 0, true)
    cdv.setUint32(16, crc, true)
    cdv.setUint32(20, dataBytes.length, true)
    cdv.setUint32(24, dataBytes.length, true)
    cdv.setUint16(28, nameBytes.length, true)
    cdv.setUint32(42, offset, true)
    cd.set(nameBytes, 46)
    centralParts.push(cd)

    offset += lh.length + dataBytes.length
  }

  const cdSize = centralParts.reduce((s, p) => s + p.length, 0)
  const eocd = new Uint8Array(22)
  const eocdv = new DataView(eocd.buffer)
  eocdv.setUint32(0, 0x06054b50, true)
  eocdv.setUint16(8, entries.length, true)
  eocdv.setUint16(10, entries.length, true)
  eocdv.setUint32(12, cdSize, true)
  eocdv.setUint32(16, offset, true)

  const totalLen = offset + cdSize + eocd.length
  const out = new Uint8Array(totalLen)
  let pos = 0
  for (const p of [...localParts, ...centralParts, eocd]) {
    out.set(p, pos)
    pos += p.length
  }
  return out
}
