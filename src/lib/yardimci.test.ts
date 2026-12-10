import { describe, expect, it } from 'vitest'
import { adNormalizeEt } from './metin'
import { tarihEkle, tarihStr } from './tarih'

describe('adNormalizeEt', () => {
  it('boşlukları ve büyük harfleri düzeltir', () => {
    expect(adNormalizeEt('  Yulaf   Ezmesi ')).toBe('yulaf ezmesi')
  })
  it('Türkçe I/İ harflerini doğru küçültür', () => {
    expect(adNormalizeEt('IRMIK')).toBe('ırmık')
    expect(adNormalizeEt('İNCİR')).toBe('incir')
  })
})

describe('tarih', () => {
  it('yerel tarihi YYYY-MM-DD verir', () => {
    expect(tarihStr(new Date(2026, 0, 5, 1, 30))).toBe('2026-01-05') // gece 01:30 bile aynı gün
  })
  it('ay ve yıl sınırını geçer', () => {
    expect(tarihEkle('2026-12-30', 3)).toBe('2027-01-02')
    expect(tarihEkle('2026-03-01', -1)).toBe('2026-02-28')
  })
})
