import type { Page } from '@playwright/test'

/** The page being read. While the book's pages are counted, hidden copies of it (.probe, Paginator.count) come and go */
export const flow = (page: Page) => page.locator('.flow:not(.probe)')

/** The heading of the chapter being read */
export const chap = (page: Page) => flow(page).locator('.chap')
