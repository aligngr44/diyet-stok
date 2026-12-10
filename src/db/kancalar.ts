// useLiveQuery: sorguyu çalıştırır ve ilgili tablo değişince ekranı kendiliğinden yeniler.
// Böylece Market'te alım girince Stok ekranı ayrıca "yenile" demeden güncel olur.
import { useLiveQuery } from 'dexie-react-hooks'
import { aktifPlan } from '../lib/arama'
import { type BesinMiktarlari, kalanIhtiyac, stokHesapla } from '../lib/stok'
import { tarihStr } from '../lib/tarih'
import { db } from './db'
import { stokGirdisiYukle } from './sorgular'
import { type Besin, OGUN_TIPLERI, type Ogun, type Plan } from './tipler'

export interface StokOzeti {
  besinler: Besin[]
  stok: BesinMiktarlari
  plan?: Plan
  ihtiyac: BesinMiktarlari // aktif planın henüz yenmemiş öğünlerinin ihtiyacı
}

export function useStokOzeti(): StokOzeti | undefined {
  return useLiveQuery(async () => {
    const [besinler, girdi, planlar] = await Promise.all([
      db.besinler.toArray(),
      stokGirdisiYukle(db),
      db.planlar.toArray(),
    ])
    const plan = aktifPlan(planlar, tarihStr())
    const planOgunleri = plan ? girdi.ogunler.filter((o) => o.plan_id === plan.id) : []
    return {
      besinler,
      stok: stokHesapla(girdi),
      plan,
      ihtiyac: kalanIhtiyac(planOgunleri, girdi.malzemeler),
    }
  })
}

export interface OgunGorunumu extends Ogun {
  malzemeler: { besin: string; gram: number; adetGram?: number }[]
}

// İki tarih arasındaki (dahil) öğünler, tarihe göre gruplanmış, gün içinde öğün sırasına göre dizili.
// Plan'a göre değil tarihe göre okuyoruz: aynı güne iki plan dokunmuşsa (biri yenmiş, biri yeni)
// ikisi de görünür ve hiçbir şey sessizce kaybolmaz.
export function useOgunler(bas: string, son: string): Map<string, OgunGorunumu[]> | undefined {
  return useLiveQuery(async () => {
    const ogunler = await db.ogunler.where('tarih').between(bas, son, true, true).toArray()
    const malzemeler = await db.ogun_malzemeleri
      .where('ogun_id')
      .anyOf(ogunler.map((o) => o.id))
      .toArray()
    const besinler = new Map((await db.besinler.toArray()).map((b) => [b.id, b]))
    const sira = (o: Ogun) => OGUN_TIPLERI.indexOf(o.ogun_tipi)
    const gunler = new Map<string, OgunGorunumu[]>()
    for (const o of [...ogunler].sort((a, b) => sira(a) - sira(b) || a.id - b.id)) {
      const g: OgunGorunumu = {
        ...o,
        malzemeler: malzemeler
          .filter((m) => m.ogun_id === o.id)
          .map((m) => {
            const b = besinler.get(m.besin_id)
            return { besin: b?.ad ?? '?', gram: m.gram, adetGram: b?.adet_gram }
          }),
      }
      gunler.set(o.tarih, [...(gunler.get(o.tarih) ?? []), g])
    }
    return gunler
  }, [bas, son])
}
