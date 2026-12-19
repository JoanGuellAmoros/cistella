import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Cistella — llista de la compra i preus',
        short_name: 'Cistella',
        description: 'Llista de la compra compartida i historial de preus dels supermercats.',
        lang: 'ca',
        theme_color: '#2F7D5B',
        background_color: '#fafaf9',
        display: 'standalone',
        orientation: 'portrait',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        // Els fitxers de l'OCR (~13 MB) no es precarreguen a la instal·lació:
        // es baixen la primera vegada que es fa una foto i queden a la cau.
        globIgnores: ['tesseract/**'],
        navigateFallback: 'index.html',
        runtimeCaching: [
          {
            urlPattern: /\/tesseract\/.+/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'cistella-ocr',
              expiration: {
                maxEntries: 12,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
})
