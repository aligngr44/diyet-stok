// Plandaki malzeme adlarını bilinen besinlere bağlama (saf fonksiyonlar).
import type { Besin, TakmaAd } from '../db/tipler'
import { adNormalizeEt } from './metin'
import type { GelenPlan } from './planJson'

export type Eslesme = { tur: 'mevcut'; besin_id: number } | { tur: 'yeni' }

export interface EslestirmeDurumu {
  otomatik: Map<string, number> // normalize ad → besin_id (doğrudan ya da takma adla)
  bilinmeyen: string[] // kullanıcıya sorulacak adlar, alfabetik
}

export function planMalzemeAdlari(plan: GelenPlan): string[] {
  const adlar = new Set<string>()
  for (const g of plan.gunler) for (const o of g.ogunler) for (const m of o.malzemeler) adlar.add(adNormalizeEt(m.ad))
  return [...adlar]
}

export function eslestirmeHazirla(plan: GelenPlan, besinler: Besin[], takmaAdlar: TakmaAd[]): EslestirmeDurumu {
  const adla = new Map(besinler.map((b) => [b.ad, b.id]))
  const takmayla = new Map(takmaAdlar.map((t) => [t.ad, t.besin_id]))
  const otomatik = new Map<string, number>()
  const bilinmeyen: string[] = []
  for (const ad of planMalzemeAdlari(plan)) {
    const id = adla.get(ad) ?? takmayla.get(ad)
    if (id !== undefined) otomatik.set(ad, id)
    else bilinmeyen.push(ad)
  }
  bilinmeyen.sort((a, b) => a.localeCompare(b, 'tr'))
  return { otomatik, bilinmeyen }
}

// "yulaf ezmesi" için "yulaf" gibi adayları bulur: biri diğerini içeriyorsa ya da ortak
// en az 3 harfli bir kelime varsa. İçerenler önce gelir. Bu yalnızca bir öneri; karar kullanıcının.
export function benzerBesinler(ad: string, besinler: Besin[], sinir = 3): Besin[] {
  const n = adNormalizeEt(ad)
  const kelimeler = new Set(n.split(' ').filter((k) => k.length >= 3))
  const puanli: { b: Besin; puan: number }[] = []
  for (const b of besinler) {
    let puan = 0
    if (n.includes(b.ad) || b.ad.includes(n)) puan = 2
    else if (b.ad.split(' ').some((k) => kelimeler.has(k))) puan = 1
    if (puan) puanli.push({ b, puan })
  }
  return puanli
    .sort((x, y) => y.puan - x.puan || y.b.ad.length - x.b.ad.length)
    .slice(0, sinir)
    .map((x) => x.b)
}

// Varsayılan seçim: güçlü bir aday varsa o, yoksa yeni besin.
export function varsayilanEslesme(ad: string, besinler: Besin[]): Eslesme {
  const aday = benzerBesinler(ad, besinler, 1)[0]
  const n = adNormalizeEt(ad)
  return aday && (n.includes(aday.ad) || aday.ad.includes(n)) ? { tur: 'mevcut', besin_id: aday.id } : { tur: 'yeni' }
}
