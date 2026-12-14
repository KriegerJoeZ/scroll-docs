import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ command }) => ({
  base: command === 'build' ? '/scroll-docs/' : '/',
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'Scroll Docs',
        short_name: 'Scroll Docs',
        description: 'Lire n’importe quel document quelques lignes à la fois.',
        lang: 'fr',
        theme_color: '#101012',
        background_color: '#101012',
        display: 'standalone',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,mjs,css,html,png}'], maximumFileSizeToCacheInBytes: 5_000_000 },
    }),
  ],
}))
