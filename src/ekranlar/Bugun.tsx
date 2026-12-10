import { useOgunler } from '../db/kancalar'
import { gunBasligi } from '../lib/bicim'
import { tarihStr } from '../lib/tarih'
import { BosDurum, Buton, Liste } from '../ui'
import OgunKarti from './OgunKarti'

export default function Bugun({ planAl }: { planAl: () => void }) {
  const bugun = tarihStr()
  const gunler = useOgunler(bugun, bugun)
  if (!gunler) return null
  const ogunler = gunler.get(bugun) ?? []
  const kalan = ogunler.filter((o) => o.durum === 'bekliyor').length

  return (
    <>
      <p className="mb-3 px-1 text-soluk">
        {gunBasligi(bugun)}
        {ogunler.length > 0 && (kalan > 0 ? ` · ${kalan} öğün kaldı` : ' · hepsi işaretlendi')}
      </p>
      {ogunler.length === 0 ? (
        <div className="text-center">
          <BosDurum>Bugün için planlanmış öğün yok.</BosDurum>
          <Buton onClick={planAl}>Yeni liste al</Buton>
        </div>
      ) : (
        <Liste>
          {ogunler.map((o) => (
            <OgunKarti key={o.id} ogun={o} />
          ))}
        </Liste>
      )}
    </>
  )
}
