import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { db } from '../db/db'
import { fireKaydet, KullaniciHatasi, sayimKaydet } from '../db/islemler'
import { useStokOzeti } from '../db/kancalar'
import type { Besin } from '../db/tipler'
import { adetYaz, gramYaz, sayiOku } from '../lib/bicim'
import { grama } from '../lib/stok'
import { Alan, type Birim, BirimSecici, Bolum, BosDurum, Buton, Liste } from '../ui'

export default function Stok() {
  const ozet = useStokOzeti()
  const [acik, setAcik] = useState<number | null>(null)
  if (!ozet) return null

  const { besinler, stok, ihtiyac, plan } = ozet
  const satirlar = besinler.map((b) => {
    const eldeki = stok.get(b.id) ?? 0
    const gerekli = ihtiyac.get(b.id) ?? 0
    const eksik = gerekli > 0 ? Math.max(0, gerekli - Math.max(0, eldeki)) : 0
    return { besin: b, eldeki, gerekli, eksik }
  })
  // Yetmeyenler en üstte, sonra alfabetik (Türkçe sıralama: ç, ğ, ı, ö, ş, ü doğru yerde).
  satirlar.sort((a, b) => Number(b.eksik > 0) - Number(a.eksik > 0) || a.besin.ad.localeCompare(b.besin.ad, 'tr'))
  const yetmeyen = satirlar.filter((s) => s.eksik > 0).length

  if (besinler.length === 0) {
    return <BosDurum>Henüz stok yok. Market sekmesinden aldıklarını gir, burada kalan miktarları görürsün.</BosDurum>
  }

  return (
    <>
      <p className={`mb-4 px-1 leading-snug ${yetmeyen > 0 ? 'text-uyari' : 'text-soluk'}`}>
        {!plan
          ? 'Bu hafta için plan yok. Plan aktarınca hangi besinin yetmeyeceği burada görünür.'
          : yetmeyen > 0
            ? `Bu haftanın planına göre ${yetmeyen} besin yetmiyor.`
            : 'Bu haftanın planı için stok yeterli.'}
      </p>

      <Bolum aciklama="Bir besine dokunup elindekini sayarak ya da çöpe gideni girerek stoğu düzeltebilirsin.">
        <Liste>
          {satirlar.map(({ besin, eldeki, gerekli, eksik }) => {
            const adet = adetYaz(Math.max(0, eldeki), besin.adet_gram)
            const acikMi = acik === besin.id
            return (
              <li key={besin.id}>
                <button
                  type="button"
                  aria-expanded={acikMi}
                  onClick={() => setAcik(acikMi ? null : besin.id)}
                  className="flex min-h-14 w-full items-center gap-3 py-2 pl-4 pr-3 text-left active:bg-zemin"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{besin.ad}</p>
                    {gerekli > 0 && (
                      <p className={`text-[13px] tabular-nums ${eksik > 0 ? 'text-uyari' : 'text-soluk'}`}>
                        {eksik > 0 ? `${gramYaz(eksik)} eksik · ` : ''}plan {gramYaz(gerekli)}
                      </p>
                    )}
                    {eldeki < 0 && (
                      <p className="text-[13px] text-soluk">Girilmemiş alım olabilir, sayım yap.</p>
                    )}
                  </div>
                  <div className="text-right tabular-nums">
                    <p className={eksik > 0 ? 'font-medium text-uyari' : eldeki <= 0 ? 'text-soluk' : ''}>
                      {gramYaz(eldeki)}
                    </p>
                    {adet && <p className="text-[13px] text-soluk">{adet}</p>}
                  </div>
                  <ChevronDown
                    size={18}
                    strokeWidth={1.75}
                    className={`shrink-0 text-soluk transition-transform duration-150 ${acikMi ? 'rotate-180' : ''}`}
                  />
                </button>
                {acikMi && <Duzeltme besin={besin} eldeki={eldeki} kapat={() => setAcik(null)} />}
              </li>
            )
          })}
        </Liste>
      </Bolum>
    </>
  )
}

function Duzeltme({ besin, eldeki, kapat }: { besin: Besin; eldeki: number; kapat: () => void }) {
  const [tur, setTur] = useState<'sayim' | 'fire'>('sayim')
  const [miktar, setMiktar] = useState('')
  const [birim, setBirim] = useState<Birim>(besin.adet_gram ? 'adet' : 'g')
  const [hata, setHata] = useState('')

  const gram = tur === 'sayim' && miktar.trim() === '0' ? 0 : grama(sayiOku(miktar) ?? NaN, birim, besin.adet_gram)
  const adetYok = birim === 'adet' && !besin.adet_gram

  async function kaydet() {
    if (gram === null) return
    try {
      if (tur === 'sayim') await sayimKaydet(db, besin.id, gram)
      else await fireKaydet(db, besin.id, gram)
      kapat()
    } catch (e) {
      setHata(e instanceof KullaniciHatasi ? e.message : 'Kaydedilemedi. Tekrar dene.')
    }
  }

  return (
    <form
      className="border-t border-cizgi bg-zemin/60 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault()
        void kaydet()
      }}
    >
      <div role="radiogroup" className="mb-3 flex gap-4 text-[15px]">
        {(
          [
            ['sayim', 'Elimde şu kadar var'],
            ['fire', 'Çöpe gitti'],
          ] as const
        ).map(([deger, etiket]) => (
          <button
            key={deger}
            type="button"
            role="radio"
            aria-checked={tur === deger}
            onClick={() => setTur(deger)}
            className={`h-9 border-b-2 ${tur === deger ? 'border-vurgu font-medium text-metin' : 'border-transparent text-soluk'}`}
          >
            {etiket}
          </button>
        ))}
      </div>
      <div className="mb-2 flex gap-2">
        <Alan
          autoFocus
          aria-label="Miktar"
          value={miktar}
          inputMode="decimal"
          enterKeyHint="done"
          className="tabular-nums"
          placeholder={tur === 'sayim' ? 'Saydığın miktar' : 'Atılan miktar'}
          onChange={(e) => setMiktar(e.target.value)}
        />
        <BirimSecici deger={birim} degistir={setBirim} />
      </div>
      <p className="mb-3 px-1 text-[13px] text-soluk tabular-nums">
        {adetYok
          ? 'Bu besinin 1 adedinin gramı girilmemiş. Ayarlar → Besinler’den ekleyebilirsin.'
          : tur === 'sayim'
            ? gram !== null
              ? `Hesaplanan ${gramYaz(eldeki)}, fark ${gram - eldeki >= 0 ? '+' : '−'}${gramYaz(Math.abs(gram - eldeki))} olarak kaydedilecek.`
              : `Hesaplanan stok: ${gramYaz(eldeki)}`
            : 'Stoktan düşülecek.'}
      </p>
      {hata && <p className="mb-2 px-1 text-[14px] text-uyari">{hata}</p>}
      <div className="flex gap-2">
        <Buton type="submit" disabled={gram === null}>
          Kaydet
        </Buton>
        <Buton tur="sade" onClick={kapat}>
          Vazgeç
        </Buton>
      </div>
    </form>
  )
}
