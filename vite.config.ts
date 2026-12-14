import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      // Precache the pdf.js worker too, so PDF statements open offline.
      workbox: { globPatterns: ['**/*.{js,mjs,css,html,svg}'], maximumFileSizeToCacheInBytes: 4 * 1024 * 1024 },
      manifest: {
        name: 'Dripcheck — find forgotten subscriptions',
        short_name: 'Dripcheck',
        description: 'Find every recurring charge in your bank statement. Runs on your device; nothing is uploaded.',
        theme_color: '#ff4f00',
        background_color: '#e9eaec',
        display: 'standalone',
        start_url: '.',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }
        ]
      }
    })
  ],
  build: { chunkSizeWarningLimit: 600 }, // pdf.js is ~500 kB, loaded only when a PDF is opened
  test: { environment: 'node' }
});
