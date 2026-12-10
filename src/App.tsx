import { CalendarDays, ChevronLeft, ListChecks, Package, Settings, ShoppingBasket, Sun } from 'lucide-react'
import type { ComponentType } from 'react'
import Alisveris from './ekranlar/Alisveris'
import Ayarlar from './ekranlar/Ayarlar'
import Bugun from './ekranlar/Bugun'
import Hafta from './ekranlar/Hafta'
import Market from './ekranlar/Market'
import PlanAl from './ekranlar/PlanAl'
import Stok from './ekranlar/Stok'
import { type Ekran, useEkran } from './lib/yonlendirme'

// Alt çubukta 5 sekme: iOS ve Android yönergeleri en fazla 5 öneriyor, 6'sı başparmakla
// dokunulamayacak kadar daralıyor. Ayarlar az kullanılır, sağ üstteki dişliye taşındı.
const SEKMELER: { id: Ekran; ad: string; Ikon: ComponentType<{ size?: number; strokeWidth?: number }> }[] = [
  { id: 'bugun', ad: 'Bugün', Ikon: Sun },
  { id: 'hafta', ad: 'Hafta', Ikon: CalendarDays },
  { id: 'stok', ad: 'Stok', Ikon: Package },
  { id: 'market', ad: 'Market', Ikon: ShoppingBasket },
  { id: 'liste', ad: 'Liste', Ikon: ListChecks },
]

const BASLIKLAR: Record<Ekran, string> = {
  bugun: 'Bugün',
  hafta: 'Hafta',
  stok: 'Stok',
  market: 'Market alımı',
  liste: 'Alışveriş listesi',
  ayarlar: 'Ayarlar',
  'plan-al': 'Yeni haftalık liste',
}

// Sekme çubuğunda görünmeyen ekranlar, hangi sekmenin altında sayılır ve geri tuşu nereye döner.
const UST: Partial<Record<Ekran, Ekran>> = { 'plan-al': 'hafta' }

export default function App() {
  const [ekran, git] = useEkran()
  const ust = UST[ekran]
  const sekme = ust ?? ekran

  function icerik() {
    switch (ekran) {
      case 'bugun':
        return <Bugun planAl={() => git('plan-al')} />
      case 'hafta':
        return <Hafta planAl={() => git('plan-al')} />
      case 'stok':
        return <Stok />
      case 'market':
        return <Market />
      case 'liste':
        return <Alisveris planAl={() => git('plan-al')} />
      case 'ayarlar':
        return <Ayarlar />
      case 'plan-al':
        return <PlanAl bitti={() => git('hafta')} />
    }
  }

  return (
    <div className="mx-auto flex h-dvh max-w-lg flex-col">
      <header className="flex items-center gap-1 border-b border-cizgi bg-zemin px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top,0px))]">
        {ust && (
          <button
            type="button"
            aria-label="Geri"
            onClick={() => git(ust)}
            className="-ml-2.5 grid size-11 place-items-center rounded-full text-vurgu active:bg-cizgi"
          >
            <ChevronLeft size={24} strokeWidth={2} />
          </button>
        )}
        <h1 className="flex-1 text-xl font-semibold">{BASLIKLAR[ekran]}</h1>
        <button
          type="button"
          aria-label="Ayarlar"
          onClick={() => git('ayarlar')}
          className={`-mr-2 grid size-11 place-items-center rounded-full active:bg-cizgi ${
            ekran === 'ayarlar' ? 'text-vurgu' : 'text-soluk'
          }`}
        >
          <Settings size={22} strokeWidth={1.75} />
        </button>
      </header>

      <main className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        <div key={ekran}>{icerik()}</div>
      </main>

      <nav className="grid grid-cols-5 border-t border-cizgi bg-kart pb-[env(safe-area-inset-bottom,0px)]">
        {SEKMELER.map(({ id, ad, Ikon }) => {
          const secili = sekme === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => git(id)}
              aria-current={secili ? 'page' : undefined}
              className={`flex h-14 flex-col items-center justify-center gap-0.5 text-[11px] active:bg-zemin ${
                secili ? 'font-medium text-vurgu' : 'text-soluk'
              }`}
            >
              <Ikon size={22} strokeWidth={secili ? 2.25 : 1.75} />
              {ad}
            </button>
          )
        })}
      </nav>
    </div>
  )
}
