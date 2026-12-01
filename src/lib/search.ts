// Pencarian kata kunci untuk layanan dan pelanggan. Aturan mengikuti aplikasi Android:
// huruf kecil, spasi dirapatkan, dan "cuci lipat" dianggap "cuci kering lipat".
// Tambahannya: semua kata kunci cukup ada di mana saja ("jas setrika" menemukan
// "Jas Cuci Setrika"), dan nomor HP 0812 / 62812 / +62812 dianggap sama.

import { normalizePhone } from '@/lib/orders'

/** Sinonim dari aplikasi lama. Express dan Kilat sengaja tidak disamakan: kecepatannya beda. */
const SYNONYMS: [RegExp, string][] = [[/\bcuci lipat\b/g, 'cuci kering lipat']]

export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9²]+/g, ' ')
    .trim()
}

export function keywords(query: string): string[] {
  // Angka yang dipisah spasi (nomor HP "+62 812 3456") digabung jadi satu kata kunci.
  let q = normalize(query).replace(/(\d) (?=\d)/g, '$1')
  for (const [pattern, replacement] of SYNONYMS) q = q.replace(pattern, replacement)
  return q.split(' ').filter(Boolean)
}

/**
 * Benar bila setiap kata kunci ada di salah satu kolom teks, atau (untuk angka minimal
 * 3 digit) di salah satu nomor HP setelah dinormalkan ke format 62.
 */
export function matches(query: string, fields: (string | undefined)[], phones: string[] = []): boolean {
  const words = keywords(query)
  if (words.length === 0) return true
  const hay = ` ${normalize(fields.filter(Boolean).join(' '))} `
  const phoneDigits = phones.map((p) => normalizePhone(p))
  return words.every((w) => {
    if (hay.includes(w)) return true
    if (/^\d{3,}$/.test(w)) {
      const needle = w.startsWith('0') || w.startsWith('62') ? normalizePhone(w) : w
      return phoneDigits.some((p) => p.includes(needle))
    }
    return false
  })
}

export interface SimilarServiceInput {
  id: string
  name: string
  unit: string
  price: number
  active: boolean
  category?: string
}

export interface SimilarServiceMatch<T extends SimilarServiceInput = SimilarServiceInput> {
  service: T
  /** Nama persis sama setelah dinormalkan (termasuk beda spasi/tanda baca). */
  exact: boolean
  score: number
}

/** Jarak Levenshtein berbatas (early exit) untuk mendeteksi salah ketik ringan. */
function editDistanceWithin(a: string, b: string, maxDist: number): number {
  if (Math.abs(a.length - b.length) > maxDist) return maxDist + 1
  const prev = Array.from({ length: b.length + 1 }, (_, j) => j)
  const curr = Array.from({ length: b.length + 1 }, () => 0)
  for (let i = 1; i <= a.length; i++) {
    curr[0] = i
    let rowMin = curr[0]
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
      if (curr[j] < rowMin) rowMin = curr[j]
    }
    if (rowMin > maxDist) return maxDist + 1
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j]
  }
  return prev[b.length]
}

function wordSimilarity(qWord: string, sWord: string): number {
  if (qWord === sWord) return 1
  if (qWord.length >= 3 && sWord.length >= 3) {
    if (sWord.startsWith(qWord) || qWord.startsWith(sWord)) return 0.85
    if (qWord.length >= 4 && (sWord.includes(qWord) || qWord.includes(sWord))) return 0.75
  }
  if (qWord.length >= 4 && sWord.length >= 4) {
    const maxDist = Math.min(qWord.length, sWord.length) >= 7 ? 2 : 1
    const dist = editDistanceWithin(qWord, sWord, maxDist)
    if (dist <= maxDist) return dist === 1 ? 0.75 : 0.65
  }
  return 0
}

/**
 * Mencari layanan yang sudah ada atau mirip dengan nama yang diketik,
 * untuk notifikasi "Maksudmu ini?" saat tambah cepat layanan.
 */
export function findSimilarServices<T extends SimilarServiceInput>(
  query: string,
  services: readonly T[],
  limit = 4,
): SimilarServiceMatch<T>[] {
  const normQuery = normalize(query)
  if (normQuery.length < 2) return []
  const qWords = keywords(query)
  if (qWords.length === 0) return []
  const compactQuery = normQuery.replace(/\s+/g, '')

  const scored: SimilarServiceMatch<T>[] = []

  for (const service of services) {
    const normName = normalize(service.name)
    if (!normName) continue
    const compactName = normName.replace(/\s+/g, '')

    const exact = normName === normQuery || (compactQuery.length >= 4 && compactName === compactQuery)
    if (exact) {
      scored.push({ service, exact: true, score: 1000 + (service.active ? 10 : 0) })
      continue
    }

    const sWords = keywords(service.name)
    if (sWords.length === 0) continue

    let sumBest = 0
    let matchedCount = 0
    for (const qw of qWords) {
      let best = 0
      for (const sw of sWords) {
        const sim = wordSimilarity(qw, sw)
        if (sim > best) best = sim
      }
      if (best > 0) {
        matchedCount += 1
        sumBest += best
      }
    }

    const shorterLen = Math.min(compactQuery.length, compactName.length)
    const compactContains =
      shorterLen >= 4 && (compactName.includes(compactQuery) || compactQuery.includes(compactName))

    const coverage = matchedCount / qWords.length
    const avgSim = sumBest / qWords.length

    if (!compactContains && (matchedCount === 0 || coverage < 0.5)) continue

    let score = avgSim * 100 + (matchedCount / Math.max(qWords.length, sWords.length)) * 30
    if (matchedCount === qWords.length) score += 25
    if (compactContains) score += 20
    if (service.active) score += 5

    scored.push({ service, exact: false, score })
  }

  return scored
    .sort((a, b) => {
      if (a.exact !== b.exact) return a.exact ? -1 : 1
      if (a.service.active !== b.service.active) return a.service.active ? -1 : 1
      if (b.score !== a.score) return b.score - a.score
      return a.service.name.length - b.service.name.length
    })
    .slice(0, limit)
}
