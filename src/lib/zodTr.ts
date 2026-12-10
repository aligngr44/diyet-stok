// Zod'u tek yerden, Türkçe hata mesajlarıyla yapılandırıp dışa veriyoruz.
// Diğer dosyalar 'zod' yerine buradan içe aktarır; ayar böylece her zaman uygulanmış olur.
import { z } from 'zod'

z.config(z.locales.tr())

export { z }
