import type { Tarih } from '../db/tipler'

// new Date().toISOString() UTC'ye çevirir: Türkiye'de (UTC+3) gece 00:00-03:00 arası
// "dün"ü verir. Bu yüzden tarihi yerel saat bileşenlerinden kendimiz kuruyoruz.
export function tarihStr(d: Date = new Date()): Tarih {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const g = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${g}`
}

export function tarihEkle(t: Tarih, gun: number): Tarih {
  const [y, m, g] = t.split('-').map(Number)
  return tarihStr(new Date(y, m - 1, g + gun))
}
