/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import viteReact from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { tanstackRouter } from '@tanstack/router-plugin/vite'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    // Must come before the React plugin
    tanstackRouter({ target: 'react', autoCodeSplitting: true }),
    viteReact(),
    tailwindcss(),
  ],

  resolve: {
    alias: {
      // __dirname does not exist in ES modules
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },

  test: {
    // Most client tests will render React components
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    env: {
      // East of Greenwich, where converting a local date through UTC moves
      // it to the previous day. Date tests depend on it.
      TZ: 'Europe/Sofia',
    },
  },
})
