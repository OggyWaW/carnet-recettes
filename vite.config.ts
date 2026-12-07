/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Le dépôt GitHub doit s'appeler exactement « carnet-recettes » (GitHub Pages).
export default defineConfig({
  base: '/carnet-recettes/',
  plugins: [react()],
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
