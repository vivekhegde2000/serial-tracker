import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: '/serial-tracker/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Item Serial Tracker',
        short_name: 'Serial Tracker',
        description: 'Offline-first item, serial number, and location tracker.',
        start_url: '.',
        display: 'standalone',
        background_color: '#16171d',
        // The app's accent color, matching the icons (scripts/generate-icons.cjs).
        theme_color: '#4f46e5',
        icons: [
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // No API calls in this app — everything is local (IndexedDB), so we
        // only need to precache the built app shell for offline startup.
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
      },
    }),
  ],
})
