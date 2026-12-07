/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

const BASE = '/carnet-recettes/'

// Le dépôt GitHub doit s'appeler exactement « carnet-recettes » (GitHub Pages).
export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: 'auto',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Carnet de recettes',
        short_name: 'Recettes',
        description: 'Mes recettes testées, avec calories, portions, mode cuisine et liste de courses.',
        lang: 'fr',
        start_url: BASE,
        scope: BASE,
        display: 'standalone',
        background_color: '#F5F6F2',
        theme_color: '#2F6B4F',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // ciqual.json (≈ 310 Ko) est précaché : la recherche d'aliments marche hors ligne.
        globPatterns: ['**/*.{js,css,html,svg,png,json}'],
        navigateFallback: `${BASE}index.html`,
        // Page de retour de la popup Microsoft : jamais remplacée par l'app.
        navigateFallbackDenylist: [/redirect\.html/],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.googleapis.com',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'google-fonts-css' },
          },
          {
            urlPattern: ({ url }) => url.origin === 'https://fonts.gstatic.com',
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-files',
              cacheableResponse: { statuses: [0, 200] },
              expiration: { maxEntries: 20, maxAgeSeconds: 365 * 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      // redirect.html : page de retour de la popup de connexion Microsoft, hors de l'app.
      input: {
        main: fileURLToPath(new URL('index.html', import.meta.url)),
        redirect: fileURLToPath(new URL('redirect.html', import.meta.url)),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // Les tests ne dépendent pas du .env.local du développeur : synchro OneDrive désactivée.
    env: { VITE_MSAL_CLIENT_ID: '' },
  },
})
