import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

// Use the production headers (public/_headers) in `npm run preview` too, so the CSP gets tested locally.
const headers = Object.fromEntries(
  readFileSync(new URL('./public/_headers', import.meta.url), 'utf8')
    .split('/assets/*')[0]
    .split('\n')
    .map(l => l.trim().match(/^([A-Za-z-]+): (.+)$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map(m => [m[1], m[2]])
);

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'],
      // Precache the pdf.js worker too, so PDF statements open offline.
      workbox: { globPatterns: ['**/*.{js,mjs,css,html,svg,woff2}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
      manifest: {
        name: 'Dripcheck — find forgotten subscriptions',
        short_name: 'Dripcheck',
        description: 'Find every recurring charge in your bank statement. Runs on your device; nothing is uploaded.',
        theme_color: '#ff4f00',
        background_color: '#e9eaec',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ]
      }
    })
  ],
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: { input: { main: 'index.html', privacy: 'privacy.html' } }
  },
  preview: { headers }, // pdf.js is ~500 kB, loaded only when a PDF is opened
  test: { environment: 'node' }
});
