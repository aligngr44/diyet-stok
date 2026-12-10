// Veritabanından okuyan (saf olmayan) ince katman. Hesabın kendisi lib/stok.ts'de.
import { adNormalizeEt } from '../lib/metin'

import type { DiyetDB } from './db'
import type { Besin } from './tipler'

export async function stokGirdisiYukle(db: DiyetDB) {
  const [alimlar, ogunler, malzemeler, duzeltmeler] = await Promise.all([
    db.alimlar.toArray(),
    db.ogunler.toArray(),
    db.ogun_malzemeleri.toArray(),
    db.stok_duzeltmeleri.toArray(),
  ])
  // Dönüş tipi bilerek açık yazılmadı: tam kayıtlar döner (plan_id dahil), StokGirdisi ile de uyumlu.
  return { alimlar, ogunler, malzemeler, duzeltmeler }
}

// Adı (ya da takma adı) verilen besini bulur; yoksa undefined.
export async function besinBul(db: DiyetDB, ad: string): Promise<Besin | undefined> {
  const n = adNormalizeEt(ad)
  const besin = await db.besinler.where('ad').equals(n).first()
  if (besin) return besin
  const takma = await db.takma_adlar.where('ad').equals(n).first()
  return takma ? db.besinler.get(takma.besin_id) : undefined
}
