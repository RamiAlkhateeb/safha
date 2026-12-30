// Libraries: named groups of books, like the collections of an e-reader. A book can be in several, and stays where it is
// when a library is deleted. The ready-made ones are in src/books/libraries.ts, the reader's own in state/reading.ts.
import { counted } from './format'

export interface Library {
  id: string
  name: string
  /** Ids of its books, in order. One that was deleted keeps its place here until it is erased */
  books: string[]
  /** What a ready-made library holds, in a line */
  note?: string
}

export const NAME_MAX = 60

/** What was typed as a name, tidied; empty when there is no name in it */
export const cleanName = (typed: string): string => typed.replace(/\s+/g, ' ').trim().slice(0, NAME_MAX).trim()

export const bookCount = (n: number): string => (n === 0 ? 'لا كتب فيها بعد' : counted(n, ['كتاب واحد', 'كتابان', 'كتب', 'كتابًا']))

/**
 * A library's books after a choice from a list: those chosen, the ones already there first and in their order. A book the
 * list did not show (deleted for now, or out of reach) was not turned down, so it stays.
 */
export function choose(before: readonly string[], shown: readonly string[], chosen: readonly string[]): string[] {
  const kept = before.filter((id) => chosen.includes(id) || !shown.includes(id))
  return [...kept, ...chosen.filter((id) => !before.includes(id))]
}

/** The reader's own libraries as they were stored, without anything that is not one */
export function parseLibraries(raw: unknown): Library[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((x: Partial<Library> | null) =>
    x && typeof x.id === 'string' && typeof x.name === 'string' && Array.isArray(x.books)
      ? [{ id: x.id, name: x.name, books: x.books.filter((b) => typeof b === 'string') }]
      : [],
  )
}
