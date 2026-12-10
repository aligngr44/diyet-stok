import { useEffect, useState } from 'react'

// Adres çubuğunda #/stok gibi "hash" kullanıyoruz. Neden react-router değil:
// GitHub Pages yalnızca statik dosya sunar; /stok adresini yenileyince 404 verir.
// # sonrası sunucuya hiç gitmez, bu yüzden her ekran yenilenebilir ve geri tuşu çalışır.
export const EKRANLAR = ['bugun', 'hafta', 'stok', 'market', 'liste', 'ayarlar', 'plan-al'] as const
export type Ekran = (typeof EKRANLAR)[number]

function okunan(): Ekran {
  const h = window.location.hash.replace(/^#\/?/, '')
  return (EKRANLAR as readonly string[]).includes(h) ? (h as Ekran) : 'bugun'
}

export function useEkran(): [Ekran, (e: Ekran) => void] {
  const [ekran, setEkran] = useState<Ekran>(okunan)
  useEffect(() => {
    const dinle = () => setEkran(okunan())
    window.addEventListener('hashchange', dinle)
    return () => window.removeEventListener('hashchange', dinle)
  }, [])
  return [ekran, (e) => (window.location.hash = `/${e}`)]
}
