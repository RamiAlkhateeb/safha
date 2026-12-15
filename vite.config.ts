/// <reference types="vitest/config" />
import { readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves a project site at https://<owner>.github.io/<repo>/, so production builds need that subpath.
// The repo name comes from Actions' GITHUB_REPOSITORY ("owner/repo"); 'safha' is the fallback for local
// `GITHUB_PAGES=true` builds. A repo named <owner>.github.io is served at the root. Local dev stays at '/'.
const repo = process.env.GITHUB_REPOSITORY?.split('/')[1] ?? 'safha'
const pagesBase = repo.toLowerCase().endsWith('.github.io') ? '/' : `/${repo}/`
const base = process.env.GITHUB_PAGES === 'true' ? pagesBase : '/'

// The library's background in light and dark (--bg in tokens.css), for the phone's status bar and the splash screen
const tokens = readFileSync(new URL('src/styles/tokens.css', import.meta.url), 'utf8')
const bgOf = (css: string) => css.match(/--bg:\s*([^;]+);/)![1].trim()
const darkAt = tokens.indexOf('prefers-color-scheme: dark')
const bg = { light: bgOf(tokens), dark: bgOf(tokens.slice(darkAt)) }

/** The status bar (and the browser's bar) takes the library's colour; the reader sets its paper's while it is open */
function themeColor(): Plugin {
  return {
    name: 'safha-theme-color',
    transformIndexHtml: () =>
      (['light', 'dark'] as const).map((scheme) => ({
        tag: 'meta',
        attrs: { name: 'theme-color', content: bg[scheme], media: `(prefers-color-scheme: ${scheme})` },
        injectTo: 'head',
      })),
  }
}

export default defineConfig({
  base,
  plugins: [
    react(),
    themeColor(),
    // Installable and usable offline: a manifest for the home screen, and a service worker that keeps the app's files
    // (src/state/pwa.ts registers it). A new version waits until the library's "حدّث", or until the app is next
    // opened, so an open page never asks for files the new version no longer has.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: base,
        name: 'صفحة',
        short_name: 'صفحة',
        description: 'اقرأ كتب التراث العربي المجانية، وأضف كتبك بصيغة EPUB أو Markdown واقرأها كأنها كتاب مطبوع.',
        lang: 'ar',
        dir: 'rtl',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: bg.light,
        theme_color: bg.light,
        categories: ['books', 'education'],
        // drawn by scripts/icons.mjs
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Everything the app needs, the free books and the fonts' Arabic and Latin letters included (the manifest's icons
        // are added on their own). The .woff copies are for browsers too old for a service worker, and Literata's
        // Cyrillic, Greek and Vietnamese letters wait until a book uses them (below).
        globPatterns: ['**/*.{html,js,css,svg,woff2}'],
        globIgnores: ['**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        navigateFallback: 'index.html',
        clientsClaim: true,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            urlPattern: ({ request, sameOrigin }) => sameOrigin && request.destination === 'font',
            handler: 'CacheFirst',
            options: { cacheName: 'safha-fonts', expiration: { maxEntries: 40 } },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
})
