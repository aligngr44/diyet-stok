import type { Alim, Besin, Plan, TakmaAd, Tarih } from '../db/tipler'
import { adNormalizeEt } from './metin'
import { tarihEkle } from './tarih'

// Otomatik tamamlama: önce adı yazılanla BAŞLAYANLAR, sonra İÇERENLER.
// Takma adla eşleşen besin de gelir ama listede bir kez görünür.
export function besinOnerileri(
  sorgu: string,
  besinler: Besin[],
  takmaAdlar: TakmaAd[] = [],
  sinir = 6,
): Besin[] {
  const s = adNormalizeEt(sorgu)
  if (!s) return []
  const idyeGore = new Map(besinler.map((b) => [b.id, b]))
  const basta: Besin[] = []
  const icinde: Besin[] = []
  const gorulen = new Set<number>()
  const dene = (b: Besin | undefined, ad: string) => {
    if (!b || gorulen.has(b.id)) return
    if (ad.startsWith(s)) {
      basta.push(b)
      gorulen.add(b.id)
    } else if (ad.includes(s)) {
      icinde.push(b)
      gorulen.add(b.id)
    }
  }
  for (const b of besinler) dene(b, b.ad)
  for (const t of takmaAdlar) dene(idyeGore.get(t.besin_id), t.ad)
  const sirala = (a: Besin, b: Besin) => a.ad.localeCompare(b.ad, 'tr')
  return [...basta.sort(sirala), ...icinde.sort(sirala)].slice(0, sinir)
}

export interface SonAlim {
  besin: Besin
  gram: number
}

// Son alınan farklı besinler, en yeniden eskiye, her birinin son alınan miktarıyla.
// Sıralama id'ye göre: aynı gün içindeki alımların tarihi eşit, id ise ekleme sırasını korur.
export function sonAlinanlar(alimlar: Alim[], besinler: Besin[], sinir = 8): SonAlim[] {
  const idyeGore = new Map(besinler.map((b) => [b.id, b]))
  const sonuc: SonAlim[] = []
  const gorulen = new Set<number>()
  for (const a of [...alimlar].sort((x, y) => y.id - x.id)) {
    const besin = idyeGore.get(a.besin_id)
    if (!besin || gorulen.has(besin.id)) continue
    gorulen.add(besin.id)
    sonuc.push({ besin, gram: a.gram })
    if (sonuc.length >= sinir) break
  }
  return sonuc
}

// Bugünü kapsayan plan (hafta_baslangic ≤ bugün < hafta_baslangic + 7).
// Aynı haftaya iki plan aktarılmışsa en son oluşturulan geçerli.
export function aktifPlan(planlar: Plan[], bugun: Tarih): Plan | undefined {
  return planlar
    .filter((p) => p.hafta_baslangic <= bugun && bugun < tarihEkle(p.hafta_baslangic, 7))
    .sort((a, b) => b.id - a.id)[0]
}

// "Listeyi al" ekranındaki başlangıç tarihi önerisi: bugünü kapsayan bir plan varsa
// onun bittiği günün ertesi (gelecek hafta), yoksa bugün.
export function onerilenHaftaBaslangici(planlar: Plan[], bugun: Tarih): Tarih {
  const p = aktifPlan(planlar, bugun)
  return p ? tarihEkle(p.hafta_baslangic, 7) : bugun
}
