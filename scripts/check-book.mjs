// Checks a free book before it is published: node scripts/check-book.mjs <id>
// It reads src/books/<id>.md the way the app does, lists its chapters, and looks for what usually goes wrong when a text
// is taken out of a PDF or a web page. An error must be mended; a warning is for someone to look at. Exits 1 on errors.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

const id = process.argv[2]
if (!id) {
  console.error('node scripts/check-book.mjs <id>')
  process.exit(1)
}

const errors = []
const warnings = []
const root = new URL('..', import.meta.url)
const file = new URL(`src/books/${id}.md`, root)
if (!/^[a-z][a-z0-9-]*$/.test(id)) errors.push('the id is its address (/read/<id>): small Latin letters, digits and dashes only')
if (!existsSync(file)) {
  console.error(`ERROR  there is no src/books/${id}.md`)
  process.exit(1)
}

// the importers need a page's DOM
const { window } = new JSDOM('')
for (const name of ['window', 'document', 'DOMParser', 'Node', 'Element', 'HTMLElement']) globalThis[name] = name === 'window' ? window : window[name]
const vite = await createServer({ configFile: false, server: { middlewareMode: true, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } })
const load = (path) => vite.ssrLoadModule(path)
const [{ SEEDS }, { READY_LIBRARIES }, { parseMarkdown }, { isRTL }] = await Promise.all(
  ['/src/books/seeds.ts', '/src/books/libraries.ts', '/src/import/markdown.ts', '/src/domain/text.ts'].map(load),
)
await vite.close()

const source = readFileSync(file, 'utf8')
const meta = SEEDS.find((b) => b.id === id)
const { chapters } = parseMarkdown(source)
const page = window.document.createElement('div')
page.innerHTML = chapters.map((c) => c.html).join('\n')
const text = page.textContent

// ---- its line in the list ----
if (!meta) errors.push('it has no entry in SEEDS (src/books/seeds.ts)')
else {
  if (!isRTL(meta.lang)) errors.push('the free books are in Arabic: lang must be "ar"')
  if (!meta.blurb) errors.push('it has no blurb: the line under its title, in the library and when its link is shared')
  else if (meta.blurb.length > 90) warnings.push(`the blurb is long (${meta.blurb.length} letters, the others have under 60)`)
  if (!meta.author) errors.push('it has no author')
  if (SEEDS.some((b) => b.id !== id && b.title === meta.title)) errors.push('another book has the same title')
  if (!READY_LIBRARIES.some((l) => l.books.includes(id))) errors.push('it is in none of the ready-made libraries (src/books/libraries.ts)')
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  if (!meta.colors) errors.push('it has no cover colours')
  else {
    const [a, b] = meta.colors.map(light).sort((x, y) => y - x)
    const contrast = (a + 0.05) / (b + 0.05)
    if (!(contrast >= 4.5)) errors.push(`the title is hard to read on its cover: contrast ${contrast.toFixed(1)}, at least 4.5 is needed`)
  }
  // what is sold must never be in this public repository
  for (const title of meta.sample?.rest ?? []) if (chapters.some((c) => c.title === title)) errors.push(`«${title}» is sold: it must not be in this file`)
}

// ---- its text ----
if (chapters.length < 2) errors.push(`${chapters.length} chapter: a book needs two or more, each under a "##" heading`)
for (const c of chapters) {
  if (c.title === 'البداية') errors.push('there is text before the first chapter heading')
  if (c.words <= 10) errors.push(`«${c.title}» has almost no text (${c.words} words)`)
  if (c.words > 12000) warnings.push(`«${c.title}» is very long (${c.words} words)`)
}
const titles = chapters.map((c) => c.title)
for (const t of new Set(titles.filter((t, i) => titles.indexOf(t) !== i))) warnings.push(`two chapters are called «${t}»`)
for (const bayt of page.querySelectorAll('.bayt')) if (bayt.querySelectorAll('.sadr, .ajuz').length !== 2) errors.push(`a verse without its second half: ${bayt.textContent}`)

const pictures = [...source.matchAll(/<img\b[^>]*>|!\[[^\]]*\]\([^)]*\)/g)].map((m) => m[0])
for (const tag of pictures) {
  const name = tag.match(/^<img\b[^>]*\bsrc="([^"]+)"/)?.[1]
  if (!name || !/^[\w-]+\.webp$/.test(name)) errors.push(`a picture must be written <img src="name.webp" alt="…">: ${tag.slice(0, 80)}`)
  else if (!existsSync(new URL(`src/books/${id}/${name}`, root))) errors.push(`the picture src/books/${id}/${name} is missing`)
  if (name && !/\balt="[^"]+"/.test(tag)) errors.push(`a picture has no words for those who can't see it: ${name}`)
}

const some = (found, what) => found.length && warnings.push(`${what}: ${found.length}, e.g. ${[...new Set(found)].slice(0, 3).map((s) => `«${s.trim().slice(0, 50)}»`).join(' ')}`)
if (text.includes('\uFFFD')) errors.push('some letters were lost (�)')
if (/[\uFB50-\uFDCF\uFDF0-\uFDF1\uFDF3-\uFDF9\uFE70-\uFEFC]/.test(text)) errors.push("letters are stored by their shapes, as some PDFs do: turn them into plain letters (String.normalize('NFKC'))")
const paragraphs = [...page.querySelectorAll('p:not(.bayt)')].map((p) => p.textContent.trim())
some(paragraphs.filter((p) => /^[\d٠-٩\s–—-]{1,9}$/.test(p)), 'paragraphs that are only a number (page numbers?)')
const open = paragraphs.filter((p) => p.length > 30 && !/[.!؟?:؛…»")\]]$/.test(p))
if (open.length > 3 && open.length > paragraphs.length / 4) some(open, 'paragraphs that stop in the middle of a sentence (lines of a printed page?)')
const short = paragraphs.filter((p) => p.length > 3 && p.length < 60)
some(short.filter((p) => short.filter((q) => q === p).length > 2), 'the same short line again and again (the head of a printed page?)')
some(text.match(/https?:\/\/\S+|www\.\S+/g) ?? [], 'addresses (links do not work inside a book)')
some(text.match(/\[\d+\]|\[عدل\]/g) ?? [], 'footnote numbers or links of a web page')
some(text.match(/(?:[\p{Script=Arabic}] ){5,}/gu) ?? [], 'words with their letters apart')

const words = chapters.reduce((a, c) => a + c.words, 0)
const first = (html) => {
  page.innerHTML = html
  return page.textContent.replace(/\s+/g, ' ').trim()
}
console.log(`\n${meta ? `${meta.title} · ${meta.author}` : id}`)
console.log(`${chapters.length} chapters, ${words} words, about ${Math.round(words / 180)} minutes, ${Math.round(statSync(file).size / 1024)} KB, ${pictures.length} pictures${meta?.excerpt ? ', a selection (excerpt)' : ''}${meta?.sample ? ', a sample of a book that is sold' : ''}\n`)
for (const [i, c] of chapters.entries()) {
  const t = first(c.html)
  console.log(`${String(i + 1).padStart(3)}. ${c.title} (${c.words})\n     ${t.slice(0, 70)} … ${t.slice(-50)}`)
}
console.log('')
for (const e of errors) console.log(`ERROR  ${e}`)
for (const w of warnings) console.log(`look   ${w}`)
console.log(errors.length ? `\n${errors.length} to mend` : '\nReady')
process.exit(errors.length ? 1 : 0)
