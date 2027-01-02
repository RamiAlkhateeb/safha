import { readFileSync } from 'node:fs'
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

describe('the samples', () => {
  const samples = SEEDS.filter((b) => b.sample)

  it.each(samples.map((b) => [b.id, b.sample!] as const))('%s: the free chapters only, and the way to the full book', async (id, { rest, shop }) => {
    const { chapters } = parseMarkdown((await loadSeedText(id))!)
    // this repository is public: a chapter that is sold must never be in it
    for (const title of rest) expect(chapters.map((c) => c.title)).not.toContain(title)
    expect(rest.length).toBeGreaterThan(0)
    expect(new URL(shop).protocol).toBe('https:')
  })

  it.each(samples.map((b) => [b.id]))('%s: every picture is found and has its words', async (id) => {
    const { chapters } = parseMarkdown((await loadSeedText(id))!)
    const div = document.createElement('div')
    div.innerHTML = chapters.map((c) => c.html).join('')
    for (const img of div.querySelectorAll('img')) {
      expect(img.getAttribute('src'), img.alt).toMatch(/^data:image\/webp;base64,/)
      expect(img.alt).toBeTruthy()
    }
  })
})

describe('adding a file', () => {
  it('explains a Kindle file it can not open', async () => {
    const kindle = new File(['BOOKMOBI'], 'book.mobi')
    await expect(importFile(kindle)).rejects.toThrow(ImportError)
    await expect(importFile(kindle)).rejects.toThrow('كندل')
  })

  it('turns a Markdown file into a book', async () => {
    const book = await importFile(new File(['# كتاب صغير\n\n## فصل\n\nنص قصير للتجربة.'], 'small.md', { type: 'text/markdown' }))
    expect(book.source).toBe('upload')
    expect(book.title).toBe('كتاب صغير')
    expect(book.chapters).toHaveLength(1)
  })
})

describe('the covers that are pictures', () => {
  it.each(SEEDS.filter((b) => b.cover).map((b) => [b.id, b.cover!] as const))('%s: the file is there', (_, cover) => {
    expect(readFileSync(`public/${cover}`).subarray(8, 12).toString()).toBe('WEBP')
  })
})

describe('the books to take away', () => {
  it.each(SEEDS.filter((b) => b.download).map((b) => [b.id, b.sample] as const))('%s: a PDF is there, and nothing of it is sold', (id, sample) => {
    expect(sample).toBeUndefined()
    expect(readFileSync(`public/books/${id}.pdf`).subarray(0, 5).toString()).toBe('%PDF-')
  })
})
