/**
 * Advanced Duplicate Detection & Validation Engine (7 Classifications)
 *
 * Klasifikasi:
 * - NEW               : Kontak baru yang valid (default: import)
 * - EXACT_MATCH       : Data identik dengan pelanggan existing (default: skip)
 * - PHONE_MATCH       : Nomor cocok tetapi nama berbeda (default: review / skip sampai dikonfirmasi)
 * - POSSIBLE_DUPLICATE: Nama mirip atau email sama dengan existing (default: review)
 * - CONFLICT          : Duplikat intra-file atau nomor ambigu (default: review)
 * - INVALID           : Nomor tidak valid / formula / scientific notation (default: skip)
 * - INCOMPLETE        : Field wajib (nama atau nomor) kosong (default: skip)
 *
 * TIDAK PERNAH melakukan automatic destructive merge.
 */

import { normalizeContactPhone, splitMultiplePhones, type NormalizedPhoneResult } from './normalize'
import type { RawContactDraft } from './csv'

export type ContactClassification =
  | 'NEW'
  | 'EXACT_MATCH'
  | 'PHONE_MATCH'
  | 'POSSIBLE_DUPLICATE'
  | 'CONFLICT'
  | 'INVALID'
  | 'INCOMPLETE'

export type ImportRowAction =
  | 'import'
  | 'skip'
  | 'fill_missing'
  | 'update_selected'
  | 'create_separate'

export interface ExistingCustomerLike {
  id: string
  name: string
  phone: string
  normalizedPhone?: string
  whatsapp?: string
  email?: string
  address?: string
  note?: string
  category?: string
  altPhones?: string[]
  active: boolean
}

export interface EvaluatedContactRow {
  rowId: string
  lineNumber: number
  draft: RawContactDraft
  phone: NormalizedPhoneResult
  altPhones: NormalizedPhoneResult[]
  classification: ContactClassification
  defaultAction: ImportRowAction
  action: ImportRowAction
  reasons: string[]
  matchedCustomerId?: string
  matchedCustomerName?: string
  matchedCustomerPhone?: string
}

export interface EvaluationSummary {
  total: number
  newCount: number
  exactMatchCount: number
  phoneMatchCount: number
  possibleDuplicateCount: number
  conflictCount: number
  invalidCount: number
  incompleteCount: number
  readyToImportCount: number
}

function normalizeNameKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(bu|ibu|pak|bapak|mbak|mas|kak|dr|h|hj|cs)\b\.?/gi, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function isNameSimilar(a: string, b: string): boolean {
  const na = normalizeNameKey(a)
  const nb = normalizeNameKey(b)
  if (!na || !nb) return false
  if (na === nb) return true
  if (na.length >= 4 && nb.length >= 4 && (na.includes(nb) || nb.includes(na))) return true
  return false
}

export function evaluateImportDrafts(
  drafts: RawContactDraft[],
  existingCustomers: ExistingCustomerLike[],
): { rows: EvaluatedContactRow[]; summary: EvaluationSummary } {
  // Indeks existing customers O(N) untuk lookup cepat (hingga 10.000+ kontak tanpa O(N^2))
  const byPhone = new Map<string, ExistingCustomerLike>()
  const byEmail = new Map<string, ExistingCustomerLike>()
  const byNameKey = new Map<string, ExistingCustomerLike>()

  for (const c of existingCustomers) {
    const phones = [c.normalizedPhone || c.phone, c.whatsapp, ...(c.altPhones ?? [])].filter(Boolean) as string[]
    for (const p of phones) {
      const norm = normalizeContactPhone(p)
      if (norm.canonical && !byPhone.has(norm.canonical)) byPhone.set(norm.canonical, c)
    }
    if (c.email?.trim()) {
      const ek = c.email.trim().toLowerCase()
      if (!byEmail.has(ek)) byEmail.set(ek, c)
    }
    const nk = normalizeNameKey(c.name)
    if (nk && !byNameKey.has(nk)) byNameKey.set(nk, c)
  }

  const seenPhonesInFile = new Map<string, number>()
  const rows: EvaluatedContactRow[] = []

  for (let i = 0; i < drafts.length; i++) {
    const draft = drafts[i]
    const rawPhones = [
      ...splitMultiplePhones(draft.phone),
      ...draft.altPhones.flatMap((p) => splitMultiplePhones(p)),
    ]
    const primaryRaw = rawPhones[0] ?? ''
    const phone = normalizeContactPhone(primaryRaw)
    const altPhones = rawPhones.slice(1).map((p) => normalizeContactPhone(p))

    const cleanName = draft.name.trim()
    const cleanEmail = draft.email.trim().toLowerCase()
    const reasons: string[] = [...phone.warnings]

    let classification: ContactClassification = 'NEW'
    let defaultAction: ImportRowAction = 'import'
    let matched: ExistingCustomerLike | undefined

    // 1. Cek kelengkapan field wajib
    if (!cleanName || !primaryRaw) {
      classification = 'INCOMPLETE'
      defaultAction = 'skip'
      if (!cleanName) reasons.push('Nama pelanggan kosong (tidak dibuatkan nama fiktif otomatis).')
      if (!primaryRaw) reasons.push('Nomor HP kosong.')
    }
    // 2. Cek validitas nomor
    else if (phone.status === 'invalid') {
      classification = 'INVALID'
      defaultAction = 'skip'
    }
    // 3. Cek nomor ambigu
    else if (phone.status === 'ambiguous') {
      classification = 'CONFLICT'
      defaultAction = 'skip'
    }
    // 4. Cek duplikat dengan database existing (by canonical phone)
    else if (phone.canonical && byPhone.has(phone.canonical)) {
      matched = byPhone.get(phone.canonical)!
      if (normalizeNameKey(cleanName) === normalizeNameKey(matched.name)) {
        classification = 'EXACT_MATCH'
        defaultAction = 'skip'
        reasons.push(`Identik dengan pelanggan terdaftar "${matched.name}".`)
      } else {
        classification = 'PHONE_MATCH'
        defaultAction = 'skip'
        reasons.push(`Nomor sudah dipakai oleh "${matched.name}" (bisa jadi keluarga/nomor bersama).`)
      }
    }
    // 5. Cek duplikat intra-file
    else if (phone.canonical && seenPhonesInFile.has(phone.canonical)) {
      const firstLine = seenPhonesInFile.get(phone.canonical)!
      classification = 'CONFLICT'
      defaultAction = 'skip'
      reasons.push(`Nomor duplikat di dalam file yang sama (sudah muncul di baris ${firstLine}).`)
    }
    // 6. Cek email sama atau nama sangat mirip di database existing
    else if (cleanEmail && byEmail.has(cleanEmail)) {
      matched = byEmail.get(cleanEmail)!
      classification = 'POSSIBLE_DUPLICATE'
      defaultAction = 'skip'
      reasons.push(`Email sama dengan pelanggan "${matched.name}".`)
    } else {
      const nk = normalizeNameKey(cleanName)
      const nameHit = nk ? byNameKey.get(nk) : undefined
      if (nameHit && isNameSimilar(cleanName, nameHit.name)) {
        matched = nameHit
        classification = 'POSSIBLE_DUPLICATE'
        defaultAction = 'skip'
        reasons.push(`Nama mirip dengan pelanggan terdaftar "${nameHit.name}" (nomor berbeda).`)
      }
    }

    if (phone.canonical && !seenPhonesInFile.has(phone.canonical)) {
      seenPhonesInFile.set(phone.canonical, draft.lineNumber)
    }

    rows.push({
      rowId: `row-${i + 1}-${draft.lineNumber}`,
      lineNumber: draft.lineNumber,
      draft: { ...draft, name: cleanName },
      phone,
      altPhones,
      classification,
      defaultAction,
      action: defaultAction,
      reasons,
      matchedCustomerId: matched?.id,
      matchedCustomerName: matched?.name,
      matchedCustomerPhone: matched?.phone,
    })
  }

  const summary = summarizeEvaluatedRows(rows)
  return { rows, summary }
}

export function summarizeEvaluatedRows(rows: EvaluatedContactRow[]): EvaluationSummary {
  const s: EvaluationSummary = {
    total: rows.length,
    newCount: 0,
    exactMatchCount: 0,
    phoneMatchCount: 0,
    possibleDuplicateCount: 0,
    conflictCount: 0,
    invalidCount: 0,
    incompleteCount: 0,
    readyToImportCount: 0,
  }
  for (const r of rows) {
    if (r.classification === 'NEW') s.newCount++
    else if (r.classification === 'EXACT_MATCH') s.exactMatchCount++
    else if (r.classification === 'PHONE_MATCH') s.phoneMatchCount++
    else if (r.classification === 'POSSIBLE_DUPLICATE') s.possibleDuplicateCount++
    else if (r.classification === 'CONFLICT') s.conflictCount++
    else if (r.classification === 'INVALID') s.invalidCount++
    else if (r.classification === 'INCOMPLETE') s.incompleteCount++

    if (r.action !== 'skip') s.readyToImportCount++
  }
  return s
}

/** Deteksi kelompok potensi duplikat di antara pelanggan yang sudah ada di database (untuk menu Kelola Duplikat). */
export interface ExistingDuplicateGroup {
  key: string
  reason: 'same_phone' | 'same_email' | 'similar_name'
  label: string
  customers: ExistingCustomerLike[]
}

export function findExistingDuplicateGroups(customers: ExistingCustomerLike[]): ExistingDuplicateGroup[] {
  const groups: ExistingDuplicateGroup[] = []
  const byPhone = new Map<string, ExistingCustomerLike[]>()
  const byEmail = new Map<string, ExistingCustomerLike[]>()
  const byName = new Map<string, ExistingCustomerLike[]>()

  for (const c of customers) {
    const norm = normalizeContactPhone(c.normalizedPhone || c.phone)
    if (norm.canonical) {
      const list = byPhone.get(norm.canonical) ?? []
      list.push(c)
      byPhone.set(norm.canonical, list)
    }
    if (c.email?.trim()) {
      const ek = c.email.trim().toLowerCase()
      const list = byEmail.get(ek) ?? []
      list.push(c)
      byEmail.set(ek, list)
    }
    const nk = normalizeNameKey(c.name)
    if (nk && nk.length >= 4) {
      const list = byName.get(nk) ?? []
      list.push(c)
      byName.set(nk, list)
    }
  }

  for (const [phone, list] of byPhone) {
    if (list.length > 1) groups.push({ key: `phone:${phone}`, reason: 'same_phone', label: `Nomor sama (${phone})`, customers: list })
  }
  for (const [email, list] of byEmail) {
    if (list.length > 1) groups.push({ key: `email:${email}`, reason: 'same_email', label: `Email sama (${email})`, customers: list })
  }
  for (const [nk, list] of byName) {
    if (list.length > 1) {
      // Hindari duplikasi grup yang sudah tertangkap di same_phone
      const ids = list.map((c) => c.id).sort().join(',')
      const already = groups.some((g) => g.customers.map((c) => c.id).sort().join(',') === ids)
      if (!already) groups.push({ key: `name:${nk}`, reason: 'similar_name', label: `Nama mirip ("${list[0].name}")`, customers: list })
    }
  }
  return groups
}
