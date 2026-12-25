import { describe, expect, it } from 'vitest'
import {
  sanitizeDecimalInput,
  sanitizeIntegerInput,
  sanitizeLettersOnlyInput,
  sanitizePhoneInput,
} from './input-sanitize'

describe('input-sanitize', () => {
  it('sanitizePhoneInput hanya izinkan digit dan + di paling depan', () => {
    expect(sanitizePhoneInput('0812-3456-7890')).toBe('081234567890')
    expect(sanitizePhoneInput('+62 812-abc-345+9')).toBe('+628123459')
    expect(sanitizePhoneInput('abc+62812')).toBe('+62812')
    expect(sanitizePhoneInput('0812+345')).toBe('0812345')
    expect(sanitizePhoneInput('halo dunia')).toBe('')
  })

  it('sanitizeIntegerInput membuang huruf, spasi, dan simbol dari harga/nominal', () => {
    expect(sanitizeIntegerInput('Rp 25.000abc')).toBe('25000')
    expect(sanitizeIntegerInput('-15000')).toBe('15000')
    expect(sanitizeIntegerInput('abc')).toBe('')
    expect(sanitizeIntegerInput('50000')).toBe('50000')
  })

  it('sanitizeDecimalInput hanya izinkan digit dan maksimal satu pemisah desimal', () => {
    expect(sanitizeDecimalInput('3,5 kg')).toBe('3,5')
    expect(sanitizeDecimalInput('3.5.2,8')).toBe('3.528')
    expect(sanitizeDecimalInput('abc12,4def')).toBe('12,4')
    expect(sanitizeDecimalInput('-2,5 kg')).toBe('2,5')
    expect(sanitizeDecimalInput('-2,5 kg', { allowNegative: true })).toBe('-2,5')
    expect(sanitizeDecimalInput('kg')).toBe('')
  })

  it('sanitizeLettersOnlyInput memblokir angka dan mempertahankan huruf serta tanda baca nama', () => {
    expect(sanitizeLettersOnlyInput('Budi123 Santoso 45')).toBe('Budi Santoso ')
    expect(sanitizeLettersOnlyInput("Dr. Siti A'isyah-Putri")).toBe("Dr. Siti A'isyah-Putri")
    expect(sanitizeLettersOnlyInput('123456')).toBe('')
    expect(sanitizeLettersOnlyInput('ml / liter')).toBe('ml / liter')
  })
})
