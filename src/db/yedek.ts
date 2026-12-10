// Tüm veritabanını tek bir JSON dosyasına yazma ve geri yükleme.
// Veri yalnızca telefonda olduğu için bu dosya tek güvence: telefon değişirse ya da
// tarayıcı verisi silinirse buradan geri dönülür.
import { z } from '../lib/zodTr'
import { OGUN_TIPLERI } from './tipler'
import type { DiyetDB } from './db'


const id = z.number().int().positive()
const tarih = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih YYYY-AA-GG biçiminde olmalı')
const gram = z.number().finite()

const semalar = {
  besinler: z.object({
    id,
    ad: z.string().min(1),
    kcal_100g: z.number().nonnegative().optional(),
    adet_gram: z.number().positive().optional(),
  }),
  takma_adlar: z.object({ id, ad: z.string().min(1), besin_id: id }),
  profil: z.object({
    id: z.literal(1),
    yas: z.number().optional(),
    boy: z.number().optional(),
    kilo: z.number().optional(),
    cinsiyet: z.enum(['kadin', 'erkek', 'belirtilmedi']),
    hedef: z.string(),
    kalori_hedefi: z.number().optional(),
    sevmedikleri: z.array(z.string()),
    alerjiler: z.array(z.string()),
    notlar: z.string(),
  }),
  planlar: z.object({ id, hafta_baslangic: tarih, olusturma_tarihi: z.string() }),
  ogunler: z.object({
    id,
    plan_id: id,
    tarih,
    ogun_tipi: z.enum(OGUN_TIPLERI),
    ad: z.string(),
    tarif_notu: z.string(),
    durum: z.enum(['bekliyor', 'yedim', 'kismen', 'atlandi']),
    oran: z.number().min(0).max(1),
  }),
  ogun_malzemeleri: z.object({ id, ogun_id: id, besin_id: id, gram }),
  alimlar: z.object({ id, tarih, besin_id: id, gram, not: z.string() }),
  stok_duzeltmeleri: z.object({ id, tarih, besin_id: id, gram_fark: gram, sebep: z.string() }),
}

export const TABLOLAR = Object.keys(semalar) as (keyof typeof semalar)[]

export const yedekSemasi = z.object({
  uygulama: z.literal('diyet-stok', { error: 'Bu dosya bu uygulamanın yedeği değil.' }),
  surum: z.literal(1, { error: 'Bu yedek dosyasının sürümü desteklenmiyor.' }),
  olusturma: z.string(),
  tablolar: z.object({
    besinler: z.array(semalar.besinler),
    takma_adlar: z.array(semalar.takma_adlar),
    profil: z.array(semalar.profil).max(1),
    planlar: z.array(semalar.planlar),
    ogunler: z.array(semalar.ogunler),
    ogun_malzemeleri: z.array(semalar.ogun_malzemeleri),
    alimlar: z.array(semalar.alimlar),
    stok_duzeltmeleri: z.array(semalar.stok_duzeltmeleri),
  }),
})

export type Yedek = z.infer<typeof yedekSemasi>

export async function yedekOlustur(db: DiyetDB, simdi = new Date()): Promise<Yedek> {
  const tablolar = Object.fromEntries(
    await Promise.all(TABLOLAR.map(async (t) => [t, await db.table(t).toArray()] as const)),
  ) as Yedek['tablolar']
  return { uygulama: 'diyet-stok', surum: 1, olusturma: simdi.toISOString(), tablolar }
}

export type CozumSonucu = { ok: true; yedek: Yedek } | { ok: false; hata: string }

// Metni JSON olarak okur ve şemaya göre doğrular. Hata mesajı hangi alanda sorun olduğunu söyler:
// örn. "tablolar.alimlar.3.gram: Geçersiz değer…"
export function yedekCoz(metin: string): CozumSonucu {
  let ham: unknown
  try {
    ham = JSON.parse(metin)
  } catch {
    return { ok: false, hata: 'Dosya okunamadı: geçerli bir JSON değil.' }
  }
  const s = yedekSemasi.safeParse(ham)
  if (!s.success) {
    const ilk = s.error.issues[0]
    const yol = ilk.path.join('.')
    return { ok: false, hata: yol ? `${yol}: ${ilk.message}` : ilk.message }
  }
  // Şemanın tek tek kayıtlara bakarak yakalayamadığı tutarlılık: başka kayda verilen id'ler var mı?
  const t = s.data.tablolar
  const besinIdleri = new Set(t.besinler.map((b) => b.id))
  const ogunIdleri = new Set(t.ogunler.map((o) => o.id))
  const planIdleri = new Set(t.planlar.map((p) => p.id))
  const kopuk =
    [...t.alimlar, ...t.stok_duzeltmeleri, ...t.ogun_malzemeleri, ...t.takma_adlar].find(
      (k) => !besinIdleri.has(k.besin_id),
    ) ??
    t.ogun_malzemeleri.find((m) => !ogunIdleri.has(m.ogun_id)) ??
    t.ogunler.find((o) => !planIdleri.has(o.plan_id))
  if (kopuk) return { ok: false, hata: 'Yedek bozuk: var olmayan bir kayda bağlı kayıtlar içeriyor.' }
  return { ok: true, yedek: s.data }
}

// Mevcut verinin TAMAMINI siler ve yedektekini yazar. Tek transaction: yarıda kalırsa hiçbir şey değişmez.
export async function yedekYukle(db: DiyetDB, yedek: Yedek) {
  await db.transaction('rw', TABLOLAR, async () => {
    for (const t of TABLOLAR) {
      await db.table(t).clear()
      await db.table(t).bulkAdd(yedek.tablolar[t])
    }
  })
}

export function yedekDosyaAdi(simdi = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `diyet-yedek-${simdi.getFullYear()}-${p(simdi.getMonth() + 1)}-${p(simdi.getDate())}.json`
}
