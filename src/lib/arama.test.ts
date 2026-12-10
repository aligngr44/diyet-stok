import { describe, expect, it } from 'vitest'
import type { Alim, Besin, Plan } from '../db/tipler'
import { aktifPlan, besinOnerileri, onerilenHaftaBaslangici, sonAlinanlar } from './arama'
import { gramYaz, gunYaz, sayiOku, adetYaz } from './bicim'

const besinler: Besin[] = [
  { id: 1, ad: 'yulaf' },
  { id: 2, ad: 'süt' },
  { id: 3, ad: 'yumurta', adet_gram: 55 },
  { id: 4, ad: 'beyaz peynir' },
  { id: 5, ad: 'ıspanak' },
]

describe('besinOnerileri', () => {
  it('başlayanları içerenlerden önce verir', () => {
    expect(besinOnerileri('y', besinler).map((b) => b.ad)).toEqual(['yulaf', 'yumurta', 'beyaz peynir'])
  })
  it('büyük harf ve Türkçe karakterle de bulur', () => {
    expect(besinOnerileri('ISP', besinler).map((b) => b.id)).toEqual([5])
  })
  it('takma adla eşleşen besini bir kez verir', () => {
    const takma = [{ id: 1, ad: 'yulaf ezmesi', besin_id: 1 }]
    expect(besinOnerileri('yulaf', besinler, takma).map((b) => b.id)).toEqual([1])
    expect(besinOnerileri('ezme', besinler, takma).map((b) => b.id)).toEqual([1])
  })
  it('boş sorguda öneri yok', () => {
    expect(besinOnerileri('  ', besinler)).toEqual([])
  })
})

describe('sonAlinanlar', () => {
  const alim = (id: number, besin_id: number, gram: number): Alim => ({ id, besin_id, gram, tarih: '2026-12-10', not: '' })
  it('en yeniden eskiye, her besin bir kez, son miktarıyla', () => {
    const s = sonAlinanlar([alim(1, 1, 500), alim(2, 2, 1000), alim(3, 1, 250)], besinler)
    expect(s.map((x) => [x.besin.id, x.gram])).toEqual([
      [1, 250],
      [2, 1000],
    ])
  })
  it('sınırı uygular ve silinmiş besini atlar', () => {
    const s = sonAlinanlar([alim(1, 1, 1), alim(2, 99, 1), alim(3, 2, 1), alim(4, 3, 1)], besinler, 2)
    expect(s.map((x) => x.besin.id)).toEqual([3, 2])
  })
})

describe('aktifPlan', () => {
  const plan = (id: number, hafta_baslangic: string): Plan => ({ id, hafta_baslangic, olusturma_tarihi: '' })
  it('bugünü kapsayan haftayı bulur', () => {
    const p = [plan(1, '2026-11-30'), plan(2, '2026-12-07'), plan(3, '2026-12-14')]
    expect(aktifPlan(p, '2026-12-07')?.id).toBe(2)
    expect(aktifPlan(p, '2026-12-13')?.id).toBe(2)
    expect(aktifPlan(p, '2026-12-14')?.id).toBe(3)
  })
  it('aynı haftada iki plan varsa sonuncusu', () => {
    expect(aktifPlan([plan(1, '2026-12-07'), plan(2, '2026-12-07')], '2026-12-10')?.id).toBe(2)
  })
  it('plan yoksa undefined', () => {
    expect(aktifPlan([plan(1, '2026-11-01')], '2026-12-10')).toBeUndefined()
  })
})

describe('biçim', () => {
  it('gramYaz', () => {
    expect(gramYaz(450)).toBe('450 g')
    expect(gramYaz(1250)).toBe('1,3 kg')
    expect(gramYaz(-40)).toBe('-40 g')
    expect(gramYaz(1.5)).toBe('1,5 g')
    expect(gramYaz(12.4)).toBe('12 g')
  })
  it('adetYaz', () => {
    expect(adetYaz(550, 55)).toBe('10 adet')
    expect(adetYaz(82.5, 55)).toBe('1,5 adet')
    expect(adetYaz(100)).toBeNull()
  })
  it('sayiOku virgül ve noktayı kabul eder, saçmalığı reddeder', () => {
    expect(sayiOku('1,5')).toBe(1.5)
    expect(sayiOku(' 250 ')).toBe(250)
    expect(sayiOku('.5')).toBe(0.5)
    expect(sayiOku('')).toBeNull()
    expect(sayiOku('abc')).toBeNull()
    expect(sayiOku('1,2,3')).toBeNull()
  })
  it('gunYaz', () => {
    expect(gunYaz('2026-12-10', '2026-12-10', '2026-12-09')).toBe('Bugün')
    expect(gunYaz('2026-12-09', '2026-12-10', '2026-12-09')).toBe('Dün')
    expect(gunYaz('2026-12-01', '2026-12-10', '2026-12-09')).toBe('1 Ara')
  })
})

describe('onerilenHaftaBaslangici', () => {
  const plan = (id: number, hafta_baslangic: string): Plan => ({ id, hafta_baslangic, olusturma_tarihi: '' })
  it('aktif plan varsa bittiği günün ertesi', () => {
    expect(onerilenHaftaBaslangici([plan(1, '2026-12-07')], '2026-12-10')).toBe('2026-12-14')
  })
  it('yoksa bugün', () => {
    expect(onerilenHaftaBaslangici([], '2026-12-10')).toBe('2026-12-10')
  })
})
