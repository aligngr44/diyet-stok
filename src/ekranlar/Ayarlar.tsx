import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useRef, useState } from 'react'
import { db } from '../db/db'
import { besinGuncelle, besinSil, KullaniciHatasi } from '../db/islemler'
import type { Besin } from '../db/tipler'
import { type Yedek, yedekCoz, yedekDosyaAdi, yedekOlustur, yedekYukle } from '../db/yedek'
import { sayiOku } from '../lib/bicim'
import { Alan, Bolum, Buton, Etiket, Liste } from '../ui'
import ProfilBolumu from './Profil'

const SON_YEDEK = 'son-yedek-tarihi'

export default function Ayarlar() {
  return (
    <>
      <ProfilBolumu />
      <YedekBolumu />
      <BesinlerBolumu />
    </>
  )
}

function gunOnce(iso: string | null): string {
  if (!iso) return 'Henüz hiç yedek alınmadı.'
  const gun = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  return gun <= 0 ? 'Son yedek: bugün.' : gun === 1 ? 'Son yedek: dün.' : `Son yedek: ${gun} gün önce.`
}

function YedekBolumu() {
  const dosyaRef = useRef<HTMLInputElement>(null)
  const [sonYedek, setSonYedek] = useState(() => localStorage.getItem(SON_YEDEK))
  const [bekleyen, setBekleyen] = useState<Yedek | null>(null)
  const [durum, setDurum] = useState<{ metin: string; hata?: boolean } | null>(null)

  async function disaAktar() {
    const yedek = await yedekOlustur(db)
    const dosya = new File([JSON.stringify(yedek, null, 1)], yedekDosyaAdi(), { type: 'application/json' })
    // Telefonda paylaşım menüsü açılır (Dosyalar'a kaydet, Drive, kendine mesaj…).
    // Desteklemeyen tarayıcıda normal indirme yapılır.
    try {
      if (navigator.canShare?.({ files: [dosya] })) {
        await navigator.share({ files: [dosya], title: 'Diyet yedeği' })
      } else {
        const url = URL.createObjectURL(dosya)
        const a = Object.assign(document.createElement('a'), { href: url, download: dosya.name })
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return // kullanıcı paylaşımı kapattı
      setDurum({ metin: 'Yedek oluşturulamadı.', hata: true })
      return
    }
    const simdi = new Date().toISOString()
    localStorage.setItem(SON_YEDEK, simdi)
    setSonYedek(simdi)
    setDurum({ metin: `${dosya.name} hazırlandı.` })
  }

  async function dosyaSecildi(dosya: File | undefined) {
    if (!dosya) return
    const sonuc = yedekCoz(await dosya.text())
    if (dosyaRef.current) dosyaRef.current.value = ''
    if (!sonuc.ok) {
      setBekleyen(null)
      setDurum({ metin: sonuc.hata, hata: true })
      return
    }
    setDurum(null)
    setBekleyen(sonuc.yedek)
  }

  async function geriYukle() {
    if (!bekleyen) return
    try {
      await yedekYukle(db, bekleyen)
      setDurum({ metin: 'Yedek geri yüklendi.' })
    } catch {
      setDurum({ metin: 'Geri yükleme başarısız oldu, mevcut veri değişmedi.', hata: true })
    }
    setBekleyen(null)
  }

  const t = bekleyen?.tablolar
  return (
    <Bolum
      baslik="Yedek"
      aciklama="Tüm veri yalnızca bu telefonda duruyor. Ara sıra yedek alıp telefon dışında bir yere kaydet."
    >
      <div className="rounded-xl border border-cizgi bg-kart p-4">
        <p className="mb-3 text-[15px]">{gunOnce(sonYedek)}</p>
        <div className="flex flex-wrap gap-2">
          <Buton onClick={() => void disaAktar()}>Yedeği dışa aktar</Buton>
          <Buton tur="ikincil" onClick={() => dosyaRef.current?.click()}>
            Yedekten geri yükle
          </Buton>
          <input
            ref={dosyaRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => void dosyaSecildi(e.target.files?.[0])}
          />
        </div>

        {t && (
          <div className="mt-4 border-t border-cizgi pt-3">
            <p className="mb-1 font-medium">Bu yedek yüklensin mi?</p>
            <p className="mb-3 text-[14px] leading-snug text-soluk">
              {t.besinler.length} besin, {t.alimlar.length} alım, {t.planlar.length} plan, {t.ogunler.length} öğün.
              Telefondaki mevcut verinin <span className="font-medium text-metin">tamamı</span> bununla değiştirilecek.
            </p>
            <div className="flex gap-2">
              <Buton tur="tehlike" onClick={() => void geriYukle()}>
                Evet, değiştir
              </Buton>
              <Buton tur="sade" onClick={() => setBekleyen(null)}>
                Vazgeç
              </Buton>
            </div>
          </div>
        )}

        {durum && (
          <p role="status" className={`mt-3 text-[14px] ${durum.hata ? 'text-uyari' : 'text-soluk'}`}>
            {durum.metin}
          </p>
        )}
      </div>
    </Bolum>
  )
}

function BesinlerBolumu() {
  const besinler = useLiveQuery(() => db.besinler.toArray(), [], [])
  const [acik, setAcik] = useState<number | null>(null)
  const sirali = [...besinler].sort((a, b) => a.ad.localeCompare(b.ad, 'tr'))

  return (
    <Bolum baslik="Besinler" aciklama="Besinler market girişinde ve plan aktarımında kendiliğinden eklenir. Burada adet gramını ve kalorisini düzeltebilirsin.">
      {sirali.length === 0 ? (
        <Liste>
          <li className="px-4 py-3 text-soluk">Henüz besin yok</li>
        </Liste>
      ) : (
        <Liste>
          {sirali.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                aria-expanded={acik === b.id}
                onClick={() => setAcik(acik === b.id ? null : b.id)}
                className="flex min-h-12 w-full items-center gap-3 py-2 pl-4 pr-3 text-left active:bg-zemin"
              >
                <span className="min-w-0 flex-1 truncate">{b.ad}</span>
                <span className="text-[13px] tabular-nums text-soluk">
                  {[b.adet_gram && `1 adet ${b.adet_gram} g`, b.kcal_100g !== undefined && `${b.kcal_100g} kcal`]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
                <ChevronRight
                  size={18}
                  strokeWidth={1.75}
                  className={`shrink-0 text-soluk transition-transform duration-150 ${acik === b.id ? 'rotate-90' : ''}`}
                />
              </button>
              {acik === b.id && <BesinDuzenle besin={b} kapat={() => setAcik(null)} />}
            </li>
          ))}
        </Liste>
      )}
    </Bolum>
  )
}

function BesinDuzenle({ besin, kapat }: { besin: Besin; kapat: () => void }) {
  const [ad, setAd] = useState(besin.ad)
  const [adetGram, setAdetGram] = useState(besin.adet_gram?.toString() ?? '')
  const [kcal, setKcal] = useState(besin.kcal_100g?.toString() ?? '')
  const [hata, setHata] = useState('')

  // Boş bırakılan alan "bilinmiyor" demek; yazılan ama okunamayan değer hata.
  const ag = adetGram.trim() ? sayiOku(adetGram) : undefined
  const kc = kcal.trim() ? sayiOku(kcal) : undefined
  const gecersiz = ag === null || kc === null || (ag !== undefined && ag <= 0) || (kc !== undefined && kc < 0)

  async function calistir(is: () => Promise<void>) {
    try {
      await is()
      kapat()
    } catch (e) {
      setHata(e instanceof KullaniciHatasi ? e.message : 'İşlem yapılamadı.')
    }
  }

  return (
    <form
      className="space-y-3 border-t border-cizgi bg-zemin/60 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (!gecersiz)
          void calistir(() => besinGuncelle(db, besin.id, { ad, adet_gram: ag ?? undefined, kcal_100g: kc ?? undefined }))
      }}
    >
      <div>
        <Etiket htmlFor={`ad-${besin.id}`}>Ad</Etiket>
        <Alan id={`ad-${besin.id}`} value={ad} onChange={(e) => setAd(e.target.value)} autoCorrect="off" />
      </div>
      <div className="flex gap-2">
        <div className="flex-1">
          <Etiket htmlFor={`ag-${besin.id}`}>1 adet (g)</Etiket>
          <Alan id={`ag-${besin.id}`} value={adetGram} inputMode="decimal" placeholder="—" onChange={(e) => setAdetGram(e.target.value)} />
        </div>
        <div className="flex-1">
          <Etiket htmlFor={`kc-${besin.id}`}>kcal / 100 g</Etiket>
          <Alan id={`kc-${besin.id}`} value={kcal} inputMode="decimal" placeholder="—" onChange={(e) => setKcal(e.target.value)} />
        </div>
      </div>
      {gecersiz && <p className="text-[14px] text-uyari">Sayıları kontrol et.</p>}
      {hata && <p className="text-[14px] text-uyari">{hata}</p>}
      <div className="flex gap-2">
        <Buton type="submit" disabled={gecersiz}>
          Kaydet
        </Buton>
        <Buton tur="sade" onClick={kapat}>
          Vazgeç
        </Buton>
        <Buton tur="sade" className="ml-auto !text-uyari" onClick={() => void calistir(() => besinSil(db, besin.id))}>
          Sil
        </Buton>
      </div>
    </form>
  )
}
