import { expect, type Page } from '@playwright/test'
import { SEEDS } from '../src/books/seeds'

/** The page being read. While the book's pages are counted, hidden copies of it (.probe, Paginator.count) come and go */
export const flow = (page: Page) => page.locator('.flow:not(.probe)')

/** The heading of the chapter being read */
export const chap = (page: Page) => flow(page).locator('.chap')

/**
 * Waits until the open chapter has all its pages: they are laid out again just after its fonts and pictures load
 * (relayoutSoon in ReaderPage), and there can be one more than at first. Call it before counting pages.
 */
export const settled = (page: Page) =>
  flow(page).evaluate(async (el) => {
    const loading = () => document.fonts.status !== 'loaded' || [...el.querySelectorAll('img')].some((img) => !img.complete)
    // half a second with nothing loading, well over the 120ms the reader waits
    for (let quiet = 0; quiet < 5; ) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      quiet = loading() ? 0 : quiet + 1
    }
  })

/** Free books that the reader had put on the home page before the test: these, or every one. Call it before the first page */
export const onHome = (page: Page, ...ids: string[]) =>
  page.addInitScript((home) => {
    if (!localStorage.getItem('safha:prefs:v1')) localStorage.setItem('safha:prefs:v1', JSON.stringify({ home }))
  }, ids.length ? ids : SEEDS.map((b) => b.id))

/** The first question of the free book "money-and-time" */
export const QUOTE = 'لماذا تساوي الألف اليوم أكثر من الألف بعد عام؟'

/** Selects that question, in the book open at its start */
export async function selectQuote(page: Page) {
  await expect(flow(page).locator('p').first()).toContainText(QUOTE)
  await settled(page)
  await page.evaluate((length) => {
    const text = document.querySelector('.flow:not(.probe) p')!.firstChild!
    const r = document.createRange()
    r.setStart(text, 0)
    r.setEnd(text, length)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(r)
  }, QUOTE.length)
}
