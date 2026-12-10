import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { db } from '../db/db'
import { BOS_PROFIL, profilKaydet } from '../db/islemler'
import type { Cinsiyet, Profil } from '../db/tipler'
import { sayiOku } from '../lib/bicim'
import { Alan, Bolum, Buton, Etiket, Liste, MetinAlani, Secim } from '../ui'

const listeyeCevir = (s: string) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean)

function ozet(p?: Profil): string {
  if (!p) return 'Henüz girilmedi'
  const parca = [p.yas && `${p.yas} yaş`, p.kilo && `${p.kilo.toLocaleString('tr-TR')} kg`, p.hedef].filter(Boolean)
  return parca.length ? parca.join(' · ') : 'Girildi'
}

export default function ProfilBolumu() {
  const profil = useLiveQuery(() => db.profil.get(1), [], undefined)
  const [acik, setAcik] = useState(false)

  return (
    <Bolum baslik="Profil" aciklama="Claude’a gidecek metne eklenir; plan buna göre hazırlanır.">
      <Liste>
        <li>
          <button
            type="button"
            aria-expanded={acik}
            onClick={() => setAcik(!acik)}
            className="flex min-h-12 w-full items-center gap-3 py-2 pl-4 pr-3 text-left active:bg-zemin"
          >
            <span className="min-w-0 flex-1 truncate">{ozet(profil)}</span>
            <ChevronRight
              size={18}
              strokeWidth={1.75}
              className={`shrink-0 text-soluk transition-transform duration-150 ${acik ? 'rotate-90' : ''}`}
            />
          </button>
          {acik && <ProfilFormu profil={profil ?? BOS_PROFIL} kapat={() => setAcik(false)} />}
        </li>
      </Liste>
    </Bolum>
  )
}

function ProfilFormu({ profil, kapat }: { profil: Profil; kapat: () => void }) {
  const [f, setF] = useState({
    yas: profil.yas?.toString() ?? '',
    boy: profil.boy?.toString() ?? '',
    kilo: profil.kilo?.toString() ?? '',
    cinsiyet: profil.cinsiyet,
    hedef: profil.hedef,
    kalori: profil.kalori_hedefi?.toString() ?? '',
    sevmedikleri: profil.sevmedikleri.join(', '),
    alerjiler: profil.alerjiler.join(', '),
    notlar: profil.notlar,
  })
  const alan = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }),
  })
  // Boş = bilinmiyor; yazılmış ama sayı değilse hata.
  const sayi = (s: string) => (s.trim() ? sayiOku(s) : undefined)
  const sayilar = { yas: sayi(f.yas), boy: sayi(f.boy), kilo: sayi(f.kilo), kalori: sayi(f.kalori) }
  const gecersiz = Object.values(sayilar).some((v) => v === null || (v !== undefined && v <= 0))

  async function kaydet() {
    if (gecersiz) return
    await profilKaydet(db, {
      yas: sayilar.yas ?? undefined,
      boy: sayilar.boy ?? undefined,
      kilo: sayilar.kilo ?? undefined,
      cinsiyet: f.cinsiyet,
      hedef: f.hedef.trim(),
      kalori_hedefi: sayilar.kalori ?? undefined,
      sevmedikleri: listeyeCevir(f.sevmedikleri),
      alerjiler: listeyeCevir(f.alerjiler),
      notlar: f.notlar.trim(),
    })
    kapat()
  }

  return (
    <form
      className="space-y-3 border-t border-cizgi bg-zemin/60 px-4 py-3"
      onSubmit={(e) => {
        e.preventDefault()
        void kaydet()
      }}
    >
      <div className="grid grid-cols-3 gap-2">
        <div>
          <Etiket htmlFor="p-yas">Yaş</Etiket>
          <Alan id="p-yas" inputMode="numeric" {...alan('yas')} />
        </div>
        <div>
          <Etiket htmlFor="p-boy">Boy (cm)</Etiket>
          <Alan id="p-boy" inputMode="numeric" {...alan('boy')} />
        </div>
        <div>
          <Etiket htmlFor="p-kilo">Kilo (kg)</Etiket>
          <Alan id="p-kilo" inputMode="decimal" {...alan('kilo')} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Etiket htmlFor="p-cins">Cinsiyet</Etiket>
          <Secim id="p-cins" value={f.cinsiyet} onChange={(e) => setF({ ...f, cinsiyet: e.target.value as Cinsiyet })}>
            <option value="belirtilmedi">Belirtilmedi</option>
            <option value="kadin">Kadın</option>
            <option value="erkek">Erkek</option>
          </Secim>
        </div>
        <div>
          <Etiket htmlFor="p-kcal">Kalori hedefi</Etiket>
          <Alan id="p-kcal" inputMode="numeric" placeholder="kcal/gün" {...alan('kalori')} />
        </div>
      </div>
      <div>
        <Etiket htmlFor="p-hedef">Hedef</Etiket>
        <Alan id="p-hedef" placeholder="kilo vermek, kas kazanmak…" {...alan('hedef')} />
      </div>
      <div>
        <Etiket htmlFor="p-alerji">Alerjiler</Etiket>
        <Alan id="p-alerji" placeholder="virgülle ayır: fıstık, laktoz" {...alan('alerjiler')} />
      </div>
      <div>
        <Etiket htmlFor="p-sevme">Sevmediklerin</Etiket>
        <Alan id="p-sevme" placeholder="virgülle ayır: brokoli, ciğer" {...alan('sevmedikleri')} />
      </div>
      <div>
        <Etiket htmlFor="p-not">Notlar</Etiket>
        <MetinAlani id="p-not" rows={3} placeholder="örn. hafta içi öğlen dışarıda yiyorum" {...alan('notlar')} />
      </div>
      {gecersiz && <p className="text-[14px] text-uyari">Sayı alanlarını kontrol et.</p>}
      <div className="flex gap-2">
        <Buton type="submit" disabled={gecersiz}>
          Kaydet
        </Buton>
        <Buton tur="sade" onClick={kapat}>
          Vazgeç
        </Buton>
      </div>
    </form>
  )
}
