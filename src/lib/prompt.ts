// Claude'a yapıştırılacak metni üretir (saf fonksiyon: aynı girdi → aynı metin, test edilebilir).
import type { Profil } from '../db/tipler'
import { OGUN_TIPLERI } from '../db/tipler'
import { tarihEkle } from './tarih'

export interface PromptGirdisi {
  profil?: Profil
  stok: { ad: string; gram: number }[] // yalnızca elde olanlar
  besinAdlari: string[]
  haftaBaslangic: string
}

const CINSIYET: Record<Profil['cinsiyet'], string> = { kadin: 'kadın', erkek: 'erkek', belirtilmedi: 'belirtilmedi' }

function profilSatirlari(p?: Profil): string[] {
  if (!p) return ['- (profil girilmemiş)']
  const s: string[] = []
  if (p.yas) s.push(`- Yaş: ${p.yas}`)
  s.push(`- Cinsiyet: ${CINSIYET[p.cinsiyet]}`)
  if (p.boy) s.push(`- Boy: ${p.boy} cm`)
  if (p.kilo) s.push(`- Kilo: ${p.kilo} kg`)
  if (p.hedef) s.push(`- Hedef: ${p.hedef}`)
  if (p.kalori_hedefi) s.push(`- Günlük kalori hedefi: ${p.kalori_hedefi} kcal`)
  s.push(`- Alerjiler (KESİNLİKLE kullanma): ${p.alerjiler.length ? p.alerjiler.join(', ') : 'yok'}`)
  s.push(`- Sevmedikleri (kullanma): ${p.sevmedikleri.length ? p.sevmedikleri.join(', ') : 'yok'}`)
  if (p.notlar.trim()) s.push(`- Notlar: ${p.notlar.trim()}`)
  return s
}

export function promptOlustur(g: PromptGirdisi): string {
  const bitis = tarihEkle(g.haftaBaslangic, 6)
  const stok = [...g.stok].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
  const adlar = [...g.besinAdlari].sort((a, b) => a.localeCompare(b, 'tr'))
  const ornek = {
    hafta_baslangic: g.haftaBaslangic,
    gunler: [
      {
        tarih: g.haftaBaslangic,
        ogunler: [
          {
            ogun_tipi: 'kahvalti',
            ad: 'Yulaf lapası',
            tarif_notu: 'Sütle 5 dk pişir, üstüne muz dilimle.',
            malzemeler: [
              { ad: 'yulaf', gram: 40 },
              { ad: 'süt', gram: 200 },
            ],
          },
        ],
      },
    ],
  }

  return [
    `${g.haftaBaslangic} – ${bitis} arası 7 günlük bir diyet planı hazırla.`,
    '',
    'PROFİLİM',
    ...profilSatirlari(g.profil),
    '',
    'ŞU AN ELİMDEKİ STOK (gram)',
    ...(stok.length ? stok.map((s) => `- ${s.ad}: ${Math.round(s.gram)} g`) : ['- (stok boş)']),
    '',
    'BİLİNEN BESİN ADLARI',
    adlar.length ? adlar.join(', ') : '(henüz yok)',
    '',
    'KURALLAR',
    '- Malzeme adlarını mümkünse yukarıdaki bilinen besin adları listesinden kullan, aynen yazıldığı gibi.',
    '- Stokta olanları önceliklendir.',
    '- Tüm miktarları gram ver (adet, kaşık, bardak değil; örn. 1 yumurta ≈ 55 g).',
    `- ogun_tipi şunlardan biri olmalı: ${OGUN_TIPLERI.join(', ')}.`,
    `- Her gün için bir kayıt olsun, tarihler ${g.haftaBaslangic} ile ${bitis} arasında.`,
    '- Açıklama yazma, sadece JSON.',
    '',
    'Cevabın yalnızca şu biçimde tek bir JSON nesnesi olsun:',
    JSON.stringify(ornek, null, 2),
  ].join('\n')
}
