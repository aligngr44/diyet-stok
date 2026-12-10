// Uygulamanın birkaç ortak parçası. Kart yığını yerine telefonların "Ayarlar"
// uygulamasındaki gibi gruplu liste kullanıyoruz: herkesin bildiği, sade bir desen.
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'

export function Bolum({ baslik, aciklama, children }: { baslik?: string; aciklama?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-6">
      {baslik && <h2 className="mb-1.5 px-1 text-[13px] font-medium text-soluk">{baslik}</h2>}
      {children}
      {aciklama && <p className="mt-1.5 px-1 text-[13px] leading-snug text-soluk">{aciklama}</p>}
    </section>
  )
}

export function Liste({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-cizgi overflow-hidden rounded-xl border border-cizgi bg-kart">{children}</ul>
}

type ButonTuru = 'birincil' | 'ikincil' | 'sade' | 'tehlike'
const BUTON: Record<ButonTuru, string> = {
  birincil: 'bg-vurgu text-white active:bg-vurgu-koyu disabled:bg-cizgi disabled:text-soluk',
  ikincil: 'border border-cizgi bg-kart text-metin active:bg-zemin disabled:text-soluk',
  sade: 'text-vurgu active:bg-cizgi/60 disabled:text-soluk',
  tehlike: 'border border-cizgi bg-kart text-uyari active:bg-zemin',
}

export function Buton({
  tur = 'birincil',
  className = '',
  ...p
}: ButtonHTMLAttributes<HTMLButtonElement> & { tur?: ButonTuru }) {
  return (
    <button
      type="button"
      {...p}
      className={`h-11 rounded-lg px-4 text-[15px] font-medium transition-colors duration-100 ${BUTON[tur]} ${className}`}
    />
  )
}

export function Alan({ className = '', ...p }: ComponentProps<'input'>) {
  return (
    <input
      {...p}
      className={`h-11 w-full rounded-lg border border-cizgi bg-kart px-3 placeholder:text-soluk ${className}`}
    />
  )
}

export function Etiket({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-[13px] font-medium text-soluk">
      {children}
    </label>
  )
}

export type Birim = 'g' | 'adet'

// "g | adet" seçici. Adet bilinmiyorsa da seçilebilir; o zaman ekran 1 adedin gramını sorar.
export function BirimSecici({ deger, degistir }: { deger: Birim; degistir: (b: Birim) => void }) {
  return (
    <div role="radiogroup" aria-label="Birim" className="flex h-11 shrink-0 rounded-lg border border-cizgi bg-zemin p-0.5">
      {(['g', 'adet'] as const).map((b) => (
        <button
          key={b}
          type="button"
          role="radio"
          aria-checked={deger === b}
          onClick={() => degistir(b)}
          className={`min-w-14 rounded-md px-3 text-[15px] ${
            deger === b ? 'bg-kart font-medium text-metin shadow-[0_1px_2px_rgb(0_0_0/0.08)]' : 'text-soluk'
          }`}
        >
          {b}
        </button>
      ))}
    </div>
  )
}

export function BosDurum({ children }: { children: ReactNode }) {
  return <p className="px-1 py-8 text-center leading-relaxed text-soluk">{children}</p>
}

export function MetinAlani({ className = '', ...p }: ComponentProps<'textarea'>) {
  return (
    <textarea
      {...p}
      className={`w-full rounded-lg border border-cizgi bg-kart px-3 py-2.5 leading-snug placeholder:text-soluk ${className}`}
    />
  )
}

export function Secim({ className = '', ...p }: ComponentProps<'select'>) {
  return <select {...p} className={`h-11 w-full rounded-lg border border-cizgi bg-kart px-2.5 ${className}`} />
}
