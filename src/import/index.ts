// One door for files people add. Loaded on demand (the library imports it with import()), so the parsers never
// weigh on the first screen.
import type { Book } from '../domain/types'
import { parseEpub } from './epub'
import { ImportError } from './error'
import { parseMarkdown } from './markdown'

export { ImportError }

const stem = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()

export async function importFile(file: File): Promise<Book> {
  const name = file.name.toLowerCase()
  if (/\.(mobi|azw3?|kfx)$/.test(name)) throw new ImportError('ملفات كندل غير مدعومة. افتح ملف EPUB أو PDF أو Markdown.')

  const base = { id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, source: 'upload' as const, added: Date.now() }
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    // on its own: it is large, and most books are not PDFs
    const { parsePdf } = await import('./pdf')
    const pdf = await file.arrayBuffer()
    return { ...base, ...(await parsePdf(pdf, stem(file.name))), chapters: [], pdf }
  }
  if (name.endsWith('.epub') || file.type === 'application/epub+zip') {
    const p = await parseEpub(await file.arrayBuffer(), stem(file.name))
    if (!p.chapters.length) throw new ImportError('لم نجد نصًّا يمكن قراءته في هذا الملف.')
    return { ...base, title: p.title, author: p.author, lang: p.lang, chapters: p.chapters, cover: p.cover }
  }
  if (/\.(md|markdown|txt)$/.test(name) || file.type.startsWith('text/')) {
    const p = parseMarkdown(await file.text(), stem(file.name))
    if (!p.chapters.length) throw new ImportError('لم نجد نصًّا يمكن قراءته في هذا الملف.')
    return { ...base, title: p.title, author: p.author, lang: p.lang, chapters: p.chapters }
  }
  throw new ImportError('هذا النوع من الملفات غير مدعوم. افتح ملف EPUB أو PDF أو Markdown.')
}
