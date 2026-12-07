import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['images/*.webp', 'images/logo.png'],
      manifest: {
        name: 'TAMZORYA ACADEMY', short_name: 'TAMZ-ACA', lang: 'fr',
        description: 'Apprendre • Pratiquer • Réussir — communauté d’apprentissage pratique du numérique.',
        theme_color: '#0b1f5c', background_color: '#ffffff', display: 'standalone', start_url: '/', scope: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        navigateFallback: '/index.html',
        globPatterns: ['**/*.{js,css,html,png,webp,svg}'],
        // Jamais de cache des appels Supabase (données sensibles / financières)
        runtimeCaching: [{ urlPattern: ({ url }) => url.hostname.endsWith('supabase.co'), handler: 'NetworkOnly' }]
      }
    })
  ]
})
