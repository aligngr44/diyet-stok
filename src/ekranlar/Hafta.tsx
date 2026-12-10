import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { db } from '../db/db'
import { useOgunler } from '../db/kancalar'
import { aktifPlan } from '../lib/arama'
import { gunBasligi } from '../lib/bicim'
import { tarihEkle, tarihStr } from '../lib/tarih'
import { Buton, Liste } from '../ui'
import OgunKarti from './OgunKarti'

const aralikBicimi = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' })
function aralikYaz(bas: string, son: string) {
  const d = (t: string) => {
    const [y, m, g] = t.split('-').map(Number)
    return new Date(y, m - 1, g)
  }
  return `${aralikBicimi.format(d(bas))} – ${aralikBicimi.format(d(son))}`
}

export default function Hafta({ planAl }: { planAl: () => void }) {
  const bugun = tarihStr()
  const planlar = useLiveQuery(() => db.planlar.toArray(), [])
  // Hafta, aktif planın başladığı gün başlar; plan yoksa bugünden.
  const varsayilan = planlar ? (aktifPlan(planlar, bugun)?.hafta_baslangic ?? bugun) : bugun
  const [kayma, setKayma] = useState(0)
  const bas = tarihEkle(varsayilan, kayma * 7)
  const son = tarihEkle(bas, 6)
  const gunler = useOgunler(bas, son)
  const [acik, setAcik] = useState<string | null>(bugun)

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Önceki hafta"
          onClick={() => setKayma(kayma - 1)}
          className="grid size-11 place-items-center rounded-full text-soluk active:bg-cizgi"
        >
          <ChevronLeft size={22} strokeWidth={1.75} />
        </button>
        <p className="font-medium tabular-nums">{aralikYaz(bas, son)}</p>
        <button
          type="button"
          aria-label="Sonraki hafta"
          onClick={() => setKayma(kayma + 1)}
          className="grid size-11 place-items-center rounded-full text-soluk active:bg-cizgi"
        >
          <ChevronRight size={22} strokeWidth={1.75} />
        </button>
      </div>

      <Liste>
        {Array.from({ length: 7 }, (_, i) => tarihEkle(bas, i)).map((t) => {
          const ogunler = gunler?.get(t) ?? []
          const isaretli = ogunler.filter((o) => o.durum !== 'bekliyor').length
          const acikMi = acik === t
          return (
            <li key={t}>
              <button
                type="button"
                aria-expanded={acikMi}
                disabled={ogunler.length === 0}
                onClick={() => setAcik(acikMi ? null : t)}
                className="flex min-h-13 w-full items-center gap-3 py-2 pl-4 pr-3 text-left active:bg-zemin disabled:active:bg-transparent"
              >
                <span className={`flex-1 ${t === bugun ? 'font-medium text-vurgu' : ''}`}>
                  {gunBasligi(t)}
                  {t === bugun && ' · bugün'}
                </span>
                <span className="text-[13px] tabular-nums text-soluk">
                  {ogunler.length === 0 ? 'plan yok' : `${isaretli}/${ogunler.length}`}
                </span>
                {ogunler.length > 0 && (
                  <ChevronDown
                    size={18}
                    strokeWidth={1.75}
                    className={`shrink-0 text-soluk transition-transform duration-150 ${acikMi ? 'rotate-180' : ''}`}
                  />
                )}
              </button>
              {acikMi && ogunler.length > 0 && (
                <ul className="divide-y divide-cizgi border-t border-cizgi bg-zemin/50">
                  {ogunler.map((o) => (
                    <OgunKarti key={o.id} ogun={o} />
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </Liste>

      <Buton tur="ikincil" className="mt-4 w-full" onClick={planAl}>
        Yeni haftalık liste al
      </Buton>
    </>
  )
}
