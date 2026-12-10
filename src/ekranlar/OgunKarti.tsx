import { useEffect, useRef, useState } from 'react'
import { db } from '../db/db'
import { ogunDurumuAyarla } from '../db/islemler'
import type { OgunGorunumu } from '../db/kancalar'
import { OGUN_ETIKETLERI, type OgunDurumu } from '../db/tipler'
import { gramYaz } from '../lib/bicim'

const SECENEKLER: { durum: Exclude<OgunDurumu, 'bekliyor'>; etiket: string }[] = [
  { durum: 'yedim', etiket: 'Yedim' },
  { durum: 'kismen', etiket: 'Kısmen' },
  { durum: 'atlandi', etiket: 'Atladım' },
]

export default function OgunKarti({ ogun }: { ogun: OgunGorunumu }) {
  const [oran, setOran] = useState(ogun.durum === 'kismen' ? ogun.oran : 0.5)
  const yazilacak = useRef<number | null>(null)

  // Kaydırıcı her pikselde veritabanına yazmasın: parmak durunca (250 ms) yaz.
  useEffect(() => {
    if (yazilacak.current === null) return
    const t = setTimeout(() => {
      void ogunDurumuAyarla(db, ogun.id, 'kismen', oran)
      yazilacak.current = null
    }, 250)
    return () => clearTimeout(t)
  }, [oran, ogun.id])

  function sec(d: Exclude<OgunDurumu, 'bekliyor'>) {
    // Seçili olana tekrar dokunmak işareti kaldırır (geri al).
    if (ogun.durum === d) void ogunDurumuAyarla(db, ogun.id, 'bekliyor')
    else void ogunDurumuAyarla(db, ogun.id, d, d === 'kismen' ? oran : 0)
  }

  const bitti = ogun.durum !== 'bekliyor'
  return (
    <li className="px-4 py-3">
      <p className="text-[13px] text-soluk">{OGUN_ETIKETLERI[ogun.ogun_tipi]}</p>
      <p className={`font-medium leading-snug ${ogun.durum === 'atlandi' ? 'text-soluk line-through decoration-1' : ''}`}>
        {ogun.ad}
      </p>
      {ogun.malzemeler.length > 0 && (
        <p className="mt-0.5 text-[13px] leading-snug text-soluk">
          {ogun.malzemeler.map((m) => `${m.besin} ${gramYaz(m.gram)}`).join(', ')}
        </p>
      )}
      {ogun.tarif_notu && (
        <details className="mt-1">
          <summary className="cursor-pointer py-1 text-[13px] text-vurgu">Tarif</summary>
          <p className="pb-1 text-[14px] leading-relaxed whitespace-pre-line">{ogun.tarif_notu}</p>
        </details>
      )}

      <div role="group" aria-label={`${ogun.ad} durumu`} className="mt-2.5 grid grid-cols-3 gap-1.5">
        {SECENEKLER.map(({ durum, etiket }) => {
          const secili = ogun.durum === durum
          return (
            <button
              key={durum}
              type="button"
              aria-pressed={secili}
              onClick={() => sec(durum)}
              className={`h-10 rounded-lg text-[14px] transition-colors duration-100 ${
                secili
                  ? durum === 'atlandi'
                    ? 'bg-metin/80 font-medium text-white'
                    : 'bg-vurgu font-medium text-white'
                  : bitti
                    ? 'border border-cizgi text-soluk active:bg-zemin'
                    : 'border border-cizgi bg-kart active:bg-zemin'
              }`}
            >
              {etiket}
            </button>
          )
        })}
      </div>

      {ogun.durum === 'kismen' && (
        <div className="mt-3 flex items-center gap-3">
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.05}
            value={oran}
            aria-label="Ne kadarını yedin"
            onChange={(e) => {
              yazilacak.current = Number(e.target.value)
              setOran(Number(e.target.value))
            }}
            className="h-10 flex-1 accent-vurgu"
          />
          <span className="w-12 text-right tabular-nums">%{Math.round(oran * 100)}</span>
        </div>
      )}
    </li>
  )
}
