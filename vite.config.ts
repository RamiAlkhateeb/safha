/// <reference types="vitest/config" />
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { SEEDS } from './src/books/seeds.ts'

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

// What a report of a problem says about the version: every push to main is one, so the day it was built
const version = new Date().toISOString().slice(0, 10)

const owner = process.env.GITHUB_REPOSITORY?.split('/')[0] ?? 'ramialkhateeb'
const site = `https://${owner.toLowerCase()}.github.io${pagesBase}`
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

/**
 * A page for every free book, read/<id>.html: the app's own page with the book's name, line and picture. A book's address
 * is what gets shared and put in a profile; without a file there, GitHub Pages answers it with a 404 (the app still
 * opens, from 404.html) and an app that shows links as cards has nothing to show.
 */
function bookPages(): Plugin {
  return {
    name: 'safha-book-pages',
    apply: 'build',
    enforce: 'post',
    writeBundle({ dir }) {
      const page = readFileSync(join(dir!, 'index.html'), 'utf8')
      mkdirSync(join(dir!, 'read'), { recursive: true })
      for (const { id, title, author, blurb = '', sample } of SEEDS) {
        const name = `${title}${sample ? `: ${sample.free} مجانًا` : ` · ${author}`}`
        const card = {
          'og:type': 'book',
          'og:site_name': 'صفحة',
          'og:title': name,
          'og:description': blurb,
          'og:url': `${site}read/${id}`,
          // drawn by scripts/share.mjs
          'og:image': `${site}${sample ? `share/${id}.png` : 'icon-512.png'}`,
        }
        const tags = Object.entries(card).map(([property, content]) => `<meta property="${property}" content="${esc(content)}" />`)
        if (sample) tags.push('<meta name="twitter:card" content="summary_large_image" />')
        writeFileSync(
          join(dir!, 'read', `${id}.html`),
          page
            .replace(/<title>[^<]*<\/title>/, () => `<title>${esc(name)} · صفحة</title>`)
            .replace(/(<meta name="description" content=")[^"]*/, (_, start: string) => start + esc(blurb))
            .replace('</head>', () => `\n    ${tags.join('\n    ')}\n  </head>`),
        )
      }
    },
  }
}

/**
 * What draws the pictures of scanned PDFs (JBIG2, JPEG 2000) and their colours, for src/import/pdf.ts: PDF.js asks for
 * these files by name, in one folder.
 */
function pdfDecoders(): Plugin {
  const files = ['jbig2.wasm', 'openjpeg.wasm', 'qcms_bg.wasm']
  const read = (name: string) => readFileSync(new URL(`node_modules/pdfjs-dist/wasm/${name}`, import.meta.url))
  return {
    name: 'safha-pdf-decoders',
    generateBundle() {
      for (const name of files) this.emitFile({ type: 'asset', fileName: `pdf/${name}`, source: read(name) })
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = files.find((f) => req.url?.split('?')[0].endsWith(`/pdf/${f}`))
        if (!name) return next()
        res.setHeader('Content-Type', 'application/wasm')
        res.end(read(name))
      })
    },
  }
}

export default defineConfig({
  define: { __VERSION__: JSON.stringify(version) },
  base,
  plugins: [
    react(),
    themeColor(),
    bookPages(),
    pdfDecoders(),
    // Installable and usable offline: a manifest for the home screen, and a service worker that keeps the app's files
    // (src/state/pwa.ts registers it). A new version waits until the library's "حدّث", or until the app is next
    // opened, so an open page never asks for files the new version no longer has.
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['favicon.png'],
      manifest: {
        id: base,
        name: 'صفحة',
        short_name: 'صفحة',
        description: 'اقرأ كتبًا مجانية في المال والمحاسبة، وأضف كتبك بصيغة EPUB أو PDF أو Markdown واقرأها كأنها كتاب مطبوع.',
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
        globPatterns: ['**/*.{html,js,mjs,css,svg,webp,wasm,woff2}'],
        // The books' own pages (bookPages) are for links from outside: once installed, index.html answers for them.
        globIgnores: ['read/**', '**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese}-*.woff2'],
        navigateFallback: 'index.html',
        // the free books' PDFs (public/books) are files, not pages of the app
        navigateFallbackDenylist: [/\.pdf$/],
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
