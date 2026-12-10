// Veritabanına yazan işlemler. Ekranlar Dexie'yi doğrudan değil bu fonksiyonları çağırır;
// kurallar (ad normalizasyonu, benzersizlik, silme koruması) tek yerde durur.
import { adNormalizeEt } from '../lib/metin'
import { besinStogu } from '../lib/stok'
import { tarihStr } from '../lib/tarih'
import type { DiyetDB } from './db'
import { besinBul, stokGirdisiYukle } from './sorgular'
import type { Eslesme } from '../lib/eslestirme'
import { planMalzemeAdlari } from '../lib/eslestirme'
import type { GelenPlan } from '../lib/planJson'
import type { Besin, OgunDurumu, Profil } from './tipler'

export class KullaniciHatasi extends Error {}

export async function besinGetirVeyaOlustur(db: DiyetDB, ad: string): Promise<Besin> {
  const n = adNormalizeEt(ad)
  if (!n) throw new KullaniciHatasi('Besin adı boş olamaz.')
  const var_ = await besinBul(db, n)
  if (var_) return var_
  const id = await db.besinler.add({ ad: n })
  return { id, ad: n }
}

export async function alimEkle(
  db: DiyetDB,
  g: { besinAdi: string; gram: number; adetGram?: number; tarih?: string; not?: string },
) {
  if (!(g.gram > 0)) throw new KullaniciHatasi('Miktar sıfırdan büyük olmalı.')
  // Transaction: besin oluşturma ve alım ya birlikte kaydedilir ya hiç.
  return db.transaction('rw', db.besinler, db.takma_adlar, db.alimlar, async () => {
    const besin = await besinGetirVeyaOlustur(db, g.besinAdi)
    if (g.adetGram && g.adetGram > 0 && !besin.adet_gram) {
      await db.besinler.update(besin.id, { adet_gram: g.adetGram })
    }
    const id = await db.alimlar.add({
      besin_id: besin.id,
      gram: g.gram,
      tarih: g.tarih ?? tarihStr(),
      not: g.not ?? '',
    })
    return { id, besin }
  })
}

export async function alimSil(db: DiyetDB, id: number) {
  await db.alimlar.delete(id)
}

// Sayım: kullanıcı "elimde 300 g var" der, biz hesaplanan stokla farkı düzeltme olarak yazarız.
// Neden stoğu doğrudan 300 yapmıyoruz: stok bir sayı değil, olayların toplamı.
// Farkı ayrı bir olay olarak saklamak geçmişi bozmaz ve "neden değişti?" sorusuna cevap verir.
export async function sayimKaydet(db: DiyetDB, besinId: number, sayilanGram: number): Promise<number> {
  if (!(sayilanGram >= 0)) throw new KullaniciHatasi('Sayılan miktar negatif olamaz.')
  const mevcut = besinStogu(await stokGirdisiYukle(db), besinId)
  const fark = sayilanGram - mevcut
  if (Math.abs(fark) < 0.5) return 0
  await db.stok_duzeltmeleri.add({ besin_id: besinId, gram_fark: fark, tarih: tarihStr(), sebep: 'sayım' })
  return fark
}

export async function fireKaydet(db: DiyetDB, besinId: number, gram: number) {
  if (!(gram > 0)) throw new KullaniciHatasi('Miktar sıfırdan büyük olmalı.')
  await db.stok_duzeltmeleri.add({ besin_id: besinId, gram_fark: -gram, tarih: tarihStr(), sebep: 'çöpe gitti' })
}

export async function besinGuncelle(
  db: DiyetDB,
  id: number,
  d: { ad: string; adet_gram?: number; kcal_100g?: number },
) {
  const ad = adNormalizeEt(d.ad)
  if (!ad) throw new KullaniciHatasi('Besin adı boş olamaz.')
  await db.transaction('rw', db.besinler, db.takma_adlar, async () => {
    const ayniAd = await besinBul(db, ad)
    if (ayniAd && ayniAd.id !== id) throw new KullaniciHatasi(`"${ad}" adında bir besin zaten var.`)
    await db.besinler.update(id, { ad, adet_gram: d.adet_gram, kcal_100g: d.kcal_100g })
  })
}

// Kayıtlarda geçen bir besini silmek stok geçmişini bozar; o yüzden yalnızca kullanılmayanlar silinir.
export async function besinSil(db: DiyetDB, id: number) {
  await db.transaction('rw', [db.besinler, db.takma_adlar, db.alimlar, db.stok_duzeltmeleri, db.ogun_malzemeleri], async () => {
    const kullanim =
      (await db.alimlar.where('besin_id').equals(id).count()) +
      (await db.stok_duzeltmeleri.where('besin_id').equals(id).count()) +
      (await db.ogun_malzemeleri.where('besin_id').equals(id).count())
    if (kullanim > 0) throw new KullaniciHatasi('Bu besin alım, sayım ya da öğün kayıtlarında geçtiği için silinemez.')
    await db.takma_adlar.where('besin_id').equals(id).delete()
    await db.besinler.delete(id)
  })
}

// ---- Plan, öğün, profil (3. aşama) ----

// Plan içe aktarma. Kural: yeni plan, kapsadığı günlerdeki HENÜZ YENMEMİŞ ('bekliyor') öğünlerin
// yerine geçer. Yenmiş, kısmen yenmiş ya da atlanmış öğünler silinmez, çünkü onlar stok geçmişidir:
// silinirlerse yenen yulaf "geri gelmiş" gibi stok yanlış yükselir.
export async function planKaydet(
  db: DiyetDB,
  plan: GelenPlan,
  eslesmeler: Map<string, Eslesme>,
  simdi = new Date(),
) {
  return db.transaction(
    'rw',
    [db.besinler, db.takma_adlar, db.planlar, db.ogunler, db.ogun_malzemeleri],
    async () => {
      // 1) Her malzeme adını bir besin_id'ye çevir.
      const idler = new Map<string, number>()
      let yeniBesin = 0
      for (const ad of planMalzemeAdlari(plan)) {
        const var_ = await besinBul(db, ad)
        if (var_) {
          idler.set(ad, var_.id)
          continue
        }
        const e = eslesmeler.get(ad) ?? { tur: 'yeni' }
        if (e.tur === 'mevcut') {
          await db.takma_adlar.add({ ad, besin_id: e.besin_id }) // bir dahaki sefere otomatik eşleşsin
          idler.set(ad, e.besin_id)
        } else {
          idler.set(ad, await db.besinler.add({ ad }))
          yeniBesin++
        }
      }

      // 2) Aynı günlerdeki bekleyen öğünleri kaldır.
      const tarihler = plan.gunler.map((g) => g.tarih)
      const eskiler = await db.ogunler.where('tarih').anyOf(tarihler).filter((o) => o.durum === 'bekliyor').toArray()
      const eskiIdler = eskiler.map((o) => o.id)
      await db.ogun_malzemeleri.where('ogun_id').anyOf(eskiIdler).delete()
      await db.ogunler.bulkDelete(eskiIdler)

      // 3) Yeni planı yaz.
      const planId = await db.planlar.add({
        hafta_baslangic: plan.hafta_baslangic,
        olusturma_tarihi: simdi.toISOString(),
      })
      let ogunSayisi = 0
      for (const gun of plan.gunler) {
        for (const o of gun.ogunler) {
          const ogunId = await db.ogunler.add({
            plan_id: planId,
            tarih: gun.tarih,
            ogun_tipi: o.ogun_tipi,
            ad: o.ad,
            tarif_notu: o.tarif_notu,
            durum: 'bekliyor',
            oran: 0,
          })
          ogunSayisi++
          await db.ogun_malzemeleri.bulkAdd(
            o.malzemeler.map((m) => ({ ogun_id: ogunId, besin_id: idler.get(adNormalizeEt(m.ad))!, gram: m.gram })),
          )
        }
      }
      return { planId, ogunSayisi, yeniBesin, degistirilen: eskiIdler.length }
    },
  )
}

export async function ogunDurumuAyarla(db: DiyetDB, ogunId: number, durum: OgunDurumu, oran = 0) {
  const o = durum === 'yedim' ? 1 : durum === 'kismen' ? Math.min(1, Math.max(0, oran)) : 0
  await db.ogunler.update(ogunId, { durum, oran: o })
}

export const BOS_PROFIL: Profil = {
  id: 1,
  cinsiyet: 'belirtilmedi',
  hedef: '',
  sevmedikleri: [],
  alerjiler: [],
  notlar: '',
}

export async function profilKaydet(db: DiyetDB, p: Omit<Profil, 'id'>) {
  await db.profil.put({ ...p, id: 1 })
}
