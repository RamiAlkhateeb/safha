// The cover is the first page of a book that has a picture for it, before the first chapter.
import { expect, test } from '@playwright/test'
import { chap, flow, settled } from './reader'

test('a book opens on its cover, and the text begins on the next page', async ({ page }) => {
  await page.goto('./read/start-investing')
  const cover = flow(page).getByRole('img', { name: 'غلاف ابدأ الاستثمار' })
  await expect(cover).toBeInViewport({ ratio: 1 })
  expect(await cover.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0)
  await settled(page)
  await expect(chap(page)).not.toBeInViewport()

  await page.keyboard.press('ArrowLeft')
  await expect(chap(page)).toBeInViewport()
  await expect(cover).not.toBeInViewport()
  // another size of screen lays the pages out again: the first page of text stays, and so does the cover
  await page.setViewportSize({ width: 360, height: 700 })
  await settled(page)
  await expect(chap(page)).toBeInViewport()
  await page.keyboard.press('ArrowRight')
  await expect(cover).toBeInViewport({ ratio: 1 })
  await page.setViewportSize({ width: 390, height: 844 })
  await settled(page)
  await expect(cover).toBeInViewport({ ratio: 1 })
})

for (const size of [0, 3, 5]) {
  test(`a book left further on opens there, not on its cover (text size ${size})`, async ({ page }) => {
    await page.addInitScript(
      (size) => localStorage.setItem('safha:settings:v1', JSON.stringify({ size, face: 0, lh: 1, margin: 1, paper: null, justify: true, mode: 'pages' })),
      size,
    )
    const place = () => page.evaluate(() => JSON.parse(localStorage.getItem('safha:positions:v1')!)['start-investing'])
    await page.goto('./read/start-investing')
    await settled(page)
    // the cover, then two pages on from the first page of text: in the same chapter or the next, as the text's size has it
    for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
    const { ch, off } = await place()
    expect(ch + off).toBeGreaterThan(0)
    await page.goto('./')
    await page.goto('./read/start-investing')
    await settled(page)
    expect(await place()).toMatchObject({ ch, off })
    await expect(flow(page).getByRole('img', { name: 'غلاف ابدأ الاستثمار' })).not.toBeInViewport()
  })
}
