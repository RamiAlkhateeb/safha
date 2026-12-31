// Books people add, kept in this browser's IndexedDB: the list (meta) apart from the text (content), so the library
// opens without loading every book. Nothing is uploaded anywhere. A deleted book is only marked so at first
// (`BookMeta.deleted`): it can be put back for KEEP_DAYS, then it is erased with everything kept about it.
import { useSyncExternalStore } from 'react'
import { daysLeft } from '../domain/deleted'
import type { Book, BookMeta } from '../domain/types'
import { forgetBook } from './reading'

const DB = 'safha'
let dbPromise: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('meta', { keyPath: 'id' })
      req.result.createObjectStore('content', { keyPath: 'id' })
    }
    req.onsuccess = () => {
      req.result.onclose = forget
      resolve(req.result)
    }
    req.onerror = () => reject(req.error)
  })
  // a database that did not open, or that the browser closed, is opened again the next time it is needed
  const forget = () => {
    if (dbPromise === opening) dbPromise = null
  }
  opening.catch(forget)
  dbPromise = opening
  return opening
}

function tx<T>(stores: string[], mode: IDBTransactionMode, run: (t: IDBTransaction) => IDBRequest<T> | void): Promise<T | undefined> {
  return db().then(
    (d) =>
      new Promise((resolve, reject) => {
        const t = d.transaction(stores, mode)
        const req = run(t)
        t.oncomplete = () => resolve(req ? req.result : undefined)
        t.onerror = () => reject(t.error)
        t.onabort = () => reject(t.error)
      }),
  )
}

export interface Uploads {
  /** 'failed': the browser did not let us read them, which is not the same as having none */
  status: 'loading' | 'ready' | 'failed'
  books: BookMeta[]
  /** Deleted, and still possible to put back; the last one deleted comes first */
  deleted: BookMeta[]
}

/** Safari can leave a database opening for ever: stop waiting for it after this long (ms) */
const PATIENCE = 3000

let uploads: Uploads = { status: 'loading', books: [], deleted: [] }
const listeners = new Set<() => void>()
function set(next: Partial<Uploads>) {
  uploads = { ...uploads, ...next }
  listeners.forEach((l) => l())
}

const allMeta = async () => ((await tx(['meta'], 'readonly', (t) => t.objectStore('meta').getAll())) ?? []) as BookMeta[]

async function refresh() {
  const late = setTimeout(() => uploads.status === 'loading' && set({ status: 'failed' }), PATIENCE)
  try {
    const all = await allMeta()
    const now = Date.now()
    const over = (b: BookMeta) => b.deleted != null && daysLeft(b.deleted, now) === 0
    set({
      status: 'ready',
      books: all.filter((b) => b.deleted == null).sort((a, b) => (b.added ?? 0) - (a.added ?? 0)),
      deleted: all.filter((b) => b.deleted != null && !over(b)).sort((a, b) => b.deleted! - a.deleted!),
    })
    // one that can't be erased now is tried again the next time
    for (const b of all) if (over(b)) void erase(b.id).catch(() => {})
  } catch {
    set({ status: 'failed' })
  } finally {
    clearTimeout(late)
  }
}

/** Reads the added books again after it failed. Resolves to whether it worked */
export async function retryUploads(): Promise<boolean> {
  dbPromise = null
  await refresh()
  return uploads.status === 'ready'
}

export const useUploads = (): Uploads =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      if (uploads.status === 'loading') void refresh()
      return () => listeners.delete(l)
    },
    () => uploads,
  )

export const metaOf = (book: Book): BookMeta => {
  const { chapters: _c, pdf: _p, toc: _t, ...meta } = book
  return meta
}

export async function saveUpload(book: Book): Promise<void> {
  // Ask the browser to keep these books when space runs low (it may say no; they are kept either way until then)
  void navigator.storage?.persist?.().catch(() => false)
  await tx(['meta', 'content'], 'readwrite', (t) => {
    t.objectStore('meta').put(metaOf(book))
    t.objectStore('content').put(book)
  })
  await refresh()
}

const contentOf = async (id: string) => (await tx(['content'], 'readonly', (t) => t.objectStore('content').get(id))) as Book | undefined

/** An added book with its text; undefined when it is not here, or was deleted */
export async function getUpload(id: string): Promise<Book | undefined> {
  const meta = (await tx(['meta'], 'readonly', (t) => t.objectStore('meta').get(id))) as BookMeta | undefined
  const book = meta && meta.deleted == null ? await contentOf(id) : undefined
  // what the list says of it is newer (setUploadLang)
  return book && { ...book, ...meta }
}

/** Whether two PDFs are the same file */
function samePdf(a: ArrayBuffer, b: ArrayBuffer | undefined): boolean {
  if (a.byteLength !== b?.byteLength) return false
  const [x, y] = [new Uint8Array(a), new Uint8Array(b)]
  return x.every((byte, i) => byte === y[i])
}

/** The added book with the same title, author and text (or the same PDF), so a file opened again is not a second copy; else undefined */
export async function sameUpload(book: Book): Promise<BookMeta | undefined> {
  const text = JSON.stringify(book.chapters)
  const alike = (await allMeta()).filter((m) => m.title === book.title && m.author === book.author)
  // one in the library before one that was deleted
  for (const m of [...alike.filter((m) => m.deleted == null), ...alike.filter((m) => m.deleted != null)]) {
    const kept = await contentOf(m.id)
    if (book.pdf ? samePdf(book.pdf, kept?.pdf) : !kept?.pdf && JSON.stringify(kept?.chapters) === text) return m
  }
  return undefined
}

async function changeMeta(id: string, change: (meta: BookMeta) => BookMeta) {
  await tx(['meta'], 'readwrite', (t) => {
    const store = t.objectStore('meta')
    const req = store.get(id)
    req.onsuccess = () => {
      if (req.result) store.put(change(req.result as BookMeta))
    }
  })
  await refresh()
}

const setDeleted = (id: string, deleted: number | undefined) =>
  changeMeta(id, ({ deleted: _d, ...meta }) => (deleted == null ? meta : { ...meta, deleted }))

/** Changes an added book's language, and with it the way its pages turn */
export const setUploadLang = (id: string, lang: string) => changeMeta(id, (meta) => ({ ...meta, lang }))

/** Takes an added book off the library. Its text, place and marks are kept until it is erased */
export const deleteUpload = (id: string) => setDeleted(id, Date.now())
export const restoreUpload = (id: string) => setDeleted(id, undefined)

async function erase(id: string) {
  await tx(['meta', 'content'], 'readwrite', (t) => {
    t.objectStore('meta').delete(id)
    t.objectStore('content').delete(id)
  })
  forgetBook(id)
}

/** Erases an added book for good, with everything kept about it */
export async function eraseUpload(id: string): Promise<void> {
  await erase(id)
  await refresh()
}
