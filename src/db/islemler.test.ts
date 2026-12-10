import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { besinStogu } from '../lib/stok'
import { DiyetDB } from './db'
import { alimEkle, besinGuncelle, besinSil, fireKaydet, ogunDurumuAyarla, planKaydet, sayimKaydet } from './islemler'
import { stokGirdisiYukle } from './sorgular'
import { yedekCoz, yedekOlustur, yedekYukle } from './yedek'

let db: DiyetDB
let sayac = 0
beforeEach(() => {
  db = new DiyetDB(`test-islem-${sayac++}`)
})
afterEach(async () => {
  await db.delete()
})

const stok = async (id: number) => besinStogu(await stokGirdisiYukle(db), id)

describe('alimEkle', () => {
  it('yeni besini normalize adla oluşturur, var olanı tekrar kullanır', async () => {
    const a = await alimEkle(db, { besinAdi: '  Yulaf ', gram: 500 })
    const b = await alimEkle(db, { besinAdi: 'YULAF', gram: 250 })
    expect(a.besin.ad).toBe('yulaf')
    expect(b.besin.id).toBe(a.besin.id)
    expect(await db.besinler.count()).toBe(1)
    expect(await stok(a.besin.id)).toBe(750)
  })

  it('adet gramını ilk kez öğrenince besine yazar', async () => {
    const { besin } = await alimEkle(db, { besinAdi: 'yumurta', gram: 550, adetGram: 55 })
    expect((await db.besinler.get(besin.id))?.adet_gram).toBe(55)
  })

  it('sıfır miktarı reddeder', async () => {
    await expect(alimEkle(db, { besinAdi: 'süt', gram: 0 })).rejects.toThrow('sıfırdan büyük')
    expect(await db.besinler.count()).toBe(0) // transaction: besin de oluşmadı
  })
})

describe('sayım ve fire', () => {
  it('sayım farkı düzeltme olarak yazar, stok sayılana eşitlenir', async () => {
    const { besin } = await alimEkle(db, { besinAdi: 'pirinç', gram: 1000 })
    expect(await sayimKaydet(db, besin.id, 700)).toBe(-300)
    expect(await stok(besin.id)).toBe(700)
    expect(await sayimKaydet(db, besin.id, 700)).toBe(0) // fark yoksa kayıt yok
    expect(await db.stok_duzeltmeleri.count()).toBe(1)
  })

  it('fire stoktan düşer', async () => {
    const { besin } = await alimEkle(db, { besinAdi: 'süt', gram: 1000 })
    await fireKaydet(db, besin.id, 200)
    expect(await stok(besin.id)).toBe(800)
  })
})

describe('besin düzenleme', () => {
  it('başka besinin adını almaya izin vermez', async () => {
    const a = await alimEkle(db, { besinAdi: 'yulaf', gram: 1 })
    await alimEkle(db, { besinAdi: 'süt', gram: 1 })
    await expect(besinGuncelle(db, a.besin.id, { ad: 'Süt' })).rejects.toThrow('zaten var')
  })

  it('kayıtlarda geçen besini silmez, kullanılmayanı siler', async () => {
    const { besin } = await alimEkle(db, { besinAdi: 'yulaf', gram: 1 })
    await expect(besinSil(db, besin.id)).rejects.toThrow('silinemez')
    const bos = await db.besinler.add({ ad: 'kinoa' })
    await besinSil(db, bos)
    expect(await db.besinler.get(bos)).toBeUndefined()
  })
})

describe('yedek', () => {
  it('dışa aktarılan yedek geri yüklenince aynı veri döner', async () => {
    const { besin } = await alimEkle(db, { besinAdi: 'yumurta', gram: 550, adetGram: 55 })
    await sayimKaydet(db, besin.id, 440)
    const yedek = await yedekOlustur(db)
    const metin = JSON.stringify(yedek)

    await alimEkle(db, { besinAdi: 'süt', gram: 1000 }) // yedekten sonra eklenen veri
    const cozum = yedekCoz(metin)
    expect(cozum.ok).toBe(true)
    if (!cozum.ok) return
    await yedekYukle(db, cozum.yedek)

    expect(await db.besinler.count()).toBe(1)
    expect(await stok(besin.id)).toBe(440)
  })

  it('JSON olmayan metni reddeder', () => {
    expect(yedekCoz('merhaba')).toEqual({ ok: false, hata: 'Dosya okunamadı: geçerli bir JSON değil.' })
  })

  it('başka uygulamanın dosyasını reddeder', () => {
    const s = yedekCoz('{"uygulama":"baska"}')
    expect(s.ok).toBe(false)
    if (!s.ok) expect(s.hata).toContain('bu uygulamanın yedeği değil')
  })

  it('hatalı alanın yerini söyler', async () => {
    await alimEkle(db, { besinAdi: 'süt', gram: 1000 })
    const y = await yedekOlustur(db)
    ;(y.tablolar.alimlar[0] as { gram: unknown }).gram = 'çok'
    const s = yedekCoz(JSON.stringify(y))
    expect(s.ok).toBe(false)
    if (!s.ok) expect(s.hata).toMatch(/^tablolar\.alimlar\.0\.gram: /)
  })

  it('var olmayan besine bağlı kaydı reddeder', async () => {
    await alimEkle(db, { besinAdi: 'süt', gram: 1000 })
    const y = await yedekOlustur(db)
    y.tablolar.besinler = []
    const s = yedekCoz(JSON.stringify(y))
    expect(s.ok).toBe(false)
  })
})

describe('planKaydet', () => {
  const plan = (tarih: string, malzemeAdi = 'Yulaf Ezmesi') =>
    ({
      hafta_baslangic: '2026-12-14',
      gunler: [
        {
          tarih,
          ogunler: [
            {
              ogun_tipi: 'kahvalti' as const,
              ad: 'Lapa',
              tarif_notu: '',
              malzemeler: [
                { ad: malzemeAdi, gram: 40 },
                { ad: 'süt', gram: 200 },
              ],
            },
          ],
        },
      ],
    })

  it('eşleşmeleri uygular, takma adı hatırlar, yeni besini ekler', async () => {
    const { besin: yulaf } = await alimEkle(db, { besinAdi: 'yulaf', gram: 500 })
    const e = new Map([['yulaf ezmesi', { tur: 'mevcut' as const, besin_id: yulaf.id }]])
    const s = await planKaydet(db, plan('2026-12-14'), e)
    expect(s).toMatchObject({ ogunSayisi: 1, yeniBesin: 1, degistirilen: 0 }) // "süt" yeni
    expect(await db.takma_adlar.where('ad').equals('yulaf ezmesi').first()).toMatchObject({ besin_id: yulaf.id })

    // İkinci aktarımda takma ad sayesinde sorulmadan eşleşir.
    const s2 = await planKaydet(db, plan('2026-12-15'), new Map())
    expect(s2.yeniBesin).toBe(0)
    expect(await db.besinler.count()).toBe(2)
  })

  it('aynı gündeki bekleyen öğünü değiştirir, yeneni korur (stok bozulmaz)', async () => {
    const { besin: yulaf } = await alimEkle(db, { besinAdi: 'yulaf', gram: 500 })
    await planKaydet(db, plan('2026-12-14', 'yulaf'), new Map())
    const [ilk] = await db.ogunler.toArray()
    await ogunDurumuAyarla(db, ilk.id, 'yedim')
    expect(await stok(yulaf.id)).toBe(460)

    // Aynı gün için iki kez daha plan aktar.
    await planKaydet(db, plan('2026-12-14', 'yulaf'), new Map())
    const s = await planKaydet(db, plan('2026-12-14', 'yulaf'), new Map())
    expect(s.degistirilen).toBe(1) // yalnızca bir önceki bekleyen öğün
    const ogunler = await db.ogunler.toArray()
    expect(ogunler.map((o) => o.durum).sort()).toEqual(['bekliyor', 'yedim'])
    expect(await stok(yulaf.id)).toBe(460) // yenen öğün hâlâ sayılıyor
  })
})

describe('ogunDurumuAyarla', () => {
  it('kısmen oranını sıkıştırır, yedim/atlandı oranı sabitler', async () => {
    const planId = await db.planlar.add({ hafta_baslangic: '2026-12-14', olusturma_tarihi: '' })
    const id = await db.ogunler.add({ plan_id: planId, tarih: '2026-12-14', ogun_tipi: 'ogle', ad: 'x', tarif_notu: '', durum: 'bekliyor', oran: 0 })
    await ogunDurumuAyarla(db, id, 'kismen', 1.4)
    expect((await db.ogunler.get(id))?.oran).toBe(1)
    await ogunDurumuAyarla(db, id, 'atlandi', 0.5)
    expect(await db.ogunler.get(id)).toMatchObject({ durum: 'atlandi', oran: 0 })
  })
})
