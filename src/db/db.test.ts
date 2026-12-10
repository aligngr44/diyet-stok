// Gerçek IndexedDB tarayıcıda var; Node'da testler için bellekte çalışan bir kopyasını kullanıyoruz.
import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { besinStogu } from '../lib/stok'
import { DiyetDB } from './db'
import { besinBul, stokGirdisiYukle } from './sorgular'

let db: DiyetDB
afterEach(async () => {
  await db.delete()
})

describe('veritabanı', () => {
  it('besin adı benzersizdir', async () => {
    db = new DiyetDB('test-benzersiz')
    await db.besinler.add({ ad: 'yulaf' })
    await expect(db.besinler.add({ ad: 'yulaf' })).rejects.toThrow()
  })

  it('takma ad üzerinden besini bulur', async () => {
    db = new DiyetDB('test-takma')
    const id = await db.besinler.add({ ad: 'yulaf' })
    await db.takma_adlar.add({ ad: 'yulaf ezmesi', besin_id: id })
    expect((await besinBul(db, 'Yulaf Ezmesi'))?.id).toBe(id)
    expect((await besinBul(db, 'YULAF'))?.id).toBe(id)
    expect(await besinBul(db, 'pirinç')).toBeUndefined()
  })

  it('kayıtlı olaylardan stok hesaplanır', async () => {
    db = new DiyetDB('test-stok')
    const yulaf = await db.besinler.add({ ad: 'yulaf' })
    const plan = await db.planlar.add({ hafta_baslangic: '2026-12-07', olusturma_tarihi: '' })
    const ogun = await db.ogunler.add({
      plan_id: plan,
      tarih: '2026-12-08',
      ogun_tipi: 'kahvalti',
      ad: 'Yulaf lapası',
      tarif_notu: '',
      durum: 'yedim',
      oran: 1,
    })
    await db.ogun_malzemeleri.add({ ogun_id: ogun, besin_id: yulaf, gram: 40 })
    await db.alimlar.add({ tarih: '2026-12-07', besin_id: yulaf, gram: 500, not: '' })
    await db.stok_duzeltmeleri.add({ tarih: '2026-12-09', besin_id: yulaf, gram_fark: -20, sebep: 'sayım' })

    expect(besinStogu(await stokGirdisiYukle(db), yulaf)).toBe(440)
  })
})
