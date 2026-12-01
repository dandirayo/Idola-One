import { describe, expect, it } from 'vitest'
import { catalogServices } from '@/data/seed-services'
import { findSimilarServices, keywords, matches, normalize } from './search'

const findServices = (q: string) => catalogServices.filter((s) => matches(q, [s.name, s.category, s.unit])).map((s) => s.name)

describe('normalize dan keywords', () => {
  it('huruf kecil, tanda baca jadi spasi, spasi dirapatkan', () => {
    expect(normalize('  Bed-Cover   (Besar) ')).toBe('bed cover besar')
  })
  it('"cuci lipat" dianggap "cuci kering lipat"', () => {
    expect(keywords('Cuci Lipat express')).toEqual(['cuci', 'kering', 'lipat', 'express'])
  })
})

describe('cari layanan', () => {
  it('semua kata kunci cukup ada di mana saja', () => {
    expect(findServices('jas setrika')).toContain('Jas Cuci Setrika')
  })
  it('sinonim cuci lipat menemukan Cuci Kering Lipat', () => {
    const found = findServices('cuci lipat')
    expect(found).toContain('Cuci Kering Lipat Reguler')
    expect(found.every((n) => /kering lipat/i.test(n))).toBe(true)
  })
  it('Express dan Kilat dibedakan', () => {
    expect(findServices('cuci setrika kilat')).toEqual(['Cuci Setrika Kilat'])
  })
  it('bisa mencari lewat kategori', () => {
    expect(findServices('boneka').length).toBeGreaterThan(1)
  })
  it('kata kosong cocok dengan semua', () => {
    expect(matches('  ', ['apa saja'])).toBe(true)
  })
})

describe('cari pelanggan lewat nomor', () => {
  const phone = '0812-3456-7890'
  it('0812, 62812, +62812 dianggap sama', () => {
    expect(matches('08123456', ['Bu Sinta'], [phone])).toBe(true)
    expect(matches('628123456', ['Bu Sinta'], [phone])).toBe(true)
    expect(matches('+62 812 3456', ['Bu Sinta'], [phone])).toBe(true)
  })
  it('potongan di tengah nomor juga cocok', () => {
    expect(matches('7890', ['Bu Sinta'], [phone])).toBe(true)
  })
  it('nama dan nomor bisa digabung', () => {
    expect(matches('sinta 0812', ['Bu Sinta'], [phone])).toBe(true)
    expect(matches('budi 0812', ['Bu Sinta'], [phone])).toBe(false)
  })
})

describe('deteksi layanan mirip (maksudmu ini?)', () => {
  it('mendeteksi nama persis sama meski beda huruf besar atau spasi', () => {
    const res = findSimilarServices('  jas cuci   setrika ', catalogServices)
    expect(res[0]?.service.name).toBe('Jas Cuci Setrika')
    expect(res[0]?.exact).toBe(true)
  })

  it('mendeteksi nama yang digabung tanpa spasi seperti bedcover besar', () => {
    const res = findSimilarServices('Bedcover Besar', catalogServices)
    expect(res[0]?.service.name).toBe('Bed Cover Besar')
    expect(res[0]?.exact).toBe(true)
  })

  it('mendeteksi urutan kata berbeda dan sinonim', () => {
    const res = findSimilarServices('setrika jas', catalogServices)
    const names = res.map((r) => r.service.name)
    expect(names).toContain('Jas Setrika Saja')
    expect(names).toContain('Jas Cuci Setrika')
    expect(res.every((r) => !r.exact)).toBe(true)
  })

  it('mendeteksi salah ketik ringan (typo)', () => {
    const res = findSimilarServices('sepatuu', catalogServices)
    expect(res.some((r) => r.service.name.startsWith('Sepatu'))).toBe(true)
  })

  it('mengembalikan kosong untuk layanan yang benar-benar baru atau terlalu pendek', () => {
    expect(findSimilarServices('a', catalogServices)).toEqual([])
    expect(findSimilarServices('Koper Rimowa Jumbo', catalogServices)).toEqual([])
  })
})
