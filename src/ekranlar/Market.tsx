import { useLiveQuery } from 'dexie-react-hooks'
import { Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { db } from '../db/db'
import { alimEkle, alimSil, KullaniciHatasi } from '../db/islemler'
import type { Alim } from '../db/tipler'
import { besinOnerileri, sonAlinanlar } from '../lib/arama'
import { adetYaz, gramYaz, gunYaz, sayiOku } from '../lib/bicim'
import { adNormalizeEt } from '../lib/metin'
import { grama } from '../lib/stok'
import { tarihEkle, tarihStr } from '../lib/tarih'
import { Alan, type Birim, BirimSecici, Bolum, BosDurum, Buton, Etiket, Liste } from '../ui'

type Mesaj = { metin: string; geriAl?: () => void }

export default function Market() {
  const besinler = useLiveQuery(() => db.besinler.toArray(), [], [])
  const takmaAdlar = useLiveQuery(() => db.takma_adlar.toArray(), [], [])
  const alimlar = useLiveQuery(() => db.alimlar.orderBy('id').reverse().limit(200).toArray(), [], [])

  const [ad, setAd] = useState('')
  const [miktar, setMiktar] = useState('')
  const [birim, setBirim] = useState<Birim>('g')
  const [adetGramMetin, setAdetGramMetin] = useState('')
  const [oneriAcik, setOneriAcik] = useState(false)
  const [mesaj, setMesaj] = useState<Mesaj | null>(null)
  const [hata, setHata] = useState('')
  const miktarRef = useRef<HTMLInputElement>(null)

  const n = adNormalizeEt(ad)
  const secili = useMemo(() => {
    const dogrudan = besinler.find((b) => b.ad === n)
    if (dogrudan) return dogrudan
    const t = takmaAdlar.find((t) => t.ad === n)
    return t ? besinler.find((b) => b.id === t.besin_id) : undefined
  }, [besinler, takmaAdlar, n])

  const oneriler = oneriAcik && !secili ? besinOnerileri(ad, besinler, takmaAdlar) : []
  const adetGram = secili?.adet_gram ?? sayiOku(adetGramMetin) ?? undefined
  const adetGramSor = birim === 'adet' && !secili?.adet_gram
  const gram = grama(sayiOku(miktar) ?? NaN, birim, adetGram)
  const son = sonAlinanlar(alimlar, besinler)
  const besinAdi = (id: number) => besinler.find((b) => b.id === id)?.ad ?? '?'

  function besinSec(secilenAd: string, gramDegeri?: number, adetGramDegeri?: number) {
    setAd(secilenAd)
    setOneriAcik(false)
    setHata('')
    if (gramDegeri !== undefined) {
      // Tam adet ise adet olarak doldur (10 yumurta), değilse gram.
      const adet = adetGramDegeri ? gramDegeri / adetGramDegeri : NaN
      if (Number.isInteger(adet)) {
        setBirim('adet')
        setMiktar(String(adet))
      } else {
        setBirim('g')
        setMiktar(String(gramDegeri))
      }
    }
    miktarRef.current?.focus()
  }

  async function kaydet() {
    if (gram === null || !n) return
    try {
      const { id, besin } = await alimEkle(db, {
        besinAdi: n,
        gram,
        adetGram: birim === 'adet' ? adetGram : undefined,
      })
      setMesaj({
        metin: `${besin.ad} · ${gramYaz(gram)} eklendi`,
        geriAl: async () => {
          await alimSil(db, id)
          setMesaj({ metin: 'Alım geri alındı' })
        },
      })
      setAd('')
      setMiktar('')
      setAdetGramMetin('')
      setBirim('g')
      setHata('')
    } catch (e) {
      setHata(e instanceof KullaniciHatasi ? e.message : 'Kaydedilemedi. Tekrar dene.')
    }
  }

  async function sil(a: Alim) {
    await alimSil(db, a.id)
    setMesaj({
      metin: `${besinAdi(a.besin_id)} · ${gramYaz(a.gram)} silindi`,
      geriAl: async () => {
        await db.alimlar.add(a) // aynı id ile geri koy
        setMesaj({ metin: 'Silme geri alındı' })
      },
    })
  }

  const bugun = tarihStr()
  const dun = tarihEkle(bugun, -1)

  return (
    <>
      <form
        className="mb-6"
        onSubmit={(e) => {
          e.preventDefault()
          void kaydet()
        }}
      >
        <div className="relative mb-3">
          <Etiket htmlFor="besin">Ne aldın?</Etiket>
          <Alan
            id="besin"
            value={ad}
            placeholder="yulaf, süt, yumurta…"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            onChange={(e) => {
              setAd(e.target.value)
              setOneriAcik(true)
              setMesaj(null)
            }}
            onFocus={() => setOneriAcik(true)}
            onBlur={() => setTimeout(() => setOneriAcik(false), 120)}
          />
          {oneriler.length > 0 && (
            <ul className="absolute inset-x-0 top-full z-10 mt-1 divide-y divide-cizgi overflow-hidden rounded-lg border border-cizgi bg-kart shadow-[0_6px_16px_rgb(0_0_0/0.08)]">
              {oneriler.map((b) => (
                <li key={b.id}>
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()} // odak kaybolmadan seçilsin
                    onClick={() => besinSec(b.ad)}
                    className="flex h-11 w-full items-center px-3 text-left active:bg-zemin"
                  >
                    {b.ad}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {n && !secili && !oneriler.length && (
            <p className="mt-1 px-1 text-[13px] text-soluk">Yeni besin olarak eklenecek.</p>
          )}
        </div>

        <Etiket htmlFor="miktar">Miktar</Etiket>
        <div className="mb-3 flex gap-2">
          <Alan
            id="miktar"
            ref={miktarRef}
            value={miktar}
            inputMode="decimal"
            enterKeyHint="done"
            placeholder={birim === 'g' ? '500' : '10'}
            className="tabular-nums"
            onChange={(e) => setMiktar(e.target.value)}
          />
          <BirimSecici deger={birim} degistir={setBirim} />
        </div>

        {adetGramSor && (
          <div className="mb-3">
            <Etiket htmlFor="adetgram">1 adet kaç gram?</Etiket>
            <Alan
              id="adetgram"
              value={adetGramMetin}
              inputMode="decimal"
              placeholder="örn. yumurta 55"
              onChange={(e) => setAdetGramMetin(e.target.value)}
            />
            <p className="mt-1 px-1 text-[13px] text-soluk">Bir kez gir, bu besin için hatırlanır.</p>
          </div>
        )}

        {gram !== null && birim === 'adet' && (
          <p className="mb-3 px-1 text-[13px] tabular-nums text-soluk">= {gramYaz(gram)}</p>
        )}

        <Buton type="submit" className="w-full" disabled={!n || gram === null}>
          Kaydet
        </Buton>

        <div aria-live="polite" className="min-h-7 pt-2">
          {hata && <p className="px-1 text-[14px] text-uyari">{hata}</p>}
          {mesaj && !hata && (
            <p className="flex items-center justify-between gap-2 px-1 text-[14px]">
              <span>{mesaj.metin}</span>
              {mesaj.geriAl && (
                <button type="button" onClick={mesaj.geriAl} className="-my-2 h-9 px-2 font-medium text-vurgu">
                  Geri al
                </button>
              )}
            </p>
          )}
        </div>
      </form>

      {son.length > 0 && (
        <Bolum baslik="Son aldıkların">
          <div className="flex flex-wrap gap-2">
            {son.map(({ besin, gram }) => (
              <button
                key={besin.id}
                type="button"
                onClick={() => besinSec(besin.ad, gram, besin.adet_gram)}
                className="h-9 rounded-full border border-cizgi bg-kart px-3.5 text-[14px] active:bg-zemin"
              >
                {besin.ad}
              </button>
            ))}
          </div>
        </Bolum>
      )}

      <Bolum baslik="Son alımlar">
        {alimlar.length === 0 ? (
          <BosDurum>Henüz alım yok. Marketten aldıklarını buraya gir; stok bunlardan hesaplanır.</BosDurum>
        ) : (
          <Liste>
            {alimlar.slice(0, 20).map((a) => {
              const b = besinler.find((x) => x.id === a.besin_id)
              const adet = adetYaz(a.gram, b?.adet_gram)
              return (
                <li key={a.id} className="flex items-center gap-3 py-2 pl-4 pr-1">
                  <div className="min-w-0 flex-1">
                    <p className="truncate">{b?.ad ?? '?'}</p>
                    <p className="text-[13px] text-soluk">{gunYaz(a.tarih, bugun, dun)}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p>{gramYaz(a.gram)}</p>
                    {adet && <p className="text-[13px] text-soluk">{adet}</p>}
                  </div>
                  <button
                    type="button"
                    aria-label={`${b?.ad ?? ''} alımını sil`}
                    onClick={() => void sil(a)}
                    className="grid size-11 place-items-center rounded-full text-soluk active:bg-zemin"
                  >
                    <Trash2 size={18} strokeWidth={1.75} />
                  </button>
                </li>
              )
            })}
          </Liste>
        )}
      </Bolum>
    </>
  )
}
