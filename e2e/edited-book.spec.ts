// A free book that was edited since its reader marked it: what was saved then is found again in the text as it is now.
import { expect, test, type Page } from '@playwright/test'
import { chap, flow, settled } from './reader'

/** What a reader had in an earlier text, where everything was `shift` letters further and a chapter stood before */
async function before(page: Page) {
  await page.goto('./read/money-and-time?ch=0&off=0')
  await expect(chap(page)).toBeVisible()
  await settled(page)
  await page.evaluate(() => {
    const text = document.querySelector('.flow:not(.probe)')!.textContent!
    const chTitle = document.querySelector('.flow:not(.probe) .chap')!.textContent!
    const old = (words: string, shift: number, near = true) => {
      const s = text.indexOf(words)
      const e = s + words.length
      return { book: 'money-and-time', ch: 1, chTitle, s: s + shift, e: e + shift, text: words, c: 'g', at: 1, ...(near && { near: [text.slice(s - 40, s), text.slice(e, e + 40)] }) }
    }
    localStorage.setItem(
      'safha:highlights:v1',
      JSON.stringify([
        { ...old('فكرة واحدة تفتح أبوابًا', 90), id: 'moved' },
        { ...old('المبالغ بلا عملة عن قصد', -35, false), id: 'older', note: 'تذكّر' },
        { ...old('فكرة واحدة تفتح أبوابًا', 90), id: 'gone', text: 'كلام حذفه الناشر من هذه الطبعة', near: ['', ''] },
      ]),
    )
    const off = text.indexOf('فكرة واحدة تفتح أبوابًا')
    const snip = text.slice(off).split(/\s+/).slice(0, 18).join(' ')
    localStorage.setItem('safha:bookmarks:v1', JSON.stringify([{ id: 'b1', book: 'money-and-time', ch: 1, chTitle, off: off + 500, text: snip, at: 1 }]))
    localStorage.setItem('safha:positions:v1', JSON.stringify({ 'money-and-time': { ch: 1, off: off + 500, pct: 0.5, chTitle, left: 3, snip, at: 1 } }))
  })
}

test('highlights, the bookmark and the place are on their words again', async ({ page }) => {
  await before(page)
  await page.goto('./read/money-and-time')
  const mark = (id: string) => flow(page).locator(`mark[data-h="${id}"]`)
  await expect(mark('moved')).toHaveText('فكرة واحدة تفتح أبوابًا')
  await expect(mark('older')).toHaveText('المبالغ بلا عملة عن قصد')
  await expect(mark('gone')).toHaveCount(0)
  await expect(chap(page)).toHaveText('قبل أن تبدأ')
  // the page opened is the one that was being read, with its bookmark
  await expect(mark('moved')).toBeInViewport()
  await expect(page.locator('.ribbon')).toBeVisible()
  const saved = () => page.evaluate(() => localStorage.getItem('safha:highlights:v1'))
  const first = await saved()
  // nothing is left to move the next time
  await page.goto('./read/money-and-time')
  await expect(mark('older')).toHaveText('المبالغ بلا عملة عن قصد')
  expect(await saved()).toBe(first)
})

test('the list opens a highlight where it is now, and says when its words are gone', async ({ page }) => {
  await before(page)
  await page.goto('./?view=highlights')
  await expect(page.locator('.hl-card')).toHaveCount(3)
  await page.locator('.hl-card', { hasText: 'بلا عملة' }).getByRole('button', { name: 'افتح' }).click()
  await expect(flow(page).locator('mark[data-h="older"]')).toBeInViewport()
  await settled(page)
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'المحتويات والعلامات والتمييزات' }).click()
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.getByRole('dialog').getByRole('listitem').filter({ hasText: 'لم تعد في الكتاب' })).toHaveCount(1)
  await page.keyboard.press('Escape')
  await page.goBack()
  const gone = page.locator('.hl-card', { hasText: 'حذفه الناشر' })
  await expect(gone).toContainText('لم تعد هذه الكلمات فيه')
  await expect(page.locator('.hl-lost')).toHaveCount(1)
})
