// Opens a book by id: a seed book (parsed from its Markdown) or one the reader added (from IndexedDB).
import { loadSeedText, seedMeta } from '../books/catalog'
import type { Book } from '../domain/types'
import { getUpload } from './library'

const cache = new Map<string, Book>()

/** null when there is no such book (or it was deleted); fails when the browser can't load its text or read its storage */
export async function loadBook(id: string): Promise<Book | null> {
  const hit = cache.get(id)
  if (hit) return hit
  let book: Book | null = null
  const meta = seedMeta(id)
  if (meta) {
    const text = await loadSeedText(id)
    if (text == null) return null
    const { parseMarkdown } = await import('../import/markdown')
    book = { ...meta, chapters: parseMarkdown(text, meta.title).chapters }
  } else {
    book = (await getUpload(id)) ?? null
  }
  // a PDF's file can be very large: it is read again when it is opened again
  if (book && !book.pdf) cache.set(id, book)
  return book
}

export const dropFromCache = (id: string) => cache.delete(id)
