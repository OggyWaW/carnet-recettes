/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Le dépôt GitHub doit s'appeler exactement « carnet-recettes » (GitHub Pages).
export default defineConfig({
  base: '/carnet-recettes/',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
})
