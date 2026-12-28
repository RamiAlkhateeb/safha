import type { Page } from '@playwright/test'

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
