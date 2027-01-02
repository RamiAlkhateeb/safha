// A whole free book can be taken away as a PDF: from its band in the library, its contents, and the page after its end.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import { flow } from './reader'

async function openContents(page: Page) {
  await expect(flow(page)).toBeVisible()
  // a tap in the middle of the page shows the bars
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'المحتويات والعلامات والتمييزات' }).click()
}

test('a free book is downloaded as a PDF under its own title', async ({ page }) => {
  await page.goto('./read/start-investing')
  await openContents(page)
  const link = page.getByRole('dialog').getByRole('link', { name: 'حمّل الكتاب PDF' })
  await expect(link).toBeVisible()
  const [file] = await Promise.all([page.waitForEvent('download'), link.click()])
  expect(file.suggestedFilename()).toBe('ابدأ الاستثمار.pdf')
  expect(readFileSync(await file.path()).subarray(0, 5).toString()).toBe('%PDF-')
})

test('a sample offers the full book, not a file', async ({ page }) => {
  await page.goto('./read/money-and-time')
  await openContents(page)
  await expect(page.getByRole('dialog').getByRole('link', { name: 'اشترِ الكتاب الكامل' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'حمّل الكتاب PDF' })).toHaveCount(0)
})
