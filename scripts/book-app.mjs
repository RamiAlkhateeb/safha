// The app's own code for books, for the scripts that check them: loaded through Vite, with a page's DOM made up for it.
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const { window } = new JSDOM('')
for (const name of ['window', 'document', 'DOMParser', 'Node', 'Element', 'HTMLElement']) globalThis[name] = name === 'window' ? window : window[name]
const vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const modules = await Promise.all(['/src/books/seeds.ts', '/src/books/libraries.ts', '/src/import/markdown.ts', '/src/domain/text.ts', '/src/domain/places.ts'].map((path) => vite.ssrLoadModule(path)))
await vite.close()

export const document = window.document
export const { SEEDS, READY_LIBRARIES, parseMarkdown, isRTL, around, finder, followHighlight, isLost } = Object.assign({}, ...modules)
