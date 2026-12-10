import { describe, expect, it } from 'vitest'
import type { OgunDurumu } from '../db/tipler'
import {
  besinStogu,
  eksikler,
  etkinOran,
  grama,
  kalanIhtiyac,
  stokHesapla,
  type StokGirdisi,
} from './stok'

const YULAF = 1
const SUT = 2
const YUMURTA = 3

function bos(): StokGirdisi {
  return { alimlar: [], ogunler: [], malzemeler: [], duzeltmeler: [] }
}

function ogun(id: number, durum: OgunDurumu, oran = 0, tarih = '2026-12-10') {
  return { id, tarih, durum, oran }
}

describe('etkinOran', () => {
  it('yedim → 1, oran alanı ne olursa olsun', () => {
    expect(etkinOran({ durum: 'yedim', oran: 0.3 })).toBe(1)
  })
  it('bekliyor ve atlandi → 0', () => {
    expect(etkinOran({ durum: 'bekliyor', oran: 1 })).toBe(0)
    expect(etkinOran({ durum: 'atlandi', oran: 1 })).toBe(0)
  })
  it('kismen → oran, 0-1 aralığına sıkıştırılır', () => {
    expect(etkinOran({ durum: 'kismen', oran: 0.5 })).toBe(0.5)
    expect(etkinOran({ durum: 'kismen', oran: 1.7 })).toBe(1)
    expect(etkinOran({ durum: 'kismen', oran: -1 })).toBe(0)
    expect(etkinOran({ durum: 'kismen', oran: NaN })).toBe(0)
  })
})

describe('stokHesapla', () => {
  it('hiç olay yoksa boş', () => {
    expect(stokHesapla(bos()).size).toBe(0)
    expect(besinStogu(bos(), YULAF)).toBe(0)
  })

  it('alımları toplar', () => {
    const g = bos()
    g.alimlar.push(
      { besin_id: YULAF, gram: 500, tarih: '2026-12-01' },
      { besin_id: YULAF, gram: 250, tarih: '2026-12-03' },
      { besin_id: SUT, gram: 1000, tarih: '2026-12-01' },
    )
    const s = stokHesapla(g)
    expect(s.get(YULAF)).toBe(750)
    expect(s.get(SUT)).toBe(1000)
  })

  it('yenen öğünleri düşer, bekleyen ve atlananları düşmez', () => {
    const g = bos()
    g.alimlar.push({ besin_id: YULAF, gram: 500, tarih: '2026-12-01' })
    g.ogunler.push(ogun(10, 'yedim'), ogun(11, 'bekliyor'), ogun(12, 'atlandi'))
    g.malzemeler.push(
      { ogun_id: 10, besin_id: YULAF, gram: 40 },
      { ogun_id: 11, besin_id: YULAF, gram: 40 },
      { ogun_id: 12, besin_id: YULAF, gram: 40 },
    )
    expect(besinStogu(g, YULAF)).toBe(460)
  })

  it('kısmen yenen öğünde gram × oran kadar düşer', () => {
    const g = bos()
    g.alimlar.push({ besin_id: SUT, gram: 1000, tarih: '2026-12-01' })
    g.ogunler.push(ogun(10, 'kismen', 0.25))
    g.malzemeler.push({ ogun_id: 10, besin_id: SUT, gram: 200 })
    expect(besinStogu(g, SUT)).toBe(950)
  })

  it('bir öğündeki birden çok malzemeyi ayrı ayrı düşer', () => {
    const g = bos()
    g.alimlar.push(
      { besin_id: YULAF, gram: 100, tarih: '2026-12-01' },
      { besin_id: SUT, gram: 500, tarih: '2026-12-01' },
    )
    g.ogunler.push(ogun(10, 'yedim'))
    g.malzemeler.push(
      { ogun_id: 10, besin_id: YULAF, gram: 40 },
      { ogun_id: 10, besin_id: SUT, gram: 200 },
    )
    const s = stokHesapla(g)
    expect(s.get(YULAF)).toBe(60)
    expect(s.get(SUT)).toBe(300)
  })

  it('düzeltmeleri (+ ve −) ekler', () => {
    const g = bos()
    g.alimlar.push({ besin_id: YUMURTA, gram: 550, tarih: '2026-12-01' })
    g.duzeltmeler.push(
      { besin_id: YUMURTA, gram_fark: -110, tarih: '2026-12-05' }, // 2 tane kırıldı
      { besin_id: YUMURTA, gram_fark: 55, tarih: '2026-12-06' }, // sayımda 1 fazla çıktı
    )
    expect(besinStogu(g, YUMURTA)).toBe(495)
  })

  it('alımı olmayan bir besin yenirse negatife düşer (gizlenmez)', () => {
    const g = bos()
    g.ogunler.push(ogun(10, 'yedim'))
    g.malzemeler.push({ ogun_id: 10, besin_id: YULAF, gram: 40 })
    expect(besinStogu(g, YULAF)).toBe(-40)
  })

  it('kaydı silinmiş bir öğünün malzemesi hiçbir şey düşmez', () => {
    const g = bos()
    g.alimlar.push({ besin_id: YULAF, gram: 100, tarih: '2026-12-01' })
    g.malzemeler.push({ ogun_id: 999, besin_id: YULAF, gram: 40 })
    expect(besinStogu(g, YULAF)).toBe(100)
  })

  it('tarihe verilirse o gün dahil önceki olayları sayar', () => {
    const g = bos()
    g.alimlar.push(
      { besin_id: YULAF, gram: 500, tarih: '2026-12-01' },
      { besin_id: YULAF, gram: 500, tarih: '2026-12-08' },
    )
    g.ogunler.push(ogun(10, 'yedim', 0, '2026-12-05'), ogun(11, 'yedim', 0, '2026-12-09'))
    g.malzemeler.push(
      { ogun_id: 10, besin_id: YULAF, gram: 40 },
      { ogun_id: 11, besin_id: YULAF, gram: 40 },
    )
    g.duzeltmeler.push({ besin_id: YULAF, gram_fark: -10, tarih: '2026-12-07' })

    expect(besinStogu(g, YULAF, '2026-12-04')).toBe(500)
    expect(besinStogu(g, YULAF, '2026-12-05')).toBe(460) // aynı gün dahil
    expect(besinStogu(g, YULAF, '2026-12-08')).toBe(950)
    expect(besinStogu(g, YULAF)).toBe(910)
  })

  it('girdiyi değiştirmez (saf fonksiyon)', () => {
    const g = bos()
    g.alimlar.push({ besin_id: YULAF, gram: 500, tarih: '2026-12-01' })
    g.ogunler.push(ogun(10, 'yedim'))
    g.malzemeler.push({ ogun_id: 10, besin_id: YULAF, gram: 40 })
    const once = JSON.stringify(g)
    stokHesapla(g)
    stokHesapla(g)
    expect(JSON.stringify(g)).toBe(once)
  })
})

describe('kalanIhtiyac', () => {
  it('yalnızca bekleyen öğünleri toplar', () => {
    const ogunler = [ogun(1, 'bekliyor'), ogun(2, 'bekliyor'), ogun(3, 'yedim'), ogun(4, 'kismen', 0.5)]
    const malzemeler = [
      { ogun_id: 1, besin_id: YULAF, gram: 40 },
      { ogun_id: 2, besin_id: YULAF, gram: 50 },
      { ogun_id: 2, besin_id: SUT, gram: 200 },
      { ogun_id: 3, besin_id: YULAF, gram: 40 },
      { ogun_id: 4, besin_id: SUT, gram: 200 },
    ]
    const i = kalanIhtiyac(ogunler, malzemeler)
    expect(i.get(YULAF)).toBe(90)
    expect(i.get(SUT)).toBe(200)
  })
})

describe('eksikler', () => {
  it('ihtiyaç stoğu aşan besinleri ve farkı verir', () => {
    const ihtiyac = new Map([
      [YULAF, 300],
      [SUT, 400],
      [YUMURTA, 110],
    ])
    const stok = new Map([
      [YULAF, 500], // yeter
      [SUT, 150], // 250 eksik
    ]) // yumurta hiç yok
    const e = eksikler(ihtiyac, stok)
    expect(e.has(YULAF)).toBe(false)
    expect(e.get(SUT)).toBe(250)
    expect(e.get(YUMURTA)).toBe(110)
  })

  it('negatif stoğu 0 sayar', () => {
    const e = eksikler(new Map([[YULAF, 100]]), new Map([[YULAF, -40]]))
    expect(e.get(YULAF)).toBe(100)
  })

  it('tam yeten besin listeye girmez', () => {
    expect(eksikler(new Map([[SUT, 200]]), new Map([[SUT, 200]])).size).toBe(0)
  })
})

describe('grama', () => {
  it('gramı olduğu gibi döner', () => {
    expect(grama(250, 'g')).toBe(250)
  })
  it('adedi adet_gram ile çevirir', () => {
    expect(grama(10, 'adet', 55)).toBe(550)
  })
  it('adet_gram bilinmiyorsa null', () => {
    expect(grama(3, 'adet')).toBeNull()
    expect(grama(3, 'adet', 0)).toBeNull()
  })
  it('sıfır, negatif ve geçersiz miktarı reddeder', () => {
    expect(grama(0, 'g')).toBeNull()
    expect(grama(-5, 'g')).toBeNull()
    expect(grama(NaN, 'g')).toBeNull()
  })
})
