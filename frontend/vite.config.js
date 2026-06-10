import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Broadcast Community',
        short_name: 'Broadcast',
        description: 'Community broadcast and chat application',
        theme_color: '#4328E8',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/Arshith/',
        icons: [
          {
            src: 'icon.svg',
            sizes: '192x192',
            type: 'image/svg+xml'
          },
          {
            src: 'icon.svg',
            sizes: '512x512',
            type: 'image/svg+xml'
          }
        ]
      }
    })
  ],
  base: process.env.VITE_BASE_PATH || "/Arshith",
})
