import Dexie, { type EntityTable } from 'dexie'
import type {
  Alim,
  Besin,
  Ogun,
  OgunMalzemesi,
  Plan,
  Profil,
  StokDuzeltmesi,
  TakmaAd,
} from './tipler'

export class DiyetDB extends Dexie {
  besinler!: EntityTable<Besin, 'id'>
  takma_adlar!: EntityTable<TakmaAd, 'id'>
  profil!: EntityTable<Profil, 'id'>
  planlar!: EntityTable<Plan, 'id'>
  ogunler!: EntityTable<Ogun, 'id'>
  ogun_malzemeleri!: EntityTable<OgunMalzemesi, 'id'>
  alimlar!: EntityTable<Alim, 'id'>
  stok_duzeltmeleri!: EntityTable<StokDuzeltmesi, 'id'>

  constructor(ad = 'diyet') {
    super(ad)
    // Şema dizesi yalnızca İNDEKSLENEN alanları listeler; diğer alanlar yine saklanır.
    // ++id: otomatik artan anahtar. &ad: benzersiz indeks. [a+b]: birleşik indeks.
    // Şemayı ileride değiştirirken bu bloğu silme; yeni bir this.version(2) ekle.
    this.version(1).stores({
      besinler: '++id, &ad',
      takma_adlar: '++id, &ad, besin_id',
      profil: 'id',
      planlar: '++id, hafta_baslangic',
      ogunler: '++id, plan_id, tarih, [plan_id+tarih]',
      ogun_malzemeleri: '++id, ogun_id, besin_id',
      alimlar: '++id, tarih, besin_id',
      stok_duzeltmeleri: '++id, tarih, besin_id',
    })
  }
}

export const db = new DiyetDB()
