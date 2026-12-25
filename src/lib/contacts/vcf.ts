/**
 * Parser & Exporter vCard / VCF (2.1, 3.0, 4.0)
 * Mendukung: Android Contacts, Samsung Contacts, Google Contacts, iPhone Contacts.
 * - Mendukung single & multi-contact, line folding (RFC 6350), QUOTED-PRINTABLE.
 * - Mengabaikan PHOTO, LOGO, SOUND, KEY, binary, dan URL eksternal demi keamanan & memori.
 */

import type { RawContactDraft } from './csv'

export const MAX_VCF_BYTES = 5 * 1024 * 1024 // 5 MB
export const MAX_VCF_CONTACTS = 10_000

const IGNORED_PROPS = new Set(['PHOTO', 'LOGO', 'SOUND', 'KEY', 'URL', 'X-PHOTO', 'IMPP'])

/** Decode QUOTED-PRINTABLE (umum pada vCard 2.1 Android/Samsung untuk nama berkarakter UTF-8). */
function decodeQuotedPrintable(input: string): string {
  const softUnwrapped = input.replace(/=\r?\n/g, '')
  const bytes: number[] = []
  for (let i = 0; i < softUnwrapped.length; i++) {
    if (softUnwrapped[i] === '=' && /^[0-9A-Fa-f]{2}$/.test(softUnwrapped.slice(i + 1, i + 3))) {
      bytes.push(parseInt(softUnwrapped.slice(i + 1, i + 3), 16))
      i += 2
    } else {
      bytes.push(softUnwrapped.charCodeAt(i))
    }
  }
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(new Uint8Array(bytes))
  } catch {
    return softUnwrapped
  }
}

function unescapeVCardValue(val: string): string {
  return val
    .replace(/\\n/gi, ' ')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\')
    .trim()
}

export interface VcfParseResult {
  drafts: RawContactDraft[]
  warnings: string[]
  skippedBinaryProps: number
}

export function parseVcfText(rawText: string): VcfParseResult {
  const warnings: string[] = []
  if (!rawText || !rawText.trim()) {
    return { drafts: [], warnings: ['File VCF kosong.'], skippedBinaryProps: 0 }
  }

  if (rawText.length > MAX_VCF_BYTES) {
    return {
      drafts: [],
      warnings: [`Ukuran file VCF melebihi batas ${(MAX_VCF_BYTES / (1024 * 1024)).toFixed(0)} MB.`],
      skippedBinaryProps: 0,
    }
  }

  // Unfold RFC line continuations (baris diawali spasi atau tab) + soft line break QUOTED-PRINTABLE (= di akhir baris)
  const rawLines = rawText.replace(/^\uFEFF/, '').split(/\r?\n/)
  const unfolded: { text: string; lineNumber: number }[] = []
  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i]
    if (/^[ \t]/.test(line) && unfolded.length > 0) {
      unfolded[unfolded.length - 1].text += line.slice(1)
    } else if (unfolded.length > 0 && /ENCODING=QUOTED-PRINTABLE/i.test(unfolded[unfolded.length - 1].text) && unfolded[unfolded.length - 1].text.endsWith('=')) {
      unfolded[unfolded.length - 1].text = unfolded[unfolded.length - 1].text.slice(0, -1) + line
    } else {
      unfolded.push({ text: line, lineNumber: i + 1 })
    }
  }

  const drafts: RawContactDraft[] = []
  let skippedBinaryProps = 0
  let inCard = false
  let cardStartLine = 1
  let fn = ''
  let nComposed = ''
  let phones: string[] = []
  let email = ''
  let address = ''
  let org = ''
  let note = ''
  let category = ''

  function flushCard() {
    const name = fn || nComposed
    const primaryPhone = phones[0] ?? ''
    const altPhones = phones.slice(1)
    if (name || primaryPhone || email) {
      drafts.push({
        lineNumber: cardStartLine,
        name,
        phone: primaryPhone,
        altPhones,
        whatsapp: '',
        email,
        address,
        organization: org,
        note: [note, org ? `Instansi: ${org}` : ''].filter(Boolean).join(' · '),
        category,
      })
    }
  }

  for (const { text, lineNumber } of unfolded) {
    const trimmed = text.trim()
    if (!trimmed) continue

    if (/^BEGIN:VCARD$/i.test(trimmed)) {
      inCard = true
      cardStartLine = lineNumber
      fn = ''
      nComposed = ''
      phones = []
      email = ''
      address = ''
      org = ''
      note = ''
      category = ''
      continue
    }

    if (/^END:VCARD$/i.test(trimmed)) {
      if (inCard) {
        flushCard()
        if (drafts.length >= MAX_VCF_CONTACTS) {
          warnings.push(`Batas maksimal ${MAX_VCF_CONTACTS.toLocaleString('id-ID')} kontak per file VCF tercapai.`)
          break
        }
      }
      inCard = false
      continue
    }

    if (!inCard) continue

    const colonIdx = trimmed.indexOf(':')
    if (colonIdx <= 0) continue

    const left = trimmed.slice(0, colonIdx)
    const rawValue = trimmed.slice(colonIdx + 1)
    const parts = left.split(';')
    // Hilangkan group prefix iPhone seperti "item1.TEL" -> "TEL"
    const propName = (parts[0].includes('.') ? parts[0].split('.').pop()! : parts[0]).toUpperCase()
    const params = parts.slice(1).join(';').toUpperCase()

    if (IGNORED_PROPS.has(propName) || params.includes('ENCODING=B') || params.includes('ENCODING=BASE64')) {
      skippedBinaryProps++
      continue
    }

    const decoded = params.includes('QUOTED-PRINTABLE')
      ? decodeQuotedPrintable(rawValue)
      : rawValue
    const value = unescapeVCardValue(decoded)

    if (propName === 'FN' && value) {
      fn = value
    } else if (propName === 'N' && value) {
      // N:Family;Given;Additional;Prefix;Suffix
      const [family = '', given = '', middle = ''] = decoded.split(';').map(unescapeVCardValue)
      nComposed = [given, middle, family].filter(Boolean).join(' ').trim()
    } else if (propName === 'TEL' && value) {
      if (!phones.includes(value)) phones.push(value)
    } else if (propName === 'EMAIL' && value && !email) {
      email = value
    } else if (propName === 'ADR' && value && !address) {
      address = decoded
        .split(';')
        .map(unescapeVCardValue)
        .filter(Boolean)
        .join(', ')
    } else if (propName === 'ORG' && value && !org) {
      org = value.replace(/;+/g, ' ').trim()
    } else if (propName === 'NOTE' && value && !note) {
      note = value
    } else if (propName === 'CATEGORIES' && value && !category) {
      category = value
    }
  }

  if (drafts.length === 0 && warnings.length === 0) {
    warnings.push('Format VCF tidak valid atau tidak ditemukan blok BEGIN:VCARD.')
  }

  return { drafts, warnings, skippedBinaryProps }
}

/** Menghasilkan string vCard 3.0 yang kompatibel Android, iPhone, dan Google Contacts. */
export function buildVcfExport(
  contacts: { name: string; phone: string; email?: string; address?: string; note?: string; category?: string }[],
): string {
  const esc = (v = '') => v.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,')
  return contacts
    .map((c) => {
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${esc(c.name)}`,
        `N:;${esc(c.name)};;;`,
      ]
      if (c.phone) lines.push(`TEL;TYPE=CELL:${esc(c.phone)}`)
      if (c.email) lines.push(`EMAIL;TYPE=INTERNET:${esc(c.email)}`)
      if (c.address) lines.push(`ADR;TYPE=HOME:;;${esc(c.address)};;;;`)
      if (c.category) lines.push(`CATEGORIES:${esc(c.category)}`)
      if (c.note) lines.push(`NOTE:${esc(c.note)}`)
      lines.push('END:VCARD')
      return lines.join('\r\n')
    })
    .join('\r\n')
}
