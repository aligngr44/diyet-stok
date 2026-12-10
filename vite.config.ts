/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // GitHub Pages uygulamayı kullanici.github.io/DEPO-ADI/ altında sunar; yayın iş akışı
  // BASE_PATH'i depo adından verir. Yerelde kök dizin.
  base: process.env.BASE_PATH ?? '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Yeni sürüm yayınlanınca uygulama bir sonraki açılışta kendini günceller.
      // Veri IndexedDB'de durduğu için güncelleme veriye dokunmaz.
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'logo.svg'],
      manifest: {
        name: 'Diyet ve Stok',
        short_name: 'Diyet',
        description: 'Haftalık diyet planı ve market stok takibi',
        lang: 'tr',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#f6f5f1',
        background_color: '#f6f5f1',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Uygulamanın tüm dosyaları ilk açılışta önbelleğe alınır; sonra internet hiç gerekmez.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: 'index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
  },
})
