// Tüm tarihler 'YYYY-MM-DD' biçiminde, yerel saate göre tutulur (bkz. lib/tarih.ts).
export type Tarih = string

export const OGUN_TIPLERI = ['kahvalti', 'ara1', 'ogle', 'ara2', 'aksam'] as const
export type OgunTipi = (typeof OGUN_TIPLERI)[number]

export const OGUN_ETIKETLERI: Record<OgunTipi, string> = {
  kahvalti: 'Kahvaltı',
  ara1: 'Ara öğün',
  ogle: 'Öğle',
  ara2: 'Ara öğün',
  aksam: 'Akşam',
}

export type OgunDurumu = 'bekliyor' | 'yedim' | 'kismen' | 'atlandi'

export interface Besin {
  id: number
  ad: string // benzersiz, normalize edilmiş (küçük harf)
  kcal_100g?: number
  adet_gram?: number // 1 adet kaç gram (örn. yumurta 55)
}

// "yulaf ezmesi" gibi farklı yazımları mevcut bir besine bağlar.
export interface TakmaAd {
  id: number
  ad: string // normalize edilmiş
  besin_id: number
}

export type Cinsiyet = 'kadin' | 'erkek' | 'belirtilmedi'

export interface Profil {
  id: 1 // tek kayıt
  yas?: number
  boy?: number
  kilo?: number
  cinsiyet: Cinsiyet
  hedef: string
  kalori_hedefi?: number
  sevmedikleri: string[]
  alerjiler: string[]
  notlar: string
}

export interface Plan {
  id: number
  hafta_baslangic: Tarih
  olusturma_tarihi: string // ISO zaman damgası
}

export interface Ogun {
  id: number
  plan_id: number
  tarih: Tarih
  ogun_tipi: OgunTipi
  ad: string
  tarif_notu: string
  durum: OgunDurumu
  oran: number // yalnızca 'kismen' için anlamlı, 0-1
}

export interface OgunMalzemesi {
  id: number
  ogun_id: number
  besin_id: number
  gram: number
}

export interface Alim {
  id: number
  tarih: Tarih
  besin_id: number
  gram: number
  not: string
}

export interface StokDuzeltmesi {
  id: number
  tarih: Tarih
  besin_id: number
  gram_fark: number // + ya da −
  sebep: string
}
