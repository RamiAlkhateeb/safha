// Markdown → a book: the seed books (src/books/*.md) and Markdown files people add go through the same code.
//
// The format, beyond plain Markdown:
// - Optional front matter (`title:`, `author:`, `lang:`) between two `---` lines.
// - A single `# Title` at the top is the book's title; then each `#` heading starts a chapter (or each `##` when there
//   are no others).
// - Verse in a ```poem fence, one line per bayt, the two halves split by " ... " (or "…" / " | "):
//       ```poem
//       قفا نبكِ من ذكرى حبيبٍ ومنزلِ ... بسقط اللوى بين الدخول فحوملِ
//       ```
//   It is set the Arabic way: the first half (sadr) at the start, the second (ajuz) at the end of the line.
import { Marked } from 'marked'
import { countWords, guessLang } from '../domain/text'
import type { Chapter } from '../domain/types'
import { clean } from './sanitize'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function poemHTML(text: string): string {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean)
  const bayts = lines.map((line) => {
    const [sadr, ...rest] = line.split(/\s+(?:\.\.\.|…|\|)\s+|\s*…\s*/)
    const ajuz = rest.join(' ').trim()
    // The space and line breaks between the halves are not drawn (flex and block layout drop them),
    // but they keep the halves apart in copied text, snippets and highlights
    return `<p class="bayt"><span class="sadr">${esc(sadr.trim())}</span>${ajuz ? ` <span class="ajuz">${esc(ajuz)}</span>` : ''}</p>`
  })
  return `<div class="poem">\n${bayts.join('\n')}\n</div>`
}

const marked = new Marked({
  renderer: {
    code({ text, lang }) {
      return lang === 'poem' || lang === 'شعر' ? poemHTML(text) : false
    },
  },
})

export interface ParsedMarkdown {
  title: string
  author: string
  lang: string
  chapters: Chapter[]
}

const hasText = (html: string) => html.replace(/<[^>]+>/g, '').trim().length > 0

/** Splits sanitised HTML into chapters at its top-level headings */
export function splitChapters(html: string, openingTitle: string): { title: string; chapters: Chapter[] } {
  const root = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html').body.firstElementChild as HTMLElement
  let title = ''
  const h1s = root.querySelectorAll(':scope > h1')
  if (h1s.length === 1 && root.firstElementChild === h1s[0]) {
    title = h1s[0].textContent?.trim() ?? ''
    h1s[0].remove()
  }
  const level = root.querySelectorAll(':scope > h1').length ? 'H1' : root.querySelectorAll(':scope > h2').length ? 'H2' : null
  const parts: { title: string; html: string }[] = []
  let cur = { title: openingTitle, html: '' }
  for (const el of root.children) {
    if (level && el.tagName === level) {
      if (hasText(cur.html)) parts.push(cur)
      cur = { title: el.textContent?.trim() || openingTitle, html: '' }
    } else cur.html += el.outerHTML
  }
  if (hasText(cur.html)) parts.push(cur)
  const chapters = parts.map((p) => {
    const div = document.createElement('div')
    div.innerHTML = p.html
    return { title: p.title, html: p.html, words: countWords(div.textContent ?? '') }
  })
  return { title, chapters }
}

export function parseMarkdown(source: string, fallbackTitle = 'كتاب بلا عنوان'): ParsedMarkdown {
  let md = source.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '')
  const meta: Record<string, string> = {}
  const fm = md.match(/^---\n([\s\S]*?)\n---\n/)
  if (fm) {
    md = md.slice(fm[0].length)
    for (const line of fm[1].split('\n')) {
      const m = line.match(/^(\w+):\s*(.+)$/)
      if (m) meta[m[1].toLowerCase()] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  }
  const html = clean(marked.parse(md, { async: false }))
  const { title, chapters } = splitChapters(html, 'البداية')
  const text = chapters.map((c) => c.html.replace(/<[^>]+>/g, ' ')).join(' ')
  return {
    title: meta.title || title || fallbackTitle,
    author: meta.author || '',
    lang: meta.lang || guessLang(text),
    chapters,
  }
}
