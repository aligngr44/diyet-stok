import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Tek bir SVG'den tüm boyutlardaki simgeleri üretir (npm run simgeler).
// Kenar boşluğu zemin rengiyle doldurulsun ki ana ekranda beyaz çerçeve çıkmasın.
export default defineConfig({
  headLinkOptions: { preset: '2023' },
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, resizeOptions: { background: '#3f6b3a' } },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: { background: '#3f6b3a' } },
  },
  images: ['public/logo.svg'],
})
