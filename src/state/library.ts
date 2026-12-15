// Books people add, kept in this browser's IndexedDB: the list (meta) apart from the text (content), so the library
// opens without loading every book. Nothing is uploaded anywhere.
import { useSyncExternalStore } from 'react'
import type { Book, BookMeta } from '../domain/types'

const DB = 'safha'
let dbPromise: Promise<IDBDatabase> | null = null

function db(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('meta', { keyPath: 'id' })
      req.result.createObjectStore('content', { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  return dbPromise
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

let uploads: BookMeta[] = []
let loaded = false
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

async function refresh() {
  try {
    const all = ((await tx(['meta'], 'readonly', (t) => t.objectStore('meta').getAll())) ?? []) as BookMeta[]
    uploads = all.sort((a, b) => (b.added ?? 0) - (a.added ?? 0))
  } catch {
    uploads = []
  }
  loaded = true
  emit()
}

export function useUploads(): { books: BookMeta[]; loaded: boolean } {
  const snapshot = useSyncExternalStore(
    (l) => {
      listeners.add(l)
      if (!loaded) void refresh()
      return () => listeners.delete(l)
    },
    () => uploads,
  )
  return { books: snapshot, loaded }
}

export const metaOf = (book: Book): BookMeta => {
  const { chapters: _c, ...meta } = book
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

export async function getUpload(id: string): Promise<Book | undefined> {
  return (await tx(['content'], 'readonly', (t) => t.objectStore('content').get(id))) as Book | undefined
}

export async function removeUpload(id: string): Promise<void> {
  await tx(['meta', 'content'], 'readwrite', (t) => {
    t.objectStore('meta').delete(id)
    t.objectStore('content').delete(id)
  })
  await refresh()
}
