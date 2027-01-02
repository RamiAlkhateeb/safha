// A sample: the first chapters of a book that is sold, from the library to the shop.
import { expect, test, type Page } from '@playwright/test'
import { flow, onHome, settled } from './reader'

const SHOP = 'https://payhip.com/ramialkhateeb'
const buy = (page: Page) => page.getByRole('link', { name: 'اشترِ الكتاب الكامل' })

/** Opens the sample on its last page of text, one turn before its end */
async function lastPage(page: Page) {
  await page.goto('./read/money-and-time?ch=1&off=0')
  await expect(flow(page).locator('.chap')).toContainText('الفصل الأول')
  await settled(page)
  const slider = page.locator('.chrome-bot input')
  const pages = Number(await slider.getAttribute('max'))
  for (let i = 1; i < pages - 1; i++) await page.keyboard.press('ArrowLeft')
  await expect(slider).toHaveValue(String(pages - 1))
}

test('a sample on the home page leads into the book', async ({ page }) => {
  await onHome(page, 'money-and-time')
  await page.goto('./')
  const band = page.locator('.hero')
  await expect(band).toContainText('الفصل الأول مجانًا')
  await expect(band.getByRole('heading')).toHaveText('المال والوقت')
  await expect(buy(page)).toHaveAttribute('href', SHOP)
  await band.getByRole('link', { name: 'ابدأ القراءة' }).click()
  await expect(page).toHaveURL(/\/read\/money-and-time$/)
  await expect(flow(page).locator('.chap')).toHaveText('قبل أن تبدأ')
})

test('the last page says what is left and opens the shop without turning the page', async ({ page, context }) => {
  await onHome(page, 'money-and-time')
  await context.route('https://payhip.com/**', (route) => route.fulfill({ contentType: 'text/html', body: 'shop' }))
  await lastPage(page)
  await page.keyboard.press('ArrowLeft')
  const end = flow(page).locator('.endnote')
  await expect(end).toContainText('انتهى الجزء المجاني')
  await expect(end.getByRole('listitem')).toHaveCount(6)
  await expect(page.locator('.status')).toContainText('١٠٠٪')

  const shop = context.waitForEvent('page')
  // this end of the button lies where a tap turns back a page
  await end.getByRole('link').click({ position: { x: 300, y: 20 } })
  await expect(await shop).toHaveURL(SHOP)
  await expect(end).toBeInViewport()

  // back in the library the full book is the next step
  await page.goto('./')
  await expect(page.locator('.hero')).toContainText('انتهيت من الجزء المجاني')
  await expect(page.locator('.hero .go')).toHaveText('اشترِ الكتاب الكامل')
})

test('Tab to the shop link turns to its page', async ({ page }) => {
  await lastPage(page)
  await expect(buy(page)).not.toBeInViewport()
  await flow(page).getByRole('link').focus()
  await expect(buy(page)).toBeInViewport()
})

test('the end fits a small phone at the largest text', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.addInitScript(() =>
    localStorage.setItem('safha:settings:v1', JSON.stringify({ size: 6, face: 0, lh: 1, margin: 1, paper: null, justify: true, mode: 'pages' })),
  )
  await page.goto('./read/money-and-time?ch=1&off=999999')
  await expect(flow(page).getByRole('link')).toBeInViewport({ ratio: 1 })
  await expect(flow(page).getByText('انتهى الجزء المجاني')).toBeInViewport({ ratio: 1 })
})

test('the contents list the chapters of the full book', async ({ page }) => {
  await page.goto('./read/money-and-time')
  await expect(flow(page).locator('.chap')).toBeVisible()
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'المحتويات والعلامات والتمييزات' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet.locator('.toc-rest')).toHaveCount(6)
  await expect(sheet.getByRole('link')).toHaveAttribute('href', SHOP)
  await sheet.getByRole('tab', { name: 'العلامات' }).click()
  await expect(sheet.getByRole('link')).toHaveCount(0)
})

test('a book has a page of its own for a shared link', async ({ request }) => {
  const res = await request.get('./read/money-and-time')
  expect(res.status()).toBe(200)
  const html = await res.text()
  expect(html).toContain('<title>المال والوقت: الفصل الأول مجانًا · صفحة</title>')
  expect(html).toContain('property="og:image" content="https://owner.github.io/safha/share/money-and-time.png"')
  expect((await request.get('./share/money-and-time.png')).headers()['content-type']).toBe('image/png')
})
