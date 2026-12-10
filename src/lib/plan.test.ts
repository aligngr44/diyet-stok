import { describe, expect, it } from 'vitest'
import type { Besin, Profil } from '../db/tipler'
import { benzerBesinler, eslestirmeHazirla, varsayilanEslesme } from './eslestirme'
import { type GelenPlan, jsonAyikla, planCoz, yolYaz } from './planJson'
import { promptOlustur } from './prompt'

const gecerli = {
  hafta_baslangic: '2026-12-14',
  gunler: [
    {
      tarih: '2026-12-14',
      ogunler: [
        {
          ogun_tipi: 'kahvalti',
          ad: 'Yulaf lapası',
          tarif_notu: 'Pişir',
          malzemeler: [
            { ad: 'Yulaf Ezmesi', gram: 40 },
            { ad: 'süt', gram: 200 },
          ],
        },
        { ogun_tipi: 'aksam', ad: 'Omlet', malzemeler: [{ ad: 'yumurta', gram: 110 }] },
      ],
    },
  ],
}

describe('jsonAyikla', () => {
  it('```json bloğunu ve etrafındaki metni temizler', () => {
    const metin = 'İşte planın:\n```json\n{"a": 1}\n```\nAfiyet olsun!'
    expect(jsonAyikla(metin)).toBe('{"a": 1}')
  })
  it('dil etiketi olmayan bloğu da alır', () => {
    expect(jsonAyikla('```\n{"a":2}\n```')).toBe('{"a":2}')
  })
  it('blok yoksa ilk { ile son } arasını alır', () => {
    expect(jsonAyikla('Tabii! {"a": {"b": 1}} Başka bir şey?')).toBe('{"a": {"b": 1}}')
  })
})

describe('planCoz', () => {
  it('geçerli planı kabul eder, eksik tarif notunu boş yapar', () => {
    const s = planCoz('```json\n' + JSON.stringify(gecerli) + '\n```')
    expect(s.ok).toBe(true)
    if (s.ok) expect(s.plan.gunler[0].ogunler[1].tarif_notu).toBe('')
  })

  it('boş metin', () => {
    expect(planCoz('  ')).toEqual({ ok: false, hatalar: ['Önce Claude’dan gelen cevabı yapıştır.'] })
  })

  it('JSON olmayan metin', () => {
    const s = planCoz('Üzgünüm, plan hazırlayamadım.')
    expect(s.ok).toBe(false)
    if (!s.ok) expect(s.hatalar[0]).toContain('geçerli bir JSON bulunamadı')
  })

  it('hatalı alanı Türkçe ve okunur yolla gösterir', () => {
    const bozuk = structuredClone(gecerli) as unknown as { gunler: { ogunler: { malzemeler: { gram: unknown }[]; ogun_tipi: string }[] }[] }
    bozuk.gunler[0].ogunler[0].malzemeler[1].gram = '200g'
    bozuk.gunler[0].ogunler[1].ogun_tipi = 'brunch'
    const s = planCoz(JSON.stringify(bozuk))
    expect(s.ok).toBe(false)
    if (s.ok) return
    expect(s.hatalar).toContain('1. gün › 1. öğün › 2. malzeme › gram: Gram bir sayı olmalı')
    expect(s.hatalar.some((h) => h.startsWith('1. gün › 2. öğün › ogun_tipi: Öğün tipi şunlardan biri'))).toBe(true)
  })

  it('haftanın dışındaki günü reddeder', () => {
    const disarida = { ...gecerli, gunler: [{ ...gecerli.gunler[0], tarih: '2026-12-21' }] }
    const s = planCoz(JSON.stringify(disarida))
    expect(s.ok).toBe(false)
    if (!s.ok) expect(s.hatalar[0]).toContain('bu haftanın dışında')
  })
})

describe('yolYaz', () => {
  it('dizinleri sıra sayısına çevirir', () => {
    expect(yolYaz(['gunler', 2, 'ogunler', 0, 'ad'])).toBe('3. gün › 1. öğün › ad')
    expect(yolYaz(['hafta_baslangic'])).toBe('hafta_baslangic')
  })
})

describe('eşleştirme', () => {
  const besinler: Besin[] = [
    { id: 1, ad: 'yulaf' },
    { id: 2, ad: 'süt' },
    { id: 3, ad: 'beyaz peynir' },
  ]
  const plan = gecerli as GelenPlan

  it('bilinen adı ve takma adı otomatik eşler, bilinmeyeni sorar', () => {
    const d = eslestirmeHazirla(plan, besinler, [])
    expect(d.otomatik.get('süt')).toBe(2)
    expect(d.bilinmeyen).toEqual(['yulaf ezmesi', 'yumurta'])

    const d2 = eslestirmeHazirla(plan, besinler, [{ id: 1, ad: 'yulaf ezmesi', besin_id: 1 }])
    expect(d2.otomatik.get('yulaf ezmesi')).toBe(1)
    expect(d2.bilinmeyen).toEqual(['yumurta'])
  })

  it('benzer besin önerir', () => {
    expect(benzerBesinler('Yulaf ezmesi', besinler).map((b) => b.id)).toEqual([1])
    expect(benzerBesinler('tam yağlı peynir', besinler).map((b) => b.id)).toEqual([3])
    expect(benzerBesinler('kinoa', besinler)).toEqual([])
  })

  it('varsayılan: içeren aday varsa ona bağla, yoksa yeni besin', () => {
    expect(varsayilanEslesme('yulaf ezmesi', besinler)).toEqual({ tur: 'mevcut', besin_id: 1 })
    expect(varsayilanEslesme('tam yağlı peynir', besinler)).toEqual({ tur: 'yeni' }) // zayıf benzerlik: kullanıcı seçsin
    expect(varsayilanEslesme('kinoa', besinler)).toEqual({ tur: 'yeni' })
  })
})

describe('promptOlustur', () => {
  const profil: Profil = {
    id: 1,
    yas: 30,
    boy: 175,
    kilo: 80,
    cinsiyet: 'erkek',
    hedef: 'kilo vermek',
    kalori_hedefi: 2000,
    sevmedikleri: ['brokoli'],
    alerjiler: ['fıstık'],
    notlar: '',
  }
  const metin = promptOlustur({
    profil,
    stok: [
      { ad: 'yumurta', gram: 440 },
      { ad: 'süt', gram: 999.6 },
    ],
    besinAdlari: ['yumurta', 'süt', 'yulaf'],
    haftaBaslangic: '2026-12-14',
  })

  it('profil, stok ve besin adlarını içerir', () => {
    expect(metin).toContain('2026-12-14 – 2026-12-20')
    expect(metin).toContain('- Kilo: 80 kg')
    expect(metin).toContain('KESİNLİKLE kullanma): fıstık')
    expect(metin).toContain('- süt: 1000 g\n- yumurta: 440 g') // alfabetik ve yuvarlanmış
    expect(metin).toContain('süt, yulaf, yumurta')
  })

  it('istenen talimatların hepsi var', () => {
    for (const t of [
      'Malzeme adlarını mümkünse',
      'Stokta olanları önceliklendir',
      'Tüm miktarları gram ver',
      'Açıklama yazma, sadece JSON',
    ]) {
      expect(metin).toContain(t)
    }
  })

  it('içindeki örnek JSON, uygulamanın kendi doğrulamasından geçer', () => {
    const s = planCoz(metin.slice(metin.indexOf('{')))
    expect(s.ok).toBe(true)
  })

  it('profil yoksa da çalışır', () => {
    expect(promptOlustur({ stok: [], besinAdlari: [], haftaBaslangic: '2026-12-14' })).toContain('(profil girilmemiş)')
  })
})
