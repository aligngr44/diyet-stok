import { useLiveQuery } from 'dexie-react-hooks'
import { Check } from 'lucide-react'
import { useState } from 'react'
import { db } from '../db/db'
import { stokGirdisiYukle } from '../db/sorgular'
import { alinacakMiktar, alisverisListesi, listeMetni } from '../lib/alisveris'
import { gramYaz } from '../lib/bicim'
import { tarihStr } from '../lib/tarih'
import { BosDurum, Buton, Liste } from '../ui'

// Markette işaretlenenler: yalnızca bu telefonda, geçici. Veritabanına yazmıyoruz çünkü
// "sepete koydum" bir stok olayı değil; asıl alım Market sekmesinden girilir.
const ISARETLER = 'alisveris-isaretleri'
const isaretleriOku = () => new Set<number>(JSON.parse(localStorage.getItem(ISARETLER) ?? '[]'))

export default function Alisveris({ planAl }: { planAl: () => void }) {
  const bugun = tarihStr()
  const veri = useLiveQuery(async () => {
    const [girdi, besinler] = await Promise.all([stokGirdisiYukle(db), db.besinler.toArray()])
    const bekleyen = girdi.ogunler.filter((o) => o.tarih >= bugun && o.durum === 'bekliyor').length
    return { kalemler: alisverisListesi(girdi, besinler, bugun), bekleyen }
  }, [bugun])
  const [isaretli, setIsaretli] = useState(isaretleriOku)
  const [durum, setDurum] = useState('')

  if (!veri) return null
  const { kalemler, bekleyen } = veri

  function degistir(id: number) {
    const y = new Set(isaretli)
    if (y.has(id)) y.delete(id)
    else y.add(id)
    localStorage.setItem(ISARETLER, JSON.stringify([...y]))
    setIsaretli(y)
  }

  function temizle() {
    localStorage.removeItem(ISARETLER)
    setIsaretli(new Set())
  }

  async function paylas() {
    const alinmamis = kalemler.filter((k) => !isaretli.has(k.besin.id))
    const metin = listeMetni(alinmamis, 'Alışveriş listesi')
    try {
      if (navigator.share) {
        await navigator.share({ text: metin })
        return
      }
      await navigator.clipboard.writeText(metin)
      setDurum('Liste panoya kopyalandı.')
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      setDurum('Paylaşılamadı.')
    }
  }

  if (bekleyen === 0) {
    return (
      <div className="text-center">
        <BosDurum>Planlanmış bekleyen öğün yok. Liste, plandaki öğünlerden hesaplanır.</BosDurum>
        <Buton onClick={planAl}>Yeni liste al</Buton>
      </div>
    )
  }

  if (kalemler.length === 0) {
    return <BosDurum>Stok, planlanmış {bekleyen} öğünün hepsine yetiyor. Almanı gereken bir şey yok.</BosDurum>
  }

  const kalan = kalemler.filter((k) => !isaretli.has(k.besin.id)).length

  return (
    <>
      <p className="mb-3 px-1 leading-snug text-soluk">
        Bugünden itibaren planlanmış {bekleyen} öğün için stokta eksik olanlar.
      </p>
      <Liste>
        {kalemler.map((k) => {
          const alindi = isaretli.has(k.besin.id)
          return (
            <li key={k.besin.id}>
              <button
                type="button"
                role="checkbox"
                aria-checked={alindi}
                onClick={() => degistir(k.besin.id)}
                className="flex min-h-13 w-full items-center gap-3 py-2 pl-4 pr-4 text-left active:bg-zemin"
              >
                <span
                  className={`grid size-6 shrink-0 place-items-center rounded-full border ${
                    alindi ? 'border-vurgu bg-vurgu text-white' : 'border-cizgi bg-kart'
                  }`}
                >
                  {alindi && <Check size={15} strokeWidth={2.5} />}
                </span>
                <span className={`min-w-0 flex-1 ${alindi ? 'text-soluk line-through decoration-1' : ''}`}>
                  <span className="block truncate">{k.besin.ad}</span>
                  <span className="block text-[13px] tabular-nums text-soluk no-underline">
                    gerekli {gramYaz(k.gerekli)} · elde {gramYaz(Math.max(0, k.eldeki))}
                  </span>
                </span>
                <span className={`font-medium tabular-nums ${alindi ? 'text-soluk' : ''}`}>{alinacakMiktar(k)}</span>
              </button>
            </li>
          )
        })}
      </Liste>
      <p className="mt-1.5 px-1 text-[13px] leading-snug text-soluk">
        İşaretlemek yalnızca listeden düşer. Aldıklarını stoğa eklemek için Market sekmesine gir.
      </p>

      <div className="mt-4 flex gap-2">
        <Buton className="flex-1" disabled={kalan === 0} onClick={() => void paylas()}>
          Paylaş{kalan < kalemler.length ? ` (${kalan})` : ''}
        </Buton>
        {isaretli.size > 0 && (
          <Buton tur="ikincil" onClick={temizle}>
            İşaretleri temizle
          </Buton>
        )}
      </div>
      {durum && (
        <p role="status" className="mt-2 px-1 text-[14px] text-soluk">
          {durum}
        </p>
      )}
    </>
  )
}
