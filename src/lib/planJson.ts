// Claude'dan gelen haftalık planın metinden ayıklanması ve doğrulanması (saf fonksiyonlar).
import { z } from './zodTr'
import { OGUN_TIPLERI } from '../db/tipler'
import { tarihEkle } from './tarih'


const tarih = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih YYYY-AA-GG biçiminde olmalı (örn. 2026-12-14)')

export const planSemasi = z
  .object({
    hafta_baslangic: tarih,
    gunler: z
      .array(
        z.object({
          tarih,
          ogunler: z.array(
            z.object({
              ogun_tipi: z.enum(OGUN_TIPLERI, {
                error: `Öğün tipi şunlardan biri olmalı: ${OGUN_TIPLERI.join(', ')}`,
              }),
              ad: z.string().trim().min(1, 'Öğün adı boş olamaz'),
              tarif_notu: z.string().optional().default(''),
              malzemeler: z.array(
                z.object({
                  ad: z.string().trim().min(1, 'Malzeme adı boş olamaz'),
                  gram: z.number({ error: 'Gram bir sayı olmalı' }).positive('Gram sıfırdan büyük olmalı'),
                }),
              ),
            }),
          ),
        }),
      )
      .min(1, 'En az bir gün olmalı'),
  })
  // Tek tek alanlara bakan kuralların yakalayamadığı: günler o haftanın içinde mi?
  .superRefine((p, ctx) => {
    const son = tarihEkle(p.hafta_baslangic, 6)
    p.gunler.forEach((g, i) => {
      if (g.tarih < p.hafta_baslangic || g.tarih > son) {
        ctx.addIssue({
          code: 'custom',
          path: ['gunler', i, 'tarih'],
          message: `${g.tarih} bu haftanın dışında (${p.hafta_baslangic} – ${son})`,
        })
      }
    })
  })

export type GelenPlan = z.infer<typeof planSemasi>

// Claude bazen JSON'u ```json bloğuna koyar ya da önüne/arkasına cümle ekler.
// Önce kod bloğunu ararız; yoksa ilk "{" ile son "}" arasını alırız.
export function jsonAyikla(metin: string): string {
  const blok = metin.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const aday = blok ? blok[1] : metin
  const bas = aday.indexOf('{')
  const son = aday.lastIndexOf('}')
  return bas >= 0 && son > bas ? aday.slice(bas, son + 1) : aday.trim()
}

// ['gunler', 2, 'ogunler', 0, 'malzemeler', 1, 'gram'] → "3. gün › 1. öğün › 2. malzeme › gram"
const SIRA_ADI: Record<string, string> = { gunler: 'gün', ogunler: 'öğün', malzemeler: 'malzeme' }
export function yolYaz(yol: PropertyKey[]): string {
  const parcalar: string[] = []
  for (let i = 0; i < yol.length; i++) {
    const p = yol[i]
    const sonraki = yol[i + 1]
    if (typeof p === 'string' && SIRA_ADI[p] && typeof sonraki === 'number') {
      parcalar.push(`${sonraki + 1}. ${SIRA_ADI[p]}`)
      i++
    } else {
      parcalar.push(String(p))
    }
  }
  return parcalar.join(' › ')
}

export type PlanCozumu = { ok: true; plan: GelenPlan } | { ok: false; hatalar: string[] }

export function planCoz(metin: string): PlanCozumu {
  if (!metin.trim()) return { ok: false, hatalar: ['Önce Claude’dan gelen cevabı yapıştır.'] }
  let ham: unknown
  try {
    ham = JSON.parse(jsonAyikla(metin))
  } catch {
    return {
      ok: false,
      hatalar: ['Metnin içinde geçerli bir JSON bulunamadı. Claude’un cevabının tamamını kopyaladığından emin ol.'],
    }
  }
  const s = planSemasi.safeParse(ham)
  if (s.success) return { ok: true, plan: s.data }
  // İlk 5 hatayı göster; 40 satır hata kimseye yardım etmez.
  const hatalar = s.error.issues.slice(0, 5).map((i) => (i.path.length ? `${yolYaz(i.path)}: ${i.message}` : i.message))
  if (s.error.issues.length > 5) hatalar.push(`…ve ${s.error.issues.length - 5} hata daha`)
  return { ok: false, hatalar }
}
