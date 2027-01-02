// What an edit does to a free book that readers already have: node scripts/book-changes.mjs <id> [the published version, origin/main]
// A reader's place, bookmarks and highlights are saved as a chapter's number and a count of letters from its start, its
// title included (CLAUDE.md). So text added or taken away moves every mark after it in that chapter onto other words,
// and a chapter put in, taken out or moved does it to every chapter after it. The words kept in the list of highlights
// do not change. This says which marks that is. Exits 1 when the book is not in both versions.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { READY_LIBRARIES, SEEDS, document, parseMarkdown } from './book-app.mjs'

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

/** The chapter that now has the text of an old one: the same text or title, else the one still in its place */
const lasting = was.map((c, i) => {
  if (now[i]?.text === c.text) return i
  for (const key of ['text', 'title']) {
    if (now[i]?.[key] === c[key]) return i
    const at = now.findIndex((n) => n[key] === c[key])
    if (at >= 0) return at
  }
  const taken = now[i] && was.some((o) => o !== c && (o.text === now[i].text || o.title === now[i].title))
  return now[i] && !taken ? i : -1
})

let broken = 0
let moved = false
for (const [i, c] of was.entries()) {
  const at = lasting[i]
  const name = `${i + 1}. «${c.title}»`
  if (at !== i) {
    moved = true
    broken++
    say(at < 0 ? `MARKS    ${name} is gone: marks in it land in the chapter that took its place` : `MARKS    ${name} is now chapter ${at + 1}: every place, bookmark and highlight in it lands in another chapter`)
    continue
  }
  const n = now[at]
  if (n.text === c.text) {
    if (n.html !== c.html) say(`safe     ${name}: only its form or pictures changed, its letters are the same`)
    continue
  }
  let start = 0
  while (start < c.text.length && c.text[start] === n.text[start]) start++
  let end = 0
  while (end < Math.min(c.text.length, n.text.length) - start && c.text.at(-1 - end) === n.text.at(-1 - end)) end++
  const by = n.text.length - c.text.length
  const part = (letters) => `${Math.round((letters / c.text.length) * 100)}%`
  const touched = c.text.length - end - start
  if (!touched && !end) say(`safe     ${name}: text added at its end`)
  else if (by === 0 || end === 0) {
    say(`near     ${name}: from ${part(start)} to ${part(start + touched)} of it. Marks there may be off; those before${end ? ' and after' : ''} stay right`)
    broken++
  } else {
    broken++
    say(`MARKS    ${name}: changed from ${part(start)} on. Highlights after that (${part(c.text.length - start)} of the chapter) move ${Math.abs(by)} letters, onto other words${start < c.title.length ? '. Its title changed, so that is all of them' : ''}`)
  }
}
for (const [i, n] of now.entries()) if (!lasting.includes(i)) say(`new      ${i + 1}. «${n.title}»`)

console.log(
  !changes
    ? '\nNothing changed'
    : broken
      ? `\nReaders' marks: affected in ${broken} of ${was.length} chapters. Tell the owner before they decide${moved && now.length > was.length ? '. Adding chapters at the end instead keeps every mark' : ''}`
      : "\nReaders' marks: all stay right",
)
