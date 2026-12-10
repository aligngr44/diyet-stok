// Sayıları Türkçe biçimde gösterme ve kullanıcının yazdığı sayıyı okuma.

const sayi0 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 })
const sayi1 = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 })

// 450 → "450 g", 1250 → "1,25 kg" değil "1,3 kg": mutfakta bu kadar hassasiyet yeterli.
export function gramYaz(gram: number): string {
  const mutlak = Math.abs(gram)
  if (mutlak >= 1000) return `${sayi1.format(gram / 1000)} kg`
  if (mutlak < 10) return `${sayi1.format(gram)} g` // 1,5 g baharat "2 g" görünmesin
  return `${sayi0.format(gram)} g`
}

// Adet bilgisi varsa "≈ 8 adet". Yarım adetler için bir ondalık.
export function adetYaz(gram: number, adetGram?: number): string | null {
  if (!adetGram || adetGram <= 0) return null
  return `${sayi1.format(gram / adetGram)} adet`
}

const kisaTarih = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' })

// "Bugün", "Dün" ya da "8 Ara".
export function gunYaz(tarih: string, bugun: string, dun: string): string {
  if (tarih === bugun) return 'Bugün'
  if (tarih === dun) return 'Dün'
  const [y, m, g] = tarih.split('-').map(Number)
  return kisaTarih.format(new Date(y, m - 1, g))
}

// Telefon klavyesi Türkçe ayarda virgül verir: "1,5" ve "1.5" ikisi de 1.5 olmalı.
export function sayiOku(metin: string): number | null {
  const temiz = metin.trim().replace(/\s/g, '').replace(',', '.')
  if (temiz === '' || !/^-?\d*\.?\d+$/.test(temiz)) return null
  const n = Number(temiz)
  return Number.isFinite(n) ? n : null
}

const gunAdiBicimi = new Intl.DateTimeFormat('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' })

// "2026-12-14" → "14 Aralık Pazartesi"
export function gunBasligi(tarih: string): string {
  const [y, m, g] = tarih.split('-').map(Number)
  return gunAdiBicimi.format(new Date(y, m - 1, g))
}
