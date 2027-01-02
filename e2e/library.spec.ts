// The library when things go less smoothly: books deleted, added twice, storage or files out of reach, and the ways
// in and out of a book.
import { expect, test, type Page } from '@playwright/test'
import { chap, onHome } from './reader'

const DAY = 24 * 60 * 60 * 1000

const card = (page: Page, title: string) => page.getByRole('link', { name: new RegExp(`^${title}،`) })
const deletedLink = (page: Page) => page.getByRole('button', { name: 'المحذوفة مؤخرًا' })

/** Adds a small Markdown book, which opens it */
async function add(page: Page, title: string, text = 'نص قصير.') {
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  const buffer = Buffer.from(`# ${title}\n\n## الأول\n\n${text}\n\n## الثاني\n\nنص آخر.`)
  await page.locator('input[type="file"]').setInputFiles({ name: 'book.md', mimeType: 'text/markdown', buffer })
  await expect(chap(page)).toHaveText('الأول')
}

/** Deletes an added book, the last of those with this title, and answers the question */
async function remove(page: Page, title: string) {
  await page.getByRole('button', { name: `حذف «${title}»` }).last().click()
  await page.getByRole('dialog').getByRole('button', { name: 'احذف الكتاب' }).click()
}

/** Highlights the first paragraph of the open chapter */
async function highlight(page: Page) {
  await page.evaluate(() => {
    const r = document.createRange()
    r.selectNodeContents(document.querySelector('.flow p')!)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(r)
  })
  await page.getByRole('button', { name: 'تمييز بالأصفر' }).click()
  await expect(page.locator('.flow mark.y')).toHaveCount(1)
}

test('added books deleted one after the other can all be put back, with their highlights', async ({ page }) => {
  await page.goto('./')
  await add(page, 'كتاب أول')
  await highlight(page)
  await page.goto('./')
  await add(page, 'كتاب ثان')
  await page.goto('./')

  // Undo is for the last one deleted; the first is still in the list of deleted books, after a reload too
  await remove(page, 'كتاب أول')
  await expect(card(page, 'كتاب أول')).toHaveCount(0)
  await remove(page, 'كتاب ثان')
  await expect(card(page, 'كتاب ثان')).toHaveCount(0)
  await page.getByRole('button', { name: 'تراجع' }).click()
  await expect(card(page, 'كتاب ثان')).toBeVisible()
  await page.reload()
  await expect(card(page, 'كتاب ثان')).toBeVisible()
  await expect(card(page, 'كتاب أول')).toHaveCount(0)
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.empty')).toBeVisible()
  await page.getByRole('tab', { name: 'الكتب' }).click()

  await deletedLink(page).click()
  const sheet = page.getByRole('dialog', { name: 'المحذوفة مؤخرًا' })
  await expect(sheet).toContainText('يُمحى بعد ٣٠ يومًا')
  await sheet.getByRole('button', { name: 'أعد «كتاب أول»' }).click()
  // nothing else is deleted: the list closes and its button goes
  await expect(sheet).toHaveCount(0)
  await expect(deletedLink(page)).toHaveCount(0)
  await expect(card(page, 'كتاب أول')).toBeVisible()
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.hl-card')).toHaveCount(1)
})

test('a deleted book is erased when asked twice, or after 30 days', async ({ page }) => {
  const kept = () =>
    page.evaluate(
      () =>
        new Promise<number>((resolve, reject) => {
          const open = indexedDB.open('safha')
          open.onerror = () => reject(open.error)
          open.onsuccess = () => {
            const count = open.result.transaction('content').objectStore('content').count()
            count.onsuccess = () => (open.result.close(), resolve(count.result))
          }
        }),
    )
  const marks = () => page.evaluate(() => JSON.parse(localStorage.getItem('safha:highlights:v1') ?? '[]').length as number)

  await page.goto('./')
  await add(page, 'كتاب أول')
  await highlight(page)
  const address = page.url()
  await page.goto('./')
  await add(page, 'كتاب ثان')
  await highlight(page)
  await page.goto('./')
  await remove(page, 'كتاب أول')
  await expect(card(page, 'كتاب أول')).toHaveCount(0)
  await remove(page, 'كتاب ثان')
  await expect(card(page, 'كتاب ثان')).toHaveCount(0)

  // a deleted book does not open from its address
  await page.goto(address)
  await expect(page.getByRole('heading', { name: 'لم نجد هذا الكتاب' })).toBeVisible()
  await page.goto('./')

  await deletedLink(page).click()
  const sheet = page.getByRole('dialog', { name: 'المحذوفة مؤخرًا' })
  // the question comes up in the same place: a double tap is not an answer to it
  await sheet.getByRole('button', { name: 'احذف «كتاب أول» نهائيًّا' }).dblclick()
  await page.waitForTimeout(600)
  expect(await kept()).toBe(2)
  await sheet.getByRole('button', { name: 'أكّد الحذف النهائي: «كتاب أول»' }).click()
  await expect(sheet.getByRole('listitem')).toHaveCount(1)
  expect(await kept()).toBe(1)
  expect(await marks()).toBe(1)

  await page.clock.setFixedTime(Date.now() + 29 * DAY)
  await page.goto('./')
  await expect(deletedLink(page)).toBeVisible()
  await page.clock.setFixedTime(Date.now() + 31 * DAY)
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'من المكتبات' })).toBeVisible()
  await expect(deletedLink(page)).toHaveCount(0)
  await expect.poll(kept).toBe(0)
  await expect.poll(marks).toBe(0)
})

test('a file added again opens the book already here, or brings it back if it was deleted', async ({ page }) => {
  await page.goto('./')
  await add(page, 'كتاب أول')
  await highlight(page)
  const address = page.url()

  await page.goto('./')
  await add(page, 'كتاب أول')
  expect(page.url()).toBe(address)
  await expect(page.getByRole('status')).toContainText('في مكتبتك من قبل')
  await expect(page.locator('.flow mark.y')).toHaveCount(1)

  // the same title with other text is another book
  await page.goto('./')
  await add(page, 'كتاب أول', 'نص مختلف.')
  expect(page.url()).not.toBe(address)
  await page.goto('./')
  await expect(card(page, 'كتاب أول')).toHaveCount(2)

  await remove(page, 'كتاب أول')
  await expect(card(page, 'كتاب أول')).toHaveCount(1)
  await add(page, 'كتاب أول')
  expect(page.url()).toBe(address)
  await expect(page.locator('.flow mark.y')).toHaveCount(1)
  await page.goto('./')
  await expect(card(page, 'كتاب أول')).toHaveCount(2)
})

test('leaving a book goes back to the library, and Back does not open the book again', async ({ page }) => {
  await onHome(page, 'money-and-time')
  await page.goto('./')
  const library = page.getByRole('heading', { name: 'من المكتبات' })
  const entries = () => page.evaluate(() => history.length)
  await expect(library).toBeVisible()
  const before = await entries()
  await page.getByRole('link', { name: 'ابدأ القراءة' }).click()
  await expect(chap(page)).toBeVisible()
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'رجوع إلى المكتبة' }).click()
  await expect(library).toBeVisible()
  // the library is where it was before the book, with the book only ahead of it (Forward)
  await page.goForward()
  await expect(chap(page)).toBeVisible()
  expect(await entries()).toBe(before + 1)
  await page.keyboard.press('Escape')
  await expect(library).toBeVisible()

  // opened from a link, with no library behind it: the library takes the book's place
  await page.goto('./read/money-and-time')
  await expect(chap(page)).toBeVisible()
  const direct = await entries()
  await page.keyboard.press('Escape')
  await expect(library).toBeVisible()
  expect(await entries()).toBe(direct)
})

test.describe('without the service worker', () => {
  test.use({ serviceWorkers: 'block' })

  test('a book whose files do not load says so in Arabic, and can be tried again', async ({ page }) => {
    await onHome(page, 'money-and-time')
    for (const files of [/assets\/ReaderPage-.*\.js/, /assets\/money-and-time-.*\.js/]) {
      await page.route(files, (r) => r.abort())
      await page.goto('./')
      await page.locator('.hero .go').click()
      await expect(page.getByRole('heading', { name: 'تعذّر فتح هذه الصفحة' })).toBeVisible()
      await expect(page.locator('body')).not.toContainText(/[A-Za-z]{3}/)

      await page.unroute(files)
      await page.getByRole('button', { name: 'حاول مرة أخرى' }).click()
      await expect(chap(page)).toBeVisible()
    }
  })
})

test('added books that cannot be read are not shown as an empty library', async ({ page }) => {
  await onHome(page, 'money-and-time')
  await page.goto('./')
  await add(page, 'كتاب أول')
  await page.addInitScript(() => {
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function (...args) {
      if (!(window as { unblocked?: boolean }).unblocked) throw new DOMException('blocked', 'UnknownError')
      return open.apply(this, args)
    }
  })
  await page.goto('./')
  const alert = page.getByRole('alert')
  await expect(alert).toContainText('تعذّر الوصول إلى الكتب التي أضفتها')
  // the free books are still there to read
  await expect(card(page, 'المال والوقت')).toBeVisible()
  await alert.getByRole('button', { name: 'حاول مرة أخرى' }).click()
  await expect(page.getByRole('status')).toContainText('ما زال')

  await page.evaluate(() => ((window as { unblocked?: boolean }).unblocked = true))
  await alert.getByRole('button', { name: 'حاول مرة أخرى' }).click()
  await expect(card(page, 'كتاب أول')).toBeVisible()
  await expect(alert).toHaveCount(0)
})

test('the band shows the book being read from the first moment', async ({ page }) => {
  await page.goto('./')
  await add(page, 'كتاب أول')
  await page.addInitScript(() => {
    const seen: string[] = ((window as { seen?: string[] }).seen = [])
    new MutationObserver(() => {
      const title = document.querySelector('.hero h1')?.textContent
      if (title && seen.at(-1) !== title) seen.push(title)
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  await page.goto('./')
  await expect(card(page, 'كتاب أول')).toBeVisible()
  expect(await page.evaluate(() => (window as { seen?: string[] }).seen)).toEqual(['كتاب أول'])
})

test('the keyboard stays inside an open sheet', async ({ page }) => {
  const inside = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'))
  await page.goto('./')
  const opener = page.getByRole('button', { name: 'أضف كتابًا' })
  await opener.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  for (const key of ['Tab', 'Shift+Tab']) {
    const reached = new Set<string>()
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press(key)
      expect(await inside()).toBe(true)
      reached.add(await page.evaluate(() => document.activeElement!.outerHTML.slice(0, 60)))
    }
    // close, the file and the sample: all of them, round and round
    expect(reached.size).toBe(3)
  }
  await page.keyboard.press('Escape')
  await expect(opener).toBeFocused()
})
