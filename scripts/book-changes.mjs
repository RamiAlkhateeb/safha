// What an edit does to a free book that readers already have: node scripts/book-changes.mjs <id> [the published version, origin/main]
// Readers' highlights, bookmarks and places follow their words to where they are now (src/domain/places.ts). Only words
// that are gone can't be followed: a highlight on them stays in the lists, and is no longer on the page. This tries
// every few words of the published text by the app's own rule, and says which those are.
// Exits 1 when the book is not in both versions.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { READY_LIBRARIES, SEEDS, around, document, finder, followHighlight, isLost, parseMarkdown } from './book-app.mjs'

// Node says at every run that reading TypeScript is new
process.removeAllListeners('warning')

const [id, from = 'origin/main'] = process.argv.slice(2)
const root = new URL('..', import.meta.url)
const published = (path) => {
  try {
    return execFileSync('git', ['show', `${from}:${path}`], { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] })
  } catch {
    return null
  }
}
const fail = (why) => {
  console.error(`ERROR  ${why}`)
  process.exit(1)
}
if (!/^[a-z][a-z0-9-]*$/.test(id ?? '')) fail('node scripts/book-changes.mjs <id> [version]')
const path = `src/books/${id}.md`
const before = published(path)
if (before == null) fail(`${path} is not in ${from}: a book is edited once it is published`)
const file = new URL(path, root)
const meta = SEEDS.find((b) => b.id === id)
if (!meta || !existsSync(file)) fail(`«${id}» is not here any more. Its id is its address and holds every reader's marks: it must stay`)

const load = async (ts) => import(`data:text/javascript;base64,${Buffer.from(stripTypeScriptTypes(ts)).toString('base64')}`)
const wasMeta = (await load(published('src/books/seeds.ts'))).SEEDS.find((b) => b.id === id) ?? {}
const wasLibraries = (await load(published('src/books/libraries.ts'))).READY_LIBRARIES

// ---- its entry ----
const show = (v) => (v === undefined ? '(none)' : typeof v === 'string' ? `«${v}»` : JSON.stringify(v))
let changes = 0
const say = (line) => {
  changes++
  console.log(line)
}
console.log(`\n${meta.title}: what readers have now (${from}) and this edit\n`)
for (const key of new Set([...Object.keys(wasMeta), ...Object.keys(meta)]))
  if (JSON.stringify(wasMeta[key]) !== JSON.stringify(meta[key])) say(`entry    ${key}: ${show(wasMeta[key])} → ${show(meta[key])}`)
const names = (all) => all.filter((l) => l.books.includes(id)).map((l) => l.name).join('، ')
if (names(wasLibraries) !== names(READY_LIBRARIES)) say(`entry    libraries: ${names(wasLibraries)} → ${names(READY_LIBRARIES)}`)
const files = execFileSync('git', ['status', '--porcelain', '--', `src/books/${id}/`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
const sent = execFileSync('git', ['diff', '--name-status', from, '--', `src/books/${id}/`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
if (files || sent) say(`pictures ${[...new Set(`${sent}\n${files}`.split('\n').map((l) => l.trim()).filter(Boolean))].join(', ')}`)

// ---- its chapters, each with its letters as the reader counts them ----
const holder = document.createElement('div')
const read = (source) =>
  parseMarkdown(source).chapters.map(({ title, html }) => {
    holder.innerHTML = html
    return { title, html, text: title + holder.textContent }
  })
const was = read(before)
const now = read(readFileSync(file, 'utf8'))

const titles = now.map((c) => c.title)
const book = finder({ titles, text: (ch) => now[ch].text })
const letters = (text) => text.replace(/[^\p{L}\p{N}]/gu, '')
const short = (text) => (text.length > 90 ? `${text.slice(0, 50)} … ${text.slice(-30)}` : text)

let gone = 0
let tried = 0
const taken = new Set()
for (const [ch, { title, html, text }] of was.entries()) {
  const at = book.home({ ch, chTitle: title })
  const same = now[at]?.text === text
  const name = `${ch + 1}. «${title}»`
  const here = titles.includes(title) || (now[at] && !was.some((c) => c.title === titles[at]))
  if (here) taken.add(at)
  if (same && at === ch) {
    if (now[at].html !== html) say(`form     ${name}: only its form or pictures changed`)
    continue
  }
  // eight words at a time, as a reader would mark them
  const lost = []
  let corrected = 0
  for (const m of text.slice(title.length).matchAll(/(?:\S+\s*){1,8}/g)) {
    const s = title.length + m.index
    const words = m[0].trim()
    if (!letters(words)) continue
    tried++
    const h = followHighlight({ ch, chTitle: title, s, e: s + words.length, text: words, near: around(text, s, s + words.length) }, book)
    if (!isLost(h)) {
      if (letters(now[h.ch].text.slice(h.s, h.e)) !== letters(words)) corrected++
      continue
    }
    const last = lost.at(-1)
    if (last && !letters(text.slice(last.e, s))) last.e = s + words.length
    else lost.push({ s, e: s + words.length })
    gone++
  }
  const by = here ? now[at].text.length - text.length : 0
  const moved = !here ? ' is gone' : `${titles[at] === title ? '' : `, now «${titles[at]}»`}${at === ch ? '' : `, now chapter ${at + 1}`}`
  say(`text     ${name}${moved}${same || !here ? '' : `: ${by > 0 ? '+' : ''}${by} letters${corrected ? `, ${corrected} passages corrected` : ''}`}`)
  for (const { s, e } of lost) console.log(`  GONE   ${short(text.slice(s, e).replace(/\s+/g, ' '))}`)
}
for (const [i, title] of titles.entries()) if (!taken.has(i)) say(`new      ${i + 1}. «${title}»`)

console.log(
  !changes
    ? '\nNothing changed'
    : gone
      ? `\nReaders' marks: highlights on the words marked GONE (${gone} of ${tried} passages tried) stay in the lists but leave the page. All others follow their words. Tell the owner before they decide`
      : "\nReaders' marks: all follow their words",
)
