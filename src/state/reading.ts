// What the reader keeps between visits: settings, where each book stopped, highlights and bookmarks.
import { parseLibraries, type Library } from '../domain/libraries'
import { DEFAULT_SETTINGS, parseSettings } from '../domain/reading'
import { RATES } from '../domain/speech'
import type { Bookmark, Highlight, Position, Settings } from '../domain/types'
import { createPersistedStore } from './persisted'

const list = <T,>(raw: unknown): T[] => (Array.isArray(raw) ? (raw as T[]) : [])
const record = <T,>(raw: unknown): Record<string, T> => (raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, T>) : {})

export const settingsStore = createPersistedStore<Settings>('safha:settings:v1', DEFAULT_SETTINGS, parseSettings)
export const positionsStore = createPersistedStore<Record<string, Position>>('safha:positions:v1', {}, record)
export const highlightsStore = createPersistedStore<Highlight[]>('safha:highlights:v1', [], list)
export const bookmarksStore = createPersistedStore<Bookmark[]>('safha:bookmarks:v1', [], list)
/** The libraries the reader made, the newest first */
export const librariesStore = createPersistedStore<Library[]>('safha:libraries:v1', [], parseLibraries)

export interface Prefs {
  /** The book on the library's "continue" card */
  last: string | null
  /** Which line the status corner shows: 0 page in the chapter, 1 time left in the chapter, 2 page in the book */
  status: number
  /** The first-visit tip in the reader was shown */
  tip: boolean
  /** The library's offer to install the app was put away */
  installHint: boolean
  /** Free books the reader put on the home page, by id. None is there before that; they are all in the libraries */
  home: string[]
  /** How fast books are read aloud (RATES) */
  rate: number
}
const DEFAULT_PREFS: Prefs = { last: null, status: 1, tip: false, installHint: false, home: [], rate: 1 }
export const prefsStore = createPersistedStore<Prefs>('safha:prefs:v1', DEFAULT_PREFS, (raw) => ({
  ...DEFAULT_PREFS,
  ...record<never>(raw),
  home: list<unknown>(record<unknown>(raw).home).filter((id) => typeof id === 'string'),
  rate: RATES.find((r) => r === record<unknown>(raw).rate) ?? 1,
}))

export const newId = (prefix: string) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

/** Puts free books on the home page */
export const addToHome = (ids: readonly string[]) => prefsStore.update((p) => ({ ...p, home: [...new Set([...p.home, ...ids])] }))

/**
 * Takes a free book off the home page. It stays in its libraries, with the place, highlights and bookmarks in it.
 * Returns a function that puts it back (Undo)
 */
export function removeFromHome(id: string): () => void {
  prefsStore.update((p) => ({ ...p, home: p.home.filter((x) => x !== id) }))
  return () => addToHome([id])
}

/** Forgets everything kept about a book (when an added book is erased) */
export function forgetBook(id: string) {
  positionsStore.update(({ [id]: _gone, ...rest }) => rest)
  highlightsStore.update((h) => h.filter((x) => x.book !== id))
  bookmarksStore.update((b) => b.filter((x) => x.book !== id))
  librariesStore.update((all) => all.map((l) => (l.books.includes(id) ? { ...l, books: l.books.filter((x) => x !== id) } : l)))
  prefsStore.update((p) => (p.last === id ? { ...p, last: null } : p))
}
