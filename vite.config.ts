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
  test: { environment: 'node' }
});
