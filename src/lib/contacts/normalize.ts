/**
 * Phase C — Reusable Phone Normalization Engine (Indonesia Default + International Safe)
 *
 * Aturan inti:
 * - Default region: Indonesia (+62).
 * - Canonical format: +6281234567890 (E.164).
 * - Nomor internasional berawalan '+' non-Indonesia TIDAK diubah paksa menjadi +62.
 * - Nomor asli (original) selalu dipertahankan; tidak pernah dihapus secara diam-diam.
 * - Mendeteksi scientific notation (mis. 8.12E+10 dari Excel), angka nol depan hilang,
 *   formula Excel (=...), panjang tidak valid, dan input ambigu.
 */

export type PhoneStatus = 'valid' | 'ambiguous' | 'invalid' | 'empty'

export interface NormalizedPhoneResult {
  original: string
  /** Canonical E.164 (contoh: +6281234567890) atau null jika tidak valid. */
  canonical: string | null
  /** Format lokal/kompatibel store existing (contoh: 081234567890 untuk ID, atau +cc... untuk internasional). */
  display: string
  /** Format angka untuk link WhatsApp (contoh: 6281234567890) atau null. */
  whatsapp: string | null
  country: 'ID' | 'INTL' | 'UNKNOWN'
  status: PhoneStatus
  warnings: string[]
}

const SCIENTIFIC_RE = /^\s*\d+(?:[.,]\d+)?e[+-]?\d+\s*$/i
const FORMULA_PREFIX_RE = /^\s*[=+\-@]/

/**
 * Memecah string yang mungkin berisi beberapa nomor (mis. dari Google Contacts "0812... ::: 0813..." atau "/").
 */
export function splitMultiplePhones(raw: string): string[] {
  if (!raw || !raw.trim()) return []
  return raw
    .split(/\s*(?::::|[|;\/])\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/**
 * Menormalisasi satu nomor telepon tanpa mengubah data asli secara destruktif.
 */
export function normalizeContactPhone(rawInput: string, defaultCountry: 'ID' = 'ID'): NormalizedPhoneResult {
  const original = String(rawInput ?? '').trim()
  if (!original) {
    return {
      original: '',
      canonical: null,
      display: '',
      whatsapp: null,
      country: 'UNKNOWN',
      status: 'empty',
      warnings: [],
    }
  }

  const warnings: string[] = []

  // Deteksi formula Excel berbahaya (=SUM..., @..., dll.) — pengecualian '+62' yang sah sebagai kode negara
  if (/^\s*[=@]/.test(original) || (/^\s*-/.test(original) && !/^-\s*\d/.test(original))) {
    return {
      original,
      canonical: null,
      display: original,
      whatsapp: null,
      country: 'UNKNOWN',
      status: 'invalid',
      warnings: ['Nilai menyerupai formula spreadsheet dan ditolak demi keamanan.'],
    }
  }

  // Deteksi scientific notation (mis. 8.12346E+10 dari Excel yang mengubah nomor jadi angka)
  if (SCIENTIFIC_RE.test(original)) {
    return {
      original,
      canonical: null,
      display: original,
      whatsapp: null,
      country: 'UNKNOWN',
      status: 'invalid',
      warnings: ['Format scientific notation (Excel) terdeteksi. Format kolom nomor HP sebagai Text di Excel.'],
    }
  }

  // Tolak jika mengandung huruf alfabet (selain ext/x opsional yang ditandai ambigu)
  if (/[a-zA-Z]/.test(original)) {
    return {
      original,
      canonical: null,
      display: original,
      whatsapp: null,
      country: 'UNKNOWN',
      status: 'invalid',
      warnings: ['Nomor telepon mengandung huruf.'],
    }
  }

  const hasPlus = original.startsWith('+')
  const digits = original.replace(/\D/g, '')

  if (!digits) {
    return {
      original,
      canonical: null,
      display: original,
      whatsapp: null,
      country: 'UNKNOWN',
      status: 'invalid',
      warnings: ['Tidak ditemukan digit angka pada nomor telepon.'],
    }
  }

  // Cek panjang E.164 minimum/maksimum
  if (digits.length < 8) {
    return {
      original,
      canonical: null,
      display: original,
      whatsapp: null,
      country: 'UNKNOWN',
      status: 'invalid',
      warnings: [`Nomor terlalu pendek (${digits.length} digit, minimal 8–9 digit).`],
    }
  }

  if (digits.length > 15) {
    return {
      original,
      canonical: null,
      display: original,
      whatsapp: null,
      country: 'UNKNOWN',
      status: 'invalid',
      warnings: [`Nomor terlalu panjang (${digits.length} digit, maksimal 15 digit E.164).`],
    }
  }

  // 1. Internasional eksplisit berawalan '+'
  if (hasPlus) {
    if (digits.startsWith('62')) {
      const rest = digits.slice(2)
      // Tangani kesalahan umum +620812... -> +62812...
      const fixedRest = rest.startsWith('0') ? rest.slice(1) : rest
      if (rest.startsWith('0')) {
        warnings.push('Angka 0 setelah +62 dirapikan otomatis.')
      }
      if (fixedRest.length < 8 || fixedRest.length > 13) {
        return {
          original,
          canonical: null,
          display: original,
          whatsapp: null,
          country: 'ID',
          status: 'ambiguous',
          warnings: [...warnings, 'Panjang nomor Indonesia di luar rentang wajar (9–14 digit).'],
        }
      }
      const canonical = `+62${fixedRest}`
      return {
        original,
        canonical,
        display: `0${fixedRest}`,
        whatsapp: `62${fixedRest}`,
        country: 'ID',
        status: 'valid',
        warnings,
      }
    }

    // Nomor internasional non-Indonesia (contoh: +60, +65, +1, +44) — JANGAN diubah ke +62!
    const canonical = `+${digits}`
    return {
      original,
      canonical,
      display: canonical,
      whatsapp: digits,
      country: 'INTL',
      status: 'valid',
      warnings,
    }
  }

  // 2. Tanpa '+' — awalan 00 (internasional)
  if (digits.startsWith('00') && digits.length >= 10) {
    const intlDigits = digits.slice(2)
    if (intlDigits.startsWith('62')) {
      const rest = intlDigits.slice(2)
      return {
        original,
        canonical: `+62${rest}`,
        display: `0${rest}`,
        whatsapp: `62${rest}`,
        country: 'ID',
        status: 'valid',
        warnings,
      }
    }
    return {
      original,
      canonical: `+${intlDigits}`,
      display: `+${intlDigits}`,
      whatsapp: intlDigits,
      country: 'INTL',
      status: 'valid',
      warnings,
    }
  }

  // 3. Default region Indonesia
  if (defaultCountry === 'ID') {
    // Format 08... (HP) atau 021.../022... (landline)
    if (digits.startsWith('0')) {
      const rest = digits.slice(1)
      if (digits.length < 9 || digits.length > 14) {
        return {
          original,
          canonical: `+62${rest}`,
          display: digits,
          whatsapp: `62${rest}`,
          country: 'ID',
          status: 'ambiguous',
          warnings: [`Panjang nomor lokal (${digits.length} digit) perlu diperiksa.`],
        }
      }
      return {
        original,
        canonical: `+62${rest}`,
        display: digits,
        whatsapp: `62${rest}`,
        country: 'ID',
        status: 'valid',
        warnings,
      }
    }

    // Format 628... / 6221...
    if (digits.startsWith('62') && digits.length >= 10) {
      const rest = digits.slice(2)
      const fixedRest = rest.startsWith('0') ? rest.slice(1) : rest
      if (rest.startsWith('0')) warnings.push('Angka 0 setelah 62 dirapikan otomatis.')
      return {
        original,
        canonical: `+62${fixedRest}`,
        display: `0${fixedRest}`,
        whatsapp: `62${fixedRest}`,
        country: 'ID',
        status: 'valid',
        warnings,
      }
    }

    // Kehilangan angka 0 di depan khas Excel: 81234567890 (diawali '8', 9-12 digit)
    if (digits.startsWith('8') && digits.length >= 9 && digits.length <= 12) {
      warnings.push('Nomor kehilangan angka 0 di depan (khas Excel) dan dinormalisasi ke +62.')
      return {
        original,
        canonical: `+62${digits}`,
        display: `0${digits}`,
        whatsapp: `62${digits}`,
        country: 'ID',
        status: 'ambiguous',
        warnings,
      }
    }
  }

  // Nomor tidak dikenali polanya (ambigu — masuk review)
  return {
    original,
    canonical: null,
    display: original,
    whatsapp: null,
    country: 'UNKNOWN',
    status: 'ambiguous',
    warnings: ['Format kode negara tidak jelas (ambigu). Tambahkan awalan 0 atau +kode negara.'],
  }
}

/** Cek apakah teks mengandung awalan formula spreadsheet yang perlu dinetralkan saat export CSV. */
export function hasFormulaPrefix(value: string): boolean {
  return FORMULA_PREFIX_RE.test(value)
}
