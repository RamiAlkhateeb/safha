// PDFs: added, read by their own pages, made larger, and found again. The files are printed by the browser itself.
import { expect, test } from '@playwright/test'
import { ARABIC, ENGLISH, add, drawn, print, sheetOf, status } from './pdfFile'

test('an Arabic PDF is read by its own pages, the Arabic way, and keeps the place', async ({ page, browser }) => {
  const file = await print(browser, ARABIC)
  await page.goto('./')
  await add(page, 'risala.pdf', file)
  await expect(page.locator('.chrome-title')).toHaveText(ARABIC.title)
  await expect(status(page)).toContainText('صفحة ١ من ٥')
  await drawn(page, 1)
  // the left edge goes forward, the right one back
  await page.mouse.click(20, 420)
  await expect(status(page)).toContainText('صفحة ٢ من ٥')
  await drawn(page, 2)
  await page.mouse.click(370, 420)
  await expect(status(page)).toContainText('صفحة ١ من ٥')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowLeft')
  await expect(status(page)).toContainText('صفحة ٣ من ٥')
  await expect(status(page)).toContainText('٥٠٪')

  await page.reload()
  await expect(status(page)).toContainText('صفحة ٣ من ٥')
  await drawn(page, 3)

  // its contents, a page by its number, and a bookmark
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'علامة على هذه الصفحة' }).click()
  await page.getByRole('button', { name: 'المحتويات والعلامات' }).click()
  await expect(page.getByRole('button', { name: /الفصل الثاني/ })).toHaveAttribute('aria-current', 'true')
  await page.getByLabel('اذهب إلى صفحة').fill('٩')
  await page.getByRole('button', { name: 'اذهب', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('من ١ إلى ٥')
  await page.getByLabel('اذهب إلى صفحة').fill('٥')
  await page.getByRole('button', { name: 'اذهب', exact: true }).click()
  await expect(status(page)).toContainText('١٠٠٪')
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'المحتويات والعلامات' }).click()
  await page.getByRole('tab', { name: 'العلامات' }).click()
  await page.getByRole('button', { name: /صفحة ٣/ }).click()
  await expect(status(page)).toContainText('صفحة ٣ من ٥')

  // the library shows its first page as the cover, and where it was left
  await page.keyboard.press('Escape')
  await expect(page.locator('.hero')).toContainText('صفحة ٣ من ٥')
  await expect(page.locator('.hero .cover img')).toBeVisible()
  // the same file is not a second book
  await add(page, 'risala-copy.pdf', file)
  await expect(page.getByText('هذا الكتاب في مكتبتك من قبل')).toBeVisible()
  await expect(status(page)).toContainText('صفحة ٣ من ٥')
})

test('an English PDF turns its own way, and the way can be changed for good', async ({ page, browser }) => {
  await page.goto('./')
  await add(page, 'reading.pdf', await print(browser, ENGLISH))
  await expect(status(page)).toContainText('صفحة ١ من ٤')
  await page.mouse.click(370, 420)
  await expect(status(page)).toContainText('صفحة ٢ من ٤')
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'عرض الصفحات' }).click()
  await page.getByRole('button', { name: 'من اليمين إلى اليسار' }).click()
  await page.getByRole('button', { name: 'إغلاق' }).click()
  await page.reload()
  await expect(status(page)).toContainText('صفحة ٢ من ٤')
  await page.mouse.click(20, 420)
  await expect(status(page)).toContainText('صفحة ٣ من ٤')
})

test('a page is made larger with two fingers or the buttons, and still turns', async ({ page, browser }) => {
  await page.goto('./')
  await add(page, 'risala.pdf', await print(browser, ARABIC))
  await drawn(page, 1)
  const width = async () => (await sheetOf(page, 1).boundingBox())!.width
  const fit = await width()
  expect(fit).toBeLessThanOrEqual(390)

  const touch = await page.context().newCDPSession(page)
  const fingers = (type: 'touchStart' | 'touchMove' | 'touchEnd', apart?: number) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: apart ? [{ x: 195 - apart, y: 400, id: 0 }, { x: 195 + apart, y: 400, id: 1 }] : [] })
  await fingers('touchStart', 40)
  for (const apart of [50, 60, 70, 80]) await fingers('touchMove', apart)
  await fingers('touchEnd')
  await expect.poll(width).toBeGreaterThan(fit * 1.9)
  // the middle of the page stayed under the fingers
  const box = (await sheetOf(page, 1).boundingBox())!
  expect(Math.abs(box.x + box.width / 2 - 195)).toBeLessThan(6)
  await drawn(page, 1)
  await expect(status(page)).toContainText('صفحة ١ من ٥')

  await page.mouse.click(20, 420)
  await expect(status(page)).toContainText('صفحة ٢ من ٥')
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'تصغير الصفحة' }).click()
  await page.getByRole('button', { name: 'تصغير الصفحة' }).click()
  await expect(page.getByRole('button', { name: 'تصغير الصفحة' })).toBeDisabled()
  await expect.poll(async () => (await sheetOf(page, 2).boundingBox())!.width).toBeLessThanOrEqual(fit + 1)
})

test('a laptop shows two pages of a book, the first on the right, but one slide', async ({ page, browser }) => {
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('./')
  await add(page, 'risala.pdf', await print(browser, ARABIC))
  await expect(page.locator('.pdf-page')).toHaveCount(1)
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('.pdf-page')).toHaveCount(2)
  await drawn(page, 2)
  await drawn(page, 3)
  expect((await sheetOf(page, 2).boundingBox())!.x).toBeGreaterThan((await sheetOf(page, 3).boundingBox())!.x)
  await page.keyboard.press('Escape')
  await add(page, 'slides.pdf', await print(browser, { ...ENGLISH, title: 'Slides', landscape: true }))
  await expect(page.locator('.chrome-title')).toHaveText('Slides')
  await page.keyboard.press('ArrowRight')
  await drawn(page, 2)
  await expect(page.locator('.pdf-page')).toHaveCount(1)
})

test('a file that is no PDF, or half of one, is explained', async ({ page }) => {
  await page.goto('./')
  await add(page, 'book.pdf', Buffer.from('hello'))
  await expect(page.getByRole('alert')).toContainText('ليس ملف PDF صالحًا')
  await page.locator('input[type="file"]').setInputFiles({ name: 'book.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') })
  await expect(page.getByRole('alert')).toContainText('تالف')
})

test('a PDF can be added and read without a connection', async ({ page, browser, context }) => {
  const file = await print(browser, ARABIC)
  await page.goto('./')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await add(page, 'risala.pdf', file)
  await drawn(page, 1)
  expect(await page.evaluate(async () => (await fetch('/safha/pdf/openjpeg.wasm')).ok)).toBe(true)
})
