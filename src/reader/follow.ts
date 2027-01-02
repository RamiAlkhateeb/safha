// Before a free book opens, its marks are put where their words are now: the book may have been edited since they were
// made (src/domain/places.ts). An added book never changes.
import { finder, followHighlight, followPage } from '../domain/places'
import type { Book } from '../domain/types'
import { bookmarksStore, highlightsStore, positionsStore } from '../state/reading'
import type { Store } from '../state/persisted'

/** `html`: a chapter as the reader shows it, whose letters the marks are counted in */
export function followEdits(book: Book, html: (ch: number) => string) {
  if (book.source !== 'seed') return
  const holder = document.createElement('template')
  const text = finder({
    titles: book.chapters.map((c) => c.title),
    text(ch) {
      holder.innerHTML = html(ch)
      return holder.content.textContent ?? ''
    },
  })
  const each = <T extends { book: string }>(store: Store<T[]>, follow: (mark: T) => T) => {
    const now = new Map<T, T>()
    for (const mark of store.read()) if (mark.book === book.id) now.set(mark, follow(mark))
    // saved only when something moved: the account hears of every save
    if ([...now].some(([a, b]) => a !== b)) store.set(store.get().map((mark) => now.get(mark) ?? mark))
  }
  each(highlightsStore, (h) => followHighlight(h, text))
  each(bookmarksStore, (m) => followPage(m, m.text, text))
  const place = positionsStore.read()[book.id]
  const moved = place && followPage(place, place.snip, text)
  if (moved !== place) positionsStore.update((all) => ({ ...all, [book.id]: moved }))
}
