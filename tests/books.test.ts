import { describe, expect, it } from 'vitest'
import { SEEDS, loadSeedText } from '../src/books/catalog'
import { isRTL } from '../src/domain/text'
import { ImportError, importFile } from '../src/import/index'
import { parseMarkdown } from '../src/import/markdown'

describe('the free books', () => {
  it('have unique ids and Arabic text', () => {
    expect(new Set(SEEDS.map((b) => b.id)).size).toBe(SEEDS.length)
    for (const b of SEEDS) expect(isRTL(b.lang), b.id).toBe(true)
  })

  it.each(SEEDS.map((b) => [b.id]))('%s parses into titled chapters with text', async (id) => {
    const text = await loadSeedText(id)
    expect(text, `src/books/${id}.md`).toBeTruthy()
    const p = parseMarkdown(text!)
    expect(p.chapters.length).toBeGreaterThanOrEqual(2)
    for (const c of p.chapters) {
      expect(c.title).not.toBe('البداية')
      expect(c.words).toBeGreaterThan(10)
    }
  })

  it('verse has both halves in every bayt', async () => {
    for (const b of SEEDS) {
      const p = parseMarkdown((await loadSeedText(b.id))!)
      const div = document.createElement('div')
      div.innerHTML = p.chapters.map((c) => c.html).join('')
      for (const bayt of div.querySelectorAll('.bayt')) expect(bayt.querySelectorAll('.sadr, .ajuz').length, `${b.id}: ${bayt.textContent}`).toBe(2)
    }
  })
})

describe('adding a file', () => {
  it('explains that PDF is not supported yet', async () => {
    const pdf = new File(['%PDF-1.7'], 'book.pdf', { type: 'application/pdf' })
    await expect(importFile(pdf)).rejects.toThrow(ImportError)
    await expect(importFile(pdf)).rejects.toThrow('PDF')
  })

  it('turns a Markdown file into a book', async () => {
    const book = await importFile(new File(['# كتاب صغير\n\n## فصل\n\nنص قصير للتجربة.'], 'small.md', { type: 'text/markdown' }))
    expect(book.source).toBe('upload')
    expect(book.title).toBe('كتاب صغير')
    expect(book.chapters).toHaveLength(1)
  })
})
