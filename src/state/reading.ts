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
  /** Which line the status corner shows: 0 page in the chapter, 1 time left in the chapter, 2 page in the book */
  status: number
  /** The first-visit tip in the reader was shown */
  tip: boolean
  /** The library's offer to install the app was put away */
  installHint: boolean
  /** Free books deleted from the library, by id (see hideSeed) */
  hidden: string[]
}
const DEFAULT_PREFS: Prefs = { last: null, status: 1, tip: false, installHint: false, hidden: [] }
export const prefsStore = createPersistedStore<Prefs>('safha:prefs:v1', DEFAULT_PREFS, (raw) => ({
  ...DEFAULT_PREFS,
  ...record<never>(raw),
  hidden: list<string>(record<unknown>(raw).hidden),
}))

export const newId = (prefix: string) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

/**
 * Takes a free book off the library. Its text is part of the app, so it is hidden and not erased: the place, highlights
 * and bookmarks in it are kept, and come back with it. Returns a function that puts it back (Undo)
 */
export function hideSeed(id: string): () => void {
  const without = (hidden: string[]) => hidden.filter((x) => x !== id)
  prefsStore.update((p) => ({ ...p, hidden: [...without(p.hidden), id] }))
  return () => prefsStore.update((p) => ({ ...p, hidden: without(p.hidden) }))
}

/** Puts every deleted free book back in the library */
export const showSeeds = () => prefsStore.update((p) => ({ ...p, hidden: [] }))

/** Forgets everything kept about a book (when an added book is removed). Returns a function that puts it back (Undo) */
export function forgetBook(id: string): () => void {
  let place: Position | undefined
  let marks: Highlight[] = []
  let pages: Bookmark[] = []
  let wasLast = false
  positionsStore.update((p) => {
    const { [id]: gone, ...rest } = p
    place = gone
    return rest
  })
  highlightsStore.update((h) => {
    marks = h.filter((x) => x.book === id)
    return h.filter((x) => x.book !== id)
  })
  bookmarksStore.update((b) => {
    pages = b.filter((x) => x.book === id)
    return b.filter((x) => x.book !== id)
  })
  prefsStore.update((p) => {
    wasLast = p.last === id
    return wasLast ? { ...p, last: null } : p
  })
  return () => {
    if (place) positionsStore.update((p) => ({ ...p, [id]: place! }))
    if (marks.length) highlightsStore.update((h) => [...h.filter((x) => x.book !== id), ...marks])
    if (pages.length) bookmarksStore.update((b) => [...b.filter((x) => x.book !== id), ...pages])
    if (wasLast) prefsStore.update((p) => (p.last === null ? { ...p, last: id } : p))
  }
}
