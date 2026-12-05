import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// Content Security Policy: the browser refuses to load or run anything not
// listed here, so even if some text ever got injected into the page it could
// not pull in a script or send data elsewhere. Everything the app itself
// needs is same-origin; the only outside parties are Google:
//   - accounts.google.com/gsi: the Google Identity Services script (loaded
//     on demand for sign-in, Sync and Export) and its helper frame/styles.
//   - www.googleapis.com: profile (userinfo) and Drive sync.
//   - sheets.googleapis.com: Export to Google Sheet.
//   - *.googleusercontent.com: the signed-in account's profile picture.
// The Google sign-in popup is a separate window on Google's own site, so it
// isn't governed by this policy. GitHub Pages can't send custom headers, so
// the policy ships as a <meta> tag (which can't express frame-ancestors).
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "style-src 'self' https://accounts.google.com/gsi/style",
  "connect-src 'self' https://accounts.google.com/gsi/ https://www.googleapis.com https://sheets.googleapis.com",
  "frame-src https://accounts.google.com/gsi/",
  "img-src 'self' data: https://*.googleusercontent.com",
  // The barcode scanner's camera preview (blob: is its fallback for old browsers).
  "media-src 'self' blob:",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

// Added to the built page only: the Vite dev server relies on inline scripts
// and a websocket for hot reload, which this policy (rightly) would block.
// Test it with `npm run build && npm run preview`.
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: '/serial-tracker/',
  plugins: [
    react(),
    contentSecurityPolicy(),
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
