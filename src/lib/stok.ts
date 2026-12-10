// SAF (pure) stok hesapları. Burada veritabanı, tarih okuma ya da yan etki yok:
// aynı girdi her zaman aynı çıktıyı verir. Bu sayede Vitest ile kolayca test edilir.
//
//   stok(besin) = Σ alımlar − Σ (yenen öğündeki gram × oran) + Σ düzeltmeler

import type { Alim, Ogun, OgunMalzemesi, StokDuzeltmesi, Tarih } from '../db/tipler'

export type BesinMiktarlari = Map<number, number> // besin_id → gram

export interface StokGirdisi {
  alimlar: Pick<Alim, 'besin_id' | 'gram' | 'tarih'>[]
  ogunler: Pick<Ogun, 'id' | 'tarih' | 'durum' | 'oran'>[]
  malzemeler: Pick<OgunMalzemesi, 'ogun_id' | 'besin_id' | 'gram'>[]
  duzeltmeler: Pick<StokDuzeltmesi, 'besin_id' | 'gram_fark' | 'tarih'>[]
}

// Öğünün ne kadarının yendiği. 'oran' alanına körü körüne güvenmiyoruz:
// durumu 'yedim' olan bir öğünün oranı yanlışlıkla 0.3 kalmış olabilir.
export function etkinOran(ogun: Pick<Ogun, 'durum' | 'oran'>): number {
  switch (ogun.durum) {
    case 'yedim':
      return 1
    case 'kismen':
      return Number.isFinite(ogun.oran) ? Math.min(1, Math.max(0, ogun.oran)) : 0
    case 'bekliyor':
    case 'atlandi':
      return 0
  }
}

function ekle(m: BesinMiktarlari, besinId: number, gram: number) {
  m.set(besinId, (m.get(besinId) ?? 0) + gram)
}

// Tüm besinlerin stoğu. `tarihe` verilirse o gün dahil o güne kadarki olaylar sayılır.
// Sonuç negatif olabilir (girilmemiş bir alım vardır); bunu burada gizlemiyoruz,
// karar arayüzün.
export function stokHesapla(g: StokGirdisi, tarihe?: Tarih): BesinMiktarlari {
  const dahil = (t: Tarih) => tarihe === undefined || t <= tarihe // 'YYYY-MM-DD' metin olarak sıralanabilir
  const stok: BesinMiktarlari = new Map()

  for (const a of g.alimlar) if (dahil(a.tarih)) ekle(stok, a.besin_id, a.gram)
  for (const d of g.duzeltmeler) if (dahil(d.tarih)) ekle(stok, d.besin_id, d.gram_fark)

  const ogunOrani = new Map<number, number>()
  for (const o of g.ogunler) {
    if (dahil(o.tarih)) ogunOrani.set(o.id, etkinOran(o))
  }
  for (const m of g.malzemeler) {
    const oran = ogunOrani.get(m.ogun_id) ?? 0
    if (oran > 0) ekle(stok, m.besin_id, -m.gram * oran)
  }
  return stok
}

export function besinStogu(g: StokGirdisi, besinId: number, tarihe?: Tarih): number {
  return stokHesapla(g, tarihe).get(besinId) ?? 0
}

// Henüz yenmemiş ('bekliyor') öğünlerin besin başına toplam ihtiyacı.
// Kısmen yenen ya da atlanan öğünün kalanı artık ihtiyaç sayılmaz.
export function kalanIhtiyac(
  ogunler: Pick<Ogun, 'id' | 'durum'>[],
  malzemeler: Pick<OgunMalzemesi, 'ogun_id' | 'besin_id' | 'gram'>[],
): BesinMiktarlari {
  const bekleyen = new Set(ogunler.filter((o) => o.durum === 'bekliyor').map((o) => o.id))
  const ihtiyac: BesinMiktarlari = new Map()
  for (const m of malzemeler) if (bekleyen.has(m.ogun_id)) ekle(ihtiyac, m.besin_id, m.gram)
  return ihtiyac
}

// İhtiyaç − stok > 0 olan besinler ve eksik gramları.
// Negatif stok 0 sayılır: −50 g "50 g'lık girilmemiş alım var" demektir, fazladan alınacak bir şey değil.
export function eksikler(ihtiyac: BesinMiktarlari, stok: BesinMiktarlari): BesinMiktarlari {
  const sonuc: BesinMiktarlari = new Map()
  for (const [besinId, gerekli] of ihtiyac) {
    const eldeki = Math.max(0, stok.get(besinId) ?? 0)
    const fark = gerekli - eldeki
    if (fark > 0.0001) sonuc.set(besinId, fark)
  }
  return sonuc
}

// Market ekranı için: "3 adet" → gram. adet_gram bilinmiyorsa null döner.
export function grama(miktar: number, birim: 'g' | 'adet', adetGram?: number): number | null {
  if (!Number.isFinite(miktar) || miktar <= 0) return null
  if (birim === 'g') return miktar
  return adetGram && adetGram > 0 ? miktar * adetGram : null
}
