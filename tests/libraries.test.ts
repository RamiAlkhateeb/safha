import { describe, expect, it } from 'vitest'
import { READY_LIBRARIES } from '../src/books/libraries'
import { SEEDS } from '../src/books/seeds'
import { NAME_MAX, bookCount, choose, cleanName, parseLibraries } from '../src/domain/libraries'

describe('libraries', () => {
  it('that are ready-made hold only free books, once each, and hold every one between them', () => {
    const seeds = SEEDS.map((b) => b.id)
    for (const { books } of READY_LIBRARIES) {
      expect(books.length).toBeGreaterThan(0)
      expect(new Set(books).size).toBe(books.length)
      for (const id of books) expect(seeds).toContain(id)
    }
    expect(new Set(READY_LIBRARIES.map((l) => l.id)).size).toBe(READY_LIBRARIES.length)
    expect(new Set(READY_LIBRARIES.flatMap((l) => l.books))).toEqual(new Set(seeds))
  })

  it('keep their order when books are chosen, and books that were not shown', () => {
    expect(choose(['a', 'gone', 'b'], ['a', 'b', 'c', 'd'], ['d', 'b', 'c'])).toEqual(['gone', 'b', 'd', 'c'])
    expect(choose([], ['a', 'b'], ['b', 'a'])).toEqual(['b', 'a'])
  })

  it('have a tidy name', () => {
    expect(cleanName('  كتب \n الصيف ')).toBe('كتب الصيف')
    expect(cleanName(' \t ')).toBe('')
    expect(cleanName('ا'.repeat(100))).toHaveLength(NAME_MAX)
  })

  it('say how many books in Arabic', () => {
    expect([0, 1, 2, 3, 11].map(bookCount)).toEqual(['لا كتب فيها بعد', 'كتاب واحد', 'كتابان', '٣ كتب', '١١ كتابًا'])
  })

  it('are read from storage without what is not one', () => {
    const good = { id: 'l1', name: 'الصيف', books: ['a'] }
    expect(parseLibraries([good, null, 5, { id: 'x' }, { ...good, id: 'l2', books: ['a', 3] }])).toEqual([good, { ...good, id: 'l2' }])
    expect(parseLibraries({})).toEqual([])
  })
})
