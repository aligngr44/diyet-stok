// Alışveriş listesi hesabı (saf).
//
//   alınacak(besin) = Σ (bugün ve sonrasındaki bekleyen öğünlerin gramı) − max(0, stok)   [> 0 olanlar]
//
// Neden "yalnızca gelecek planın ihtiyacı" değil de bugünden sonraki TÜM bekleyen öğünler:
// gelecek hafta başlamadan bu haftanın kalan öğünleri de aynı stoktan yiyecek.
// Yalnızca yeni planı hesaba katsaydık bu hafta bitince eksik çıkardı.
import type { Besin, Tarih } from '../db/tipler'
import { gramYaz } from './bicim'
import { eksikler, kalanIhtiyac, stokHesapla, type StokGirdisi } from './stok'

export interface ListeKalemi {
  besin: Besin
  eksik: number // gram
  gerekli: number
  eldeki: number
}

export function alisverisListesi(girdi: StokGirdisi, besinler: Besin[], bugun: Tarih): ListeKalemi[] {
  const gelecek = girdi.ogunler.filter((o) => o.tarih >= bugun)
  const ihtiyac = kalanIhtiyac(gelecek, girdi.malzemeler)
  const stok = stokHesapla(girdi)
  const idyeGore = new Map(besinler.map((b) => [b.id, b]))
  const kalemler: ListeKalemi[] = []
  for (const [id, eksik] of eksikler(ihtiyac, stok)) {
    const besin = idyeGore.get(id)
    if (besin) kalemler.push({ besin, eksik, gerekli: ihtiyac.get(id) ?? 0, eldeki: stok.get(id) ?? 0 })
  }
  return kalemler.sort((a, b) => a.besin.ad.localeCompare(b.besin.ad, 'tr'))
}

// Markette okunacak miktar: adedi biliniyorsa yukarı yuvarlanmış adet ("2 adet"),
// değilse 50 g üstü 10'a yuvarlanmış gram (113 g değil 120 g).
export function alinacakMiktar(k: ListeKalemi): string {
  if (k.besin.adet_gram) {
    const adet = Math.ceil(k.eksik / k.besin.adet_gram - 1e-9)
    return `${adet} adet`
  }
  const g = k.eksik >= 50 ? Math.ceil(k.eksik / 10) * 10 : Math.ceil(k.eksik)
  return gramYaz(g)
}

export function listeMetni(kalemler: ListeKalemi[], baslik: string): string {
  return [baslik, ...kalemler.map((k) => `- ${k.besin.ad}: ${alinacakMiktar(k)}`)].join('\n')
}
