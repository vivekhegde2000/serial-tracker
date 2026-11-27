import { defineConfig } from 'vitest/config'

// A dedicated, minimal config -- separate from vite.config.ts -- since
// tests here are pure logic (no DOM, no PWA plugin needed).
export default defineConfig({
  test: {
    environment: 'node',
  },
})
