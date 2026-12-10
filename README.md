# Diyet ve Stok

Telefonda çalışan, çevrimdışı, kişisel haftalık diyet ve market stok takibi. Sunucu yok; tüm veri telefonun tarayıcısında (IndexedDB) durur.

## Nasıl çalışır

1. **Hafta → Yeni haftalık liste al**: "Metni kopyala" ile profilin, stoğun ve besin adların Claude'a gidecek bir metne dönüşür.
2. Claude'un cevabını yapıştır. Uygulama JSON'u ayıklar, doğrular, bilinmeyen malzeme adlarını sorar, önizletir ve kaydeder.
3. **Bugün**: her öğünü Yedim / Kısmen / Atladım diye işaretle.
4. **Market**: aldıklarını gir (gram ya da adet).
5. **Stok**: kalan miktarlar ve bu haftanın planına yetip yetmediği. Sayım ya da fire ile düzelt.
6. **Liste**: planlanmış öğünler için eksik olanlar; paylaşılabilir.

Stok bir tabloda tutulmaz, olaylardan hesaplanır:

```
stok(besin) = Σ alımlar − Σ (yenen öğündeki gram × oran) + Σ düzeltmeler
```

Bu hesap `src/lib/stok.ts` içinde saf fonksiyonlardır ve Vitest ile test edilir.

## Telefona kurulum

Yayın adresini telefonda aç:
- **iPhone (Safari)**: Paylaş → Ana Ekrana Ekle
- **Android (Chrome)**: ⋮ → Uygulamayı yükle

İlk açılıştan sonra internet gerekmez.

**Yedek:** Veri yalnızca o telefonda durur. Ayarlar → Yedeği dışa aktar ile ara sıra telefon dışında bir yere yedek al.

## Geliştirme

```bash
npm install
npm run dev -- --host   # telefondan aynı Wi-Fi ile aç
npm test                # testler
npm run build           # üretim derlemesi
npm run simgeler        # public/logo.svg'den simgeleri yeniden üret
```

`main` dalına her gönderimde GitHub Actions testleri çalıştırır ve geçerse GitHub Pages'e yayınlar (`.github/workflows/yayin.yml`).

## Yapı

- `src/lib/` saf fonksiyonlar: stok, alışveriş listesi, plan JSON doğrulama, eşleştirme, prompt
- `src/db/` Dexie şeması, veritabanı işlemleri, yedek
- `src/ekranlar/` ekranlar
