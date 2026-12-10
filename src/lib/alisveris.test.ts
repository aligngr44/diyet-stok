import { describe, expect, it } from 'vitest'
import type { Besin } from '../db/tipler'
import { alinacakMiktar, alisverisListesi, listeMetni } from './alisveris'
import type { StokGirdisi } from './stok'

const besinler: Besin[] = [
  { id: 1, ad: 'yulaf' },
  { id: 2, ad: 'süt' },
  { id: 3, ad: 'yumurta', adet_gram: 55 },
]

function girdi(): StokGirdisi {
  return {
    alimlar: [
      { besin_id: 1, gram: 100, tarih: '2026-12-01' },
      { besin_id: 2, gram: 1000, tarih: '2026-12-01' },
    ],
    ogunler: [
      { id: 1, tarih: '2026-12-09', durum: 'bekliyor', oran: 0 }, // geçmişte kalmış, işaretlenmemiş
      { id: 2, tarih: '2026-12-10', durum: 'bekliyor', oran: 0 }, // bugün
      { id: 3, tarih: '2026-12-14', durum: 'bekliyor', oran: 0 }, // gelecek hafta
      { id: 4, tarih: '2026-12-10', durum: 'yedim', oran: 1 },
    ],
    malzemeler: [
      { ogun_id: 1, besin_id: 1, gram: 500 },
      { ogun_id: 2, besin_id: 1, gram: 80 },
      { ogun_id: 3, besin_id: 1, gram: 80 },
      { ogun_id: 3, besin_id: 2, gram: 300 },
      { ogun_id: 3, besin_id: 3, gram: 165 },
      { ogun_id: 4, besin_id: 2, gram: 200 },
    ],
    duzeltmeler: [],
  }
}

describe('alisverisListesi', () => {
  const l = alisverisListesi(girdi(), besinler, '2026-12-10')

  it('bu haftanın kalanı + gelecek hafta − stok', () => {
    // yulaf: 80 + 80 = 160 gerek, 100 var → 60 eksik. Geçmişteki 500 g sayılmaz.
    expect(l.find((k) => k.besin.id === 1)).toMatchObject({ eksik: 60, gerekli: 160, eldeki: 100 })
  })

  it('stok yeten besin listeye girmez', () => {
    // süt: 300 gerek, 1000 − 200 = 800 var
    expect(l.some((k) => k.besin.id === 2)).toBe(false)
  })

  it('hiç stoğu olmayan besin tam miktarla girer, alfabetik sıralı', () => {
    expect(l.map((k) => k.besin.ad)).toEqual(['yulaf', 'yumurta'])
    expect(l[1].eksik).toBe(165)
  })
})

describe('alinacakMiktar', () => {
  const k = (besin: Besin, eksik: number) => ({ besin, eksik, gerekli: eksik, eldeki: 0 })
  it('adedi biliniyorsa yukarı yuvarlanmış adet', () => {
    expect(alinacakMiktar(k(besinler[2], 165))).toBe('3 adet')
    expect(alinacakMiktar(k(besinler[2], 170))).toBe('4 adet')
  })
  it('gramı 10’a yuvarlar, küçük miktarı olduğu gibi bırakır', () => {
    expect(alinacakMiktar(k(besinler[0], 113))).toBe('120 g')
    expect(alinacakMiktar(k(besinler[0], 7.2))).toBe('8 g')
  })
})

describe('listeMetni', () => {
  it('paylaşılabilir düz metin', () => {
    const l = alisverisListesi(girdi(), besinler, '2026-12-10')
    expect(listeMetni(l, 'Alışveriş listesi')).toBe('Alışveriş listesi\n- yulaf: 60 g\n- yumurta: 3 adet')
  })
})
