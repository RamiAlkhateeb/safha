// What the reader keeps between visits: settings, where each book stopped, highlights and bookmarks.
import { DEFAULT_SETTINGS, parseSettings } from '../domain/reading'
import type { Bookmark, Highlight, Position, Settings } from '../domain/types'
import { createPersistedStore } from './persisted'

const list = <T,>(raw: unknown): T[] => (Array.isArray(raw) ? (raw as T[]) : [])
const record = <T,>(raw: unknown): Record<string, T> => (raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, T>) : {})

export const settingsStore = createPersistedStore<Settings>('safha:settings:v1', DEFAULT_SETTINGS, parseSettings)
export const positionsStore = createPersistedStore<Record<string, Position>>('safha:positions:v1', {}, record)
export const highlightsStore = createPersistedStore<Highlight[]>('safha:highlights:v1', [], list)
export const bookmarksStore = createPersistedStore<Bookmark[]>('safha:bookmarks:v1', [], list)

export interface Prefs {
  /** The book on the library's "continue" card */
  last: string | null
  /** Which line the status corner shows: 0 page, 1 time left in chapter, 2 time left in book */
  status: number
  /** The first-visit tip in the reader was shown */
  tip: boolean
}
export const prefsStore = createPersistedStore<Prefs>('safha:prefs:v1', { last: null, status: 1, tip: false }, (raw) => ({
  last: null,
  status: 1,
  tip: false,
  ...record<never>(raw),
}))

export const newId = (prefix: string) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

/** Forgets everything kept about a book (when an added book is removed) */
export function forgetBook(id: string) {
  positionsStore.update((p) => {
    const { [id]: _gone, ...rest } = p
    return rest
  })
  highlightsStore.update((h) => h.filter((x) => x.book !== id))
  bookmarksStore.update((b) => b.filter((x) => x.book !== id))
  prefsStore.update((p) => (p.last === id ? { ...p, last: null } : p))
}
