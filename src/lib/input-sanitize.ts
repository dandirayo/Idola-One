/**
 * Utilitas sanitasi input terpusat untuk Idola One.
 * Mencegah huruf masuk ke field telepon/harga/berat dan mencegah angka masuk ke field nama/jabatan/satuan,
 * baik saat mengetik manual maupun saat paste.
 */

/** Telepon/WhatsApp: hanya digit 0-9 dan opsional '+' di karakter pertama (mis. +62812...). */
export function sanitizePhoneInput(raw: string): string {
  const cleaned = raw.replace(/[^\d+]/g, '')
  if (cleaned.startsWith('+')) {
    return '+' + cleaned.slice(1).replace(/\+/g, '')
  }
  return cleaned.replace(/\+/g, '')
}

/** Harga, nominal (Rp), dan angka bulat positif: hanya digit 0-9. */
export function sanitizeIntegerInput(raw: string): string {
  return raw.replace(/\D/g, '')
}

/** Berat (kg) / jumlah desimal: digit 0-9, maksimal satu pemisah desimal (',' atau '.'), dan opsional '-' di awal. */
export function sanitizeDecimalInput(raw: string, opts?: { allowNegative?: boolean }): string {
  const allowNegative = opts?.allowNegative === true
  let seenSep = false
  let out = ''
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]
    if (ch >= '0' && ch <= '9') {
      out += ch
    } else if (allowNegative && ch === '-' && out.length === 0) {
      out += ch
    } else if ((ch === '.' || ch === ',') && !seenSep) {
      seenSep = true
      out += ch
    }
  }
  return out
}

/** Nama orang, jabatan, satuan, bahan: blokir seluruh digit 0-9, pertahankan huruf & tanda baca wajar. */
export function sanitizeLettersOnlyInput(raw: string): string {
  return raw.replace(/[0-9]/g, '')
}
