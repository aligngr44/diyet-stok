// Besin adlarını karşılaştırılabilir hale getirir: "  Yulaf   EZMESİ " → "yulaf ezmesi".
// toLocaleLowerCase('tr-TR') önemli: düz toLowerCase() "I"yı "i" yapar, Türkçede "ı" olmalı.
export function adNormalizeEt(ad: string): string {
  return ad.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR')
}
