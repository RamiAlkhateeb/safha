// One door for files people add. Loaded on demand (the library imports it with import()), so the parsers never
// weigh on the first screen.
import type { Book } from '../domain/types'
import { ImportError, parseEpub } from './epub'
import { parseMarkdown } from './markdown'

export { ImportError }

const stem = (name: string) => name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim()

export async function importFile(file: File): Promise<Book> {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pdf') || file.type === 'application/pdf') {
    throw new ImportError('ملفات PDF غير مدعومة بعد: صفحاتها ثابتة لا تتكيّف مع حجم الخط. حوّل الملف إلى EPUB أولًا، مثلًا ببرنامج Calibre المجاني.')
  }
  if (/\.(mobi|azw3?|kfx)$/.test(name)) throw new ImportError('ملفات كندل غير مدعومة. افتح ملف EPUB أو Markdown.')

  const base = { id: `u${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, source: 'upload' as const, added: Date.now() }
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
  throw new ImportError('هذا النوع من الملفات غير مدعوم. افتح ملف EPUB أو Markdown.')
}
