import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '../db/db'
import { planKaydet } from '../db/islemler'
import { stokGirdisiYukle } from '../db/sorgular'
import { OGUN_ETIKETLERI } from '../db/tipler'
import { onerilenHaftaBaslangici } from '../lib/arama'
import { gramYaz, gunBasligi } from '../lib/bicim'
import { benzerBesinler, type Eslesme, eslestirmeHazirla, varsayilanEslesme } from '../lib/eslestirme'
import { adNormalizeEt } from '../lib/metin'
import { type GelenPlan, planCoz } from '../lib/planJson'
import { promptOlustur } from '../lib/prompt'
import { stokHesapla } from '../lib/stok'
import { tarihStr } from '../lib/tarih'
import { Alan, Bolum, Buton, Etiket, Liste, MetinAlani, Secim } from '../ui'

export default function PlanAl({ bitti }: { bitti: () => void }) {
  const veri = useLiveQuery(async () => {
    const [profil, besinler, takmaAdlar, planlar, girdi] = await Promise.all([
      db.profil.get(1),
      db.besinler.toArray(),
      db.takma_adlar.toArray(),
      db.planlar.toArray(),
      stokGirdisiYukle(db),
    ])
    return { profil, besinler, takmaAdlar, planlar, girdi }
  })

  const [baslangic, setBaslangic] = useState<string | null>(null)
  const [kopyaDurumu, setKopyaDurumu] = useState<'' | 'tamam' | 'hata'>('')
  const [cevap, setCevap] = useState('')
  const [hatalar, setHatalar] = useState<string[]>([])
  const [plan, setPlan] = useState<GelenPlan | null>(null)
  const [eslesmeler, setEslesmeler] = useState<Map<string, Eslesme>>(new Map())
  const [kaydediliyor, setKaydediliyor] = useState(false)

  const bugun = tarihStr()
  const hafta = baslangic ?? (veri ? onerilenHaftaBaslangici(veri.planlar, bugun) : bugun)

  const prompt = useMemo(() => {
    if (!veri) return ''
    const stok = stokHesapla(veri.girdi)
    return promptOlustur({
      profil: veri.profil,
      stok: veri.besinler.filter((b) => (stok.get(b.id) ?? 0) >= 1).map((b) => ({ ad: b.ad, gram: stok.get(b.id)! })),
      besinAdlari: veri.besinler.map((b) => b.ad),
      haftaBaslangic: hafta,
    })
  }, [veri, hafta])

  const durum = useMemo(
    () => (plan && veri ? eslestirmeHazirla(plan, veri.besinler, veri.takmaAdlar) : null),
    [plan, veri],
  )

  // Bu günlerde yenisiyle değişecek bekleyen öğün sayısı (yalnızca bilgi için).
  const degisecek = useMemo(() => {
    if (!plan || !veri) return 0
    const tarihler = new Set(plan.gunler.map((g) => g.tarih))
    return veri.girdi.ogunler.filter((o) => tarihler.has(o.tarih) && o.durum === 'bekliyor').length
  }, [plan, veri])

  if (!veri) return null

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(prompt)
      setKopyaDurumu('tamam')
    } catch {
      setKopyaDurumu('hata') // panoya erişim yoksa metni gösterip elle kopyalatırız
    }
  }

  function kontrolEt() {
    const s = planCoz(cevap)
    if (!s.ok) {
      setHatalar(s.hatalar)
      setPlan(null)
      return
    }
    setHatalar([])
    const d = eslestirmeHazirla(s.plan, veri!.besinler, veri!.takmaAdlar)
    setEslesmeler(new Map(d.bilinmeyen.map((ad) => [ad, varsayilanEslesme(ad, veri!.besinler)])))
    setPlan(s.plan)
  }

  async function kaydet() {
    if (!plan) return
    setKaydediliyor(true)
    try {
      await planKaydet(db, plan, eslesmeler)
      bitti()
    } catch {
      setHatalar(['Plan kaydedilemedi. Tekrar dene.'])
      setKaydediliyor(false)
    }
  }

  const ogunSayisi = plan?.gunler.reduce((t, g) => t + g.ogunler.length, 0) ?? 0
  const yeniSayisi = [...eslesmeler.values()].filter((e) => e.tur === 'yeni').length
  const besinAdi = (id: number) => veri.besinler.find((b) => b.id === id)?.ad ?? '?'

  return (
    <>
      <Bolum baslik="1. Claude için metni kopyala">
        <div className="rounded-xl border border-cizgi bg-kart p-4">
          <div className="mb-3 flex items-center gap-3">
            <Etiket htmlFor="baslangic">Başlangıç</Etiket>
            <Alan
              id="baslangic"
              type="date"
              value={hafta}
              onChange={(e) => e.target.value && setBaslangic(e.target.value)}
              className="w-auto flex-1"
            />
          </div>
          {!veri.profil && (
            <p className="mb-3 text-[14px] leading-snug text-soluk">
              Profil girilmemiş. Ayarlar’dan doldurursan plan sana göre hazırlanır.
            </p>
          )}
          <Buton className="w-full" onClick={() => void kopyala()}>
            Metni kopyala
          </Buton>
          <p role="status" className="mt-2 text-[14px] leading-snug text-soluk">
            {kopyaDurumu === 'tamam'
              ? 'Kopyalandı. Claude uygulamasında yeni bir sohbete yapıştır.'
              : kopyaDurumu === 'hata'
                ? 'Panoya erişilemedi. Aşağıdaki metni basılı tutup kopyala.'
                : 'Profilin, stoğun ve besin adların metne eklenir.'}
          </p>
          <details open={kopyaDurumu === 'hata'} className="mt-2">
            <summary className="cursor-pointer py-1 text-[14px] text-vurgu">Metni göster</summary>
            <MetinAlani readOnly value={prompt} rows={10} className="mt-2 font-mono text-[13px]" />
          </details>
        </div>
      </Bolum>

      <Bolum baslik="2. Claude’un cevabını yapıştır">
        <MetinAlani
          value={cevap}
          onChange={(e) => {
            setCevap(e.target.value)
            setPlan(null)
          }}
          rows={8}
          placeholder="Claude’un cevabının tamamını buraya yapıştır. Etrafındaki yazılar ve ```json işaretleri sorun değil."
          spellCheck={false}
          autoCorrect="off"
        />
        <Buton tur="ikincil" className="mt-2 w-full" disabled={!cevap.trim()} onClick={kontrolEt}>
          Kontrol et
        </Buton>
        {hatalar.length > 0 && (
          <div role="alert" className="mt-3 rounded-lg border border-uyari/30 bg-uyari/5 p-3 text-[14px] text-uyari">
            <p className="mb-1 font-medium">Plan okunamadı</p>
            <ul className="list-disc space-y-0.5 pl-5">
              {hatalar.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
        )}
      </Bolum>

      {plan && durum && durum.bilinmeyen.length > 0 && (
        <Bolum
          baslik="3. Yeni malzeme adları"
          aciklama="Bir mevcut besine bağladığın ad hatırlanır; bir dahaki planda sorulmaz."
        >
          <Liste>
            {durum.bilinmeyen.map((ad) => {
              const adaylar = benzerBesinler(ad, veri.besinler)
              const digerleri = veri.besinler
                .filter((b) => !adaylar.includes(b))
                .sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))
              const e = eslesmeler.get(ad) ?? { tur: 'yeni' }
              return (
                <li key={ad} className="px-4 py-3">
                  <p className="mb-1.5 font-medium">{ad}</p>
                  <Secim
                    aria-label={`${ad} için eşleşme`}
                    value={e.tur === 'yeni' ? 'yeni' : String(e.besin_id)}
                    onChange={(ev) => {
                      const v = ev.target.value
                      setEslesmeler(new Map(eslesmeler).set(ad, v === 'yeni' ? { tur: 'yeni' } : { tur: 'mevcut', besin_id: Number(v) }))
                    }}
                  >
                    <option value="yeni">Yeni besin olarak ekle</option>
                    {adaylar.length > 0 && (
                      <optgroup label="Benzer besinler">
                        {adaylar.map((b) => (
                          <option key={b.id} value={b.id}>
                            = {b.ad}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {digerleri.length > 0 && (
                      <optgroup label="Diğer besinler">
                        {digerleri.map((b) => (
                          <option key={b.id} value={b.id}>
                            = {b.ad}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </Secim>
                </li>
              )
            })}
          </Liste>
        </Bolum>
      )}

      {plan && durum && (
        <Bolum baslik={durum.bilinmeyen.length > 0 ? '4. Önizleme' : '3. Önizleme'}>
          <p className="mb-3 px-1 leading-snug">
            {plan.gunler.length} gün, {ogunSayisi} öğün
            {yeniSayisi > 0 ? `, ${yeniSayisi} yeni besin` : ''}.
            {degisecek > 0 && (
              <span className="text-soluk">
                {' '}
                Bu günlerdeki {degisecek} bekleyen öğün yenisiyle değiştirilecek; yediklerin korunur.
              </span>
            )}
          </p>
          <div className="space-y-3">
            {plan.gunler.map((g) => (
              <div key={g.tarih}>
                <h3 className="mb-1 px-1 text-[14px] font-medium">{gunBasligi(g.tarih)}</h3>
                <Liste>
                  {g.ogunler.map((o, i) => (
                    <li key={i} className="px-4 py-2.5">
                      <p>
                        <span className="text-soluk">{OGUN_ETIKETLERI[o.ogun_tipi]} · </span>
                        {o.ad}
                      </p>
                      <p className="text-[13px] leading-snug text-soluk">
                        {o.malzemeler
                          .map((m) => {
                            const n = adNormalizeEt(m.ad)
                            const otomatik = durum.otomatik.get(n)
                            const e = eslesmeler.get(n)
                            const gorunen = otomatik ? besinAdi(otomatik) : e?.tur === 'mevcut' ? besinAdi(e.besin_id) : n
                            return `${gorunen} ${gramYaz(m.gram)}`
                          })
                          .join(', ')}
                      </p>
                    </li>
                  ))}
                </Liste>
              </div>
            ))}
          </div>
          <Buton className="mt-4 w-full" disabled={kaydediliyor} onClick={() => void kaydet()}>
            {kaydediliyor ? 'Kaydediliyor…' : 'Planı kaydet'}
          </Buton>
        </Bolum>
      )}
    </>
  )
}

