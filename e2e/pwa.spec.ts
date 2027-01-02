// Safha as an installed app: the manifest, the service worker that keeps every file for use offline, the offer to
// install it, and the status bar's colour.
import { expect, test, type Page } from '@playwright/test'
import { chap } from './reader'

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'

/** The service worker has kept every file and answers for the page (it claims the page once it is ready) */
const workerReady = (page: Page) => page.waitForFunction(() => navigator.serviceWorker.controller !== null)

const statusBar = (page: Page) =>
  page.evaluate(() => {
    const meta = [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')]
    return meta.find((m) => !m.media || matchMedia(m.media).matches)?.content
  })

test('the app has a manifest for the home screen', async ({ page }) => {
  await page.goto('./')
  const href = await page.locator('link[rel="manifest"]').getAttribute('href')
  const url = new URL(href!, page.url())
  const manifest = await (await page.request.get(url.href)).json()
  expect(manifest).toMatchObject({
    name: 'صفحة',
    short_name: 'صفحة',
    lang: 'ar',
    dir: 'rtl',
    display: 'standalone',
    start_url: '/safha/',
    scope: '/safha/',
  })
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512', '512x512'])
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)
  for (const icon of [...manifest.icons.map((i: { src: string }) => i.src), 'apple-touch-icon.png']) {
    const res = await page.request.get(new URL(icon, url).href)
    expect(res.ok(), icon).toBe(true)
    expect(res.headers()['content-type']).toBe('image/png')
  }
})

test('after one visit the app opens without a connection: the library, a book, a link and the fonts', async ({ page, context }) => {
  await page.goto('./')
  await workerReady(page)
  const failed: string[] = []
  page.on('requestfailed', (r) => failed.push(r.url()))

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'من المكتبات' })).toBeVisible()

  // the reader and the free books are loaded only when a book opens, so they come from the worker too
  await page.getByRole('button', { name: 'تصفّح المكتبات' }).click()
  await page.getByRole('link', { name: 'المال والاستثمار' }).click()
  await page.getByRole('link', { name: /^المال والوقت،/ }).click()
  await expect(chap(page)).toHaveText('قبل أن تبدأ')
  // the reading face, not a fallback
  await expect
    .poll(() =>
      page.evaluate(async () => {
        await document.fonts.ready
        return [...document.fonts].some((f) => f.family.includes('Noto Naskh Arabic') && f.status === 'loaded')
      }),
    )
    .toBe(true)

  // a link straight into a book (an address the worker answers with the app's page)
  await page.goto('./read/accounting-basics')
  await expect(chap(page)).toBeVisible()

  expect(failed).toEqual([])
})

test('the status bar takes the paper of an open book, and the library colour again after it', async ({ page }) => {
  await page.goto('./')
  expect(await statusBar(page)).toBe('#ffffff')
  await page.evaluate(() => localStorage.setItem('safha:settings:v1', JSON.stringify({ paper: 'ivory' })))
  await page.goto('./read/money-and-time')
  await expect(chap(page)).toBeVisible()
  // it changes just after the screen does
  await expect.poll(() => statusBar(page)).toBe('#f6efdf')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'من المكتبات' })).toBeVisible()
  await expect.poll(() => statusBar(page)).toBe('#ffffff')
})

test('Chrome offers its install button once there is something to keep', async ({ page }) => {
  await page.goto('./')
  // Chrome's own prompt, as it comes when the app can be installed (a headless browser does not send it)
  const offer = () =>
    page.evaluate(() => {
      const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: () => Promise<void> }
      e.prompt = async () => {
        ;(window as { prompted?: boolean }).prompted = true
      }
      dispatchEvent(e)
      return e.defaultPrevented
    })
  // taken by the app (no bar from Chrome on a first visit), and not offered before a book is read
  expect(await offer()).toBe(true)
  const card = page.getByRole('complementary', { name: 'ثبّت صفحة على جهازك' })
  await expect(page.getByRole('heading', { name: 'من المكتبات' })).toBeVisible()
  await expect(card).toHaveCount(0)

  await page.goto('./read/money-and-time')
  await expect(chap(page)).toBeVisible()
  await page.goto('./')
  await offer()
  await expect(card).toBeVisible()
  await card.getByRole('button', { name: 'ثبّت' }).click()
  expect(await page.evaluate(() => (window as { prompted?: boolean }).prompted)).toBe(true)
  // Chrome allows its prompt only once
  await expect(card).toHaveCount(0)
})

test.describe('on an iPhone', () => {
  test.use({ userAgent: IPHONE })

  test('the library says how to add the app to the home screen, until the card is put away', async ({ page }) => {
    await page.goto('./')
    const card = page.getByRole('complementary', { name: 'أضف صفحة إلى شاشتك الرئيسية' })
    // early, before anything is kept: the home-screen app does not share the browser's storage
    await expect(card).toContainText('«إضافة إلى الشاشة الرئيسية»')
    await expect(card).not.toContainText('لا ينتقل')

    await page.goto('./read/money-and-time')
    await expect(chap(page)).toBeVisible()
    await page.goto('./')
    await expect(card).toContainText('ولا ينتقل إلى التطبيق')

    await card.getByRole('button', { name: 'إخفاء' }).click()
    await expect(card).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { name: 'من المكتبات' })).toBeVisible()
    await expect(card).toHaveCount(0)
  })
})
