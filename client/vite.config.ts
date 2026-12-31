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

  server: {
    proxy: {
      // The API runs with `wrangler dev` in server/. Proxying keeps it on the
      // app's origin, as in production, where one Worker serves both, so
      // cookies work the same way and there is no CORS.
      '/api': 'http://localhost:8787',
    },
  },

  build: {
    rolldownOptions: {
      // The app, and the page /docs with the description of the API
      input: ['index.html', 'docs.html'],
      output: {
        // Keep the libraries loaded at startup out of the app chunk, so a
        // change to the app code does not make browsers download them
        // again. '$initial' takes only modules loaded at startup: libraries
        // that load later with a page, such as zod and react-hook-form,
        // stay in their lazy chunks.
        codeSplitting: {
          groups: [
            {
              name: 'react',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              tags: ['$initial'],
              priority: 2,
            },
            {
              name: 'vendor',
              test: /[\\/]node_modules[\\/]/,
              tags: ['$initial'],
              priority: 1,
            },
          ],
        },
      },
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
