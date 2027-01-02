import { expect, test, type Page } from '@playwright/test'
import JSZip from 'jszip'
import { chap, flow } from './reader'
import { SEEDS } from '../src/books/seeds'

const pageInChapter = (page: Page) => page.locator('.chrome-bot input[type="range"]').inputValue()

test('the library is in Arabic and right-to-left', async ({ page }) => {
  await page.goto('./')
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ar')
  await expect(page.getByRole('heading', { name: 'كتب مجانية' })).toBeVisible()
  await expect(page.getByRole('link', { name: /كليلة ودمنة/ }).first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'أضف كتابًا' })).toBeVisible()
})

test('a book opens, turns its pages the Arabic way and keeps the place', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: /^كليلة ودمنة/ }).click()
  await expect(chap(page)).toHaveText('باب الأسد والثور')
  expect(await pageInChapter(page)).toBe('1')
  // the next page of an Arabic book is on the left
  await page.mouse.click(20, 420)
  await expect.poll(() => pageInChapter(page)).toBe('2')
  await page.keyboard.press('ArrowRight')
  await expect.poll(() => pageInChapter(page)).toBe('1')
  await page.keyboard.press('ArrowLeft')
  await expect.poll(() => pageInChapter(page)).toBe('2')

  // a bigger text size keeps the first word of the page on screen
  const first = await page.evaluate(() => JSON.parse(localStorage.getItem('safha:positions:v1')!).kalila.off as number)
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'إعدادات النص والصفحة' }).click()
  await page.getByRole('button', { name: 'تكبير النص' }).click()
  await page.getByRole('button', { name: 'تكبير النص' }).click()
  await page.keyboard.press('Escape')
  const shown = await page.evaluate((off) => {
    const flow = document.querySelector('.flow')!
    const walker = document.createTreeWalker(flow, NodeFilter.SHOW_TEXT)
    let acc = 0
    for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
      if (acc + n.data.length > off) {
        const r = document.createRange()
        r.setStart(n, off - acc)
        r.setEnd(n, off - acc + 1)
        const rect = r.getBoundingClientRect()
        return rect.left >= 0 && rect.right <= innerWidth
      }
      acc += n.data.length
    }
    return false
  }, first)
  expect(shown).toBe(true)

  // back in the library the book is on the "continue" card
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect(page.getByText('تابع القراءة').first()).toBeVisible()
})

test('selected text can be highlighted and is listed', async ({ page }) => {
  await page.goto('./read/mutanabbi')
  await expect(page.locator('.bayt').first()).toBeVisible()
  await page.evaluate(() => {
    const span = document.querySelector('.bayt .sadr')!
    const r = document.createRange()
    r.selectNodeContents(span)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(r)
  })
  await page.getByRole('button', { name: 'تمييز بالأصفر' }).click()
  await expect(page.locator('.flow mark.y')).toHaveText('على قدرِ أهلِ العزمِ تأتي العزائمُ')
  await page.goto('./')
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.hl-card mark')).toHaveText('على قدرِ أهلِ العزمِ تأتي العزائمُ')
})

test('a Markdown file becomes a book', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  await page.getByRole('button', { name: 'جرّب ملف Markdown تجريبيًّا' }).click()
  await expect(page.locator('.chrome-title')).toHaveText('عادات صغيرة للقراءة')
  await page.goto('./')
  await expect(page.getByRole('heading', { name: 'أضفتها أنت' })).toBeVisible()
  await expect(page.getByRole('link', { name: /عادات صغيرة للقراءة/ }).first()).toBeVisible()
})

test('an EPUB becomes a book, after a file that can not', async ({ page }) => {
  const zip = new JSZip()
  zip.file('mimetype', 'application/epub+zip')
  zip.file('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
  zip.file('content.opf', '<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>كتاب تجربة</dc:title><dc:language>ar</dc:language></metadata><manifest><item id="a" href="a.xhtml" media-type="application/xhtml+xml"/></manifest><spine><itemref idref="a"/></spine></package>')
  zip.file('a.xhtml', `<?xml version="1.0"?><html xmlns="http://www.w3.org/1999/xhtml"><body><h1>البداية</h1><p>${'نص تجريبي طويل. '.repeat(400)}</p></body></html>`)
  const buffer = Buffer.from(await zip.generateAsync({ type: 'uint8array' }))

  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  await page.locator('input[type="file"]').setInputFiles({ name: 'book.mobi', mimeType: 'application/octet-stream', buffer: Buffer.from('BOOKMOBI') })
  await expect(page.getByRole('alert')).toContainText('كندل')
  await page.locator('input[type="file"]').setInputFiles({ name: 'test.epub', mimeType: 'application/epub+zip', buffer })
  await expect(page.locator('.chrome-title')).toHaveText('كتاب تجربة')
  await page.mouse.click(195, 420)
  await expect.poll(async () => Number(await page.locator('.chrome-bot input[type="range"]').getAttribute('max'))).toBeGreaterThan(2)
})

test('a laptop shows two pages side by side', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('./read/kalila')
  await expect(chap(page)).toBeVisible()
  await expect(flow(page)).toHaveCSS('column-count', '2')
})

test('progress starts at nothing, and the book is finished only past its last page', async ({ page }) => {
  // On a laptop two pages show at once, so this book's first chapter fits on the first screen: that is still its start
  await page.setViewportSize({ width: 1366, height: 800 })
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  const md = `# كتاب قصير\n\n## الأول\n\nنص قصير.\n\n## الثاني\n\n${'نص الفصل الثاني. '.repeat(30)}`
  await page.locator('input[type="file"]').setInputFiles({ name: 'short.md', mimeType: 'text/markdown', buffer: Buffer.from(md) })
  await expect(chap(page)).toHaveText('الأول')
  const progress = () =>
    page.evaluate(() => {
      const last = JSON.parse(localStorage.getItem('safha:prefs:v1')!).last as string
      return JSON.parse(localStorage.getItem('safha:positions:v1')!)[last].pct as number
    })
  await expect(page.locator('.status span')).toHaveText('٠٪')
  expect(await progress()).toBe(0)

  // the last chapter fits on a screen too, but the end note opens the next one: only turning there finishes the book
  await page.keyboard.press('ArrowLeft')
  await expect(chap(page)).toHaveText('الثاني')
  await expect.poll(progress).toBeGreaterThan(0)
  expect(await progress()).toBeLessThan(1)
  await page.keyboard.press('ArrowLeft')
  await expect.poll(progress).toBe(1)
  await page.goto('./')
  const finished = page.getByRole('link', { name: /كتاب قصير.*انتهيت/ })
  await expect(finished.locator('.ring.done')).toBeVisible()
  await expect(page.locator('.ring.done')).toHaveCount(1)

  // the band says so, without a chapter or time left, and offers to start again from the first page
  const hero = page.locator('.hero')
  await expect(hero).toContainText('انتهيت من قراءته')
  await expect(hero).not.toContainText('حتى نهاية الفصل')
  await hero.getByRole('link', { name: 'اقرأه من جديد' }).click()
  await expect(chap(page)).toHaveText('الأول')
  await expect.poll(progress).toBe(0)
})

test('a removed highlight, bookmark or book comes back with Undo', async ({ page }) => {
  await page.goto('./read/mutanabbi')
  await expect(page.locator('.bayt').first()).toBeVisible()
  await page.evaluate(() => {
    const r = document.createRange()
    r.selectNodeContents(document.querySelector('.bayt .sadr')!)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(r)
  })
  await page.getByRole('button', { name: 'تمييز بالأصفر' }).click()
  await page.locator('.flow mark').click()
  await page.getByRole('button', { name: 'إزالة التمييز' }).click()
  await expect(page.locator('.flow mark')).toHaveCount(0)
  await page.getByRole('button', { name: 'تراجع' }).click()
  await expect(page.locator('.flow mark.y')).toHaveText('على قدرِ أهلِ العزمِ تأتي العزائمُ')

  await page.mouse.click(195, 420)
  const bookmark = page.getByRole('button', { name: 'علامة على هذه الصفحة' })
  await bookmark.click()
  await bookmark.click()
  await expect(page.locator('.ribbon')).toHaveCount(0)
  await page.getByRole('button', { name: 'تراجع' }).click()
  await expect(page.locator('.ribbon')).toBeVisible()

  // an added book deleted from the library comes back with its highlights
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  await page.getByRole('button', { name: 'جرّب ملف Markdown تجريبيًّا' }).click()
  await expect(page.locator('.chrome-title')).toHaveText('عادات صغيرة للقراءة')
  await page.evaluate(() => {
    const r = document.createRange()
    r.selectNodeContents(document.querySelector('.flow em')!)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(r)
  })
  await page.getByRole('button', { name: 'تمييز بالأزرق' }).click()
  await page.goto('./')
  const card = page.getByRole('link', { name: /عادات صغيرة للقراءة/ })
  await page.getByRole('button', { name: 'حذف «عادات صغيرة للقراءة»' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'احذف الكتاب' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByRole('button', { name: 'تراجع' }).click()
  await expect(card).toBeVisible()
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.hl-card')).toHaveCount(2)
})

test('a free book can be deleted, and put back with its place and highlights', async ({ page }) => {
  await page.goto('./read/mutanabbi')
  await expect(page.locator('.bayt').first()).toBeVisible()
  await page.evaluate(() => {
    const r = document.createRange()
    r.selectNodeContents(document.querySelector('.bayt .sadr')!)
    getSelection()!.removeAllRanges()
    getSelection()!.addRange(r)
  })
  await page.getByRole('button', { name: 'تمييز بالأصفر' }).click()
  await expect(page.locator('.flow mark.y')).toHaveCount(1)

  await page.goto('./')
  const card = page.getByRole('link', { name: /^من شعر المتنبي/ })
  const hero = page.locator('.hero h1')
  const remove = page.getByRole('button', { name: 'حذف «من شعر المتنبي»' })
  const restore = page.getByRole('button', { name: 'أعد الكتب المجانية المحذوفة' })
  const dialog = page.getByRole('dialog')
  const confirm = dialog.getByRole('button', { name: 'احذف الكتاب' })
  await expect(hero).toHaveText('من شعر المتنبي')
  await expect(restore).toHaveCount(0)

  // it asks first, and says that this one can always be put back; without a yes the book stays
  await remove.click()
  await expect(page.getByRole('dialog', { name: 'حذف «من شعر المتنبي»؟' })).toContainText('إعادته متى شئت')
  await dialog.getByRole('button', { name: 'إلغاء' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(remove).toBeFocused()
  await expect(card).toBeVisible()

  // Undo puts it back on its shelf and on the band
  await remove.click()
  await confirm.click()
  await expect(card).toHaveCount(0)
  await expect(hero).toHaveText('أساسيات الاستثمار')
  await page.getByRole('button', { name: 'تراجع' }).click()
  await expect(card).toBeVisible()
  await expect(hero).toHaveText('من شعر المتنبي')
  await expect(restore).toHaveCount(0)

  // deleted for good, it stays away after a reload, and its highlights leave the list with it
  await remove.click()
  await confirm.click()
  await expect(card).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('link', { name: /^كليلة ودمنة/ })).toBeVisible()
  await expect(card).toHaveCount(0)
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.empty')).toBeVisible()

  // with every book deleted the library still opens, without the band
  await page.getByRole('tab', { name: 'الكتب' }).click()
  const left = page.getByRole('button', { name: /^حذف / })
  // one was deleted above
  await expect(left).toHaveCount(SEEDS.length - 1)
  for (let n = SEEDS.length - 1; n > 0; n--) {
    await left.first().click()
    await confirm.click()
    await expect(left).toHaveCount(n - 1)
  }
  await page.reload()
  await expect(restore).toBeVisible()
  await expect(page.locator('.hero')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'أضف كتابًا' })).toBeVisible()

  // the free books can always be put back, as they were left
  await restore.click()
  await expect(left).toHaveCount(SEEDS.length)
  await expect(restore).toHaveCount(0)
  await expect(hero).toHaveText('من شعر المتنبي')
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  await expect(page.locator('.hl-card')).toHaveCount(1)
})

test('a double tap on the bin is not an answer to the question it opens', async ({ page }) => {
  await page.goto('./')
  const bin = page.getByRole('button', { name: 'حذف «كليلة ودمنة»' })
  const confirm = page.getByRole('dialog').getByRole('button', { name: 'احذف الكتاب' })
  await bin.click()
  const { y, height } = (await confirm.boundingBox())!
  await page.keyboard.press('Escape')
  await expect(confirm).toHaveCount(0)

  // the bin is brought to where the button that deletes comes up
  await bin.evaluate((el, at) => scrollBy(0, el.getBoundingClientRect().top - at), y + height / 4)
  const box = (await bin.boundingBox())!
  expect(box.y).toBeGreaterThan(y)
  expect(box.y + box.height).toBeLessThan(y + height)
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  await expect(confirm).toBeEnabled()
  await expect(bin).toHaveCount(1)
  await confirm.click()
  await expect(bin).toHaveCount(0)
})

test('deleting an added book asks first, and keeps it unless confirmed', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  await page.getByRole('button', { name: 'جرّب ملف Markdown تجريبيًّا' }).click()
  await expect(page.locator('.chrome-title')).toHaveText('عادات صغيرة للقراءة')
  await page.goto('./')
  const card = page.getByRole('link', { name: /عادات صغيرة للقراءة/ })
  const del = page.getByRole('button', { name: 'حذف «عادات صغيرة للقراءة»' })
  const dialog = page.getByRole('dialog', { name: /حذف «عادات صغيرة للقراءة»؟/ })

  // Cancel, Escape and a tap outside all close it, with focus back on the button that opened it
  const ways = [
    () => dialog.getByRole('button', { name: 'إلغاء' }).click(),
    () => page.keyboard.press('Escape'),
    () => page.mouse.click(195, 60),
  ]
  for (const close of ways) {
    await del.click()
    await expect(dialog).toBeVisible()
    await close()
    await expect(dialog).toHaveCount(0)
    await expect(del).toBeFocused()
  }

  // nothing was deleted, on screen or in storage
  await page.reload()
  await expect(card).toBeVisible()

  // once confirmed it leaves the library, after a reload too
  await del.click()
  await dialog.getByRole('button', { name: 'احذف الكتاب' }).click()
  await expect(card).toHaveCount(0)
  await expect(page.getByRole('status')).toContainText('حُذف الكتاب من مكتبتك')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'أضفتها أنت' })).toBeVisible()
  await expect(card).toHaveCount(0)
})

test('the circles keep to their corner, and a finger can hit each delete button without opening the book', async ({ page }) => {
  // an English book has its spine on the other side, and its circle with it
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'cristo.md',
    mimeType: 'text/markdown',
    buffer: Buffer.from('---\nauthor: Alexandre Dumas\nlang: en\n---\n# The Count of Monte Cristo\n\n## Marseilles\n\nThe look-out signalled the three-master.\n'),
  })
  await expect(chap(page)).toBeVisible()

  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto('./')
    await expect(page.getByRole('heading', { name: 'كتب مجانية' })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    const cards = await page.locator('.book').evaluateAll((all) =>
      all.map((card) => {
        card.scrollIntoView({ block: 'center' })
        const box = (selector: string) => card.querySelector(selector)!.getBoundingClientRect()
        const [cover, title, ring, bin] = [box('.cover'), box('.book-link b'), box('.ring'), box('.remove')]
        const hits = (x: number, y: number, selector: string) => document.elementFromPoint(x, y)?.closest(selector)?.parentElement === card
        // the middle of what a finger can hit: a little out from the icon, away from the name
        const [x, y] = [(bin.left + bin.right) / 2 - 2, (bin.top + bin.bottom) / 2 + 1.25]
        const ltr = (card.querySelector('.cover') as HTMLElement).dir === 'ltr'
        // a cover that is a picture has its title inside it, drawn clear of this corner
        const words = card.querySelector('.cover-title')?.getBoundingClientRect()
        const [cx, cy] = [(ring.left + ring.right) / 2, (ring.top + ring.bottom) / 2]
        const gap = !words ? 0 : Math.hypot(Math.max(0, words.left - cx, cx - words.right), Math.max(0, words.top - cy, cy - words.bottom)) - ring.width / 2
        return {
          row: Math.round(cover.top + scrollY),
          top: Math.round(bin.top + scrollY),
          // on the cover's top corner away from the spine, and off the title
          corner: [Math.round(ltr ? ring.right - cover.right : cover.left - ring.left), Math.round(cover.top - ring.top)],
          clear: gap >= 0,
          // 44px across and down, from the middle
          button: [[0, 0], [-21, 0], [21, 0], [0, -21], [0, 21]].every(([dx, dy]) => hits(x + dx, y + dy, '.remove')),
          // the name, up to its edge beside the button, and the cover open the book
          link: hits(title.left + 1, title.top + 4, '.book-link') && hits(x, cover.bottom - 1, '.book-link'),
        }
      }),
    )
    // the free books, and the one added above
    expect(cards).toHaveLength(SEEDS.length + 1)
    for (const card of cards) {
      expect(card).toMatchObject({ corner: [8, 8], clear: true, button: true, link: true })
      // names of one line and of more, side by side
      expect(card.top).toBe(cards.find((c) => c.row === card.row)!.top)
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0)
  }
})

test('a title that is one long word wraps, and does not widen the library', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  const title = 'a_file_name_without_any_spaces_'.repeat(3)
  await page.locator('input[type="file"]').setInputFiles({ name: 'long.md', mimeType: 'text/markdown', buffer: Buffer.from(`# ${title}\n\n## الأول\n\nنص قصير.`) })
  await expect(chap(page)).toHaveText('الأول')
  await page.goto('./')
  await expect(page.locator('.hero h1')).toHaveText(title)
  const sideways = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(await sideways()).toBe(0)
  await page.getByRole('button', { name: `حذف «${title}»` }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)

  // nor the list of deleted books
  await dialog.getByRole('button', { name: 'احذف الكتاب' }).click()
  await page.getByRole('button', { name: 'المحذوفة مؤخرًا' }).click()
  await expect(dialog).toContainText(title)
  expect(await dialog.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)
})

test('the text sheet is short, keeps the page in view, and opens the rest under "المزيد"', async ({ page }) => {
  await page.goto('./read/kalila')
  await expect(chap(page)).toBeVisible()
  await page.mouse.click(195, 420)
  await page.getByRole('button', { name: 'إعدادات النص والصفحة' }).click()
  const sheet = page.getByRole('dialog', { name: 'النص والصفحة' })
  await expect(sheet).toBeVisible()

  // it covers less than half of the screen, and a change shows on the page above it at once
  expect((await sheet.boundingBox())!.y).toBeGreaterThan(844 / 2)
  const size = () => flow(page).evaluate((el) => getComputedStyle(el).fontSize)
  const before = await size()
  await page.getByRole('button', { name: 'تكبير النص' }).click()
  await expect.poll(size).not.toBe(before)

  // a tap on the page above closes it, without turning the page
  await page.mouse.click(30, 200)
  await expect(sheet).toBeHidden()
  expect(await pageInChapter(page)).toBe('1')

  // spacing, margins, layout and alignment are under "المزيد"
  await page.getByRole('button', { name: 'إعدادات النص والصفحة' }).click()
  await expect(page.getByRole('button', { name: 'تمرير' })).toBeHidden()
  await page.getByRole('button', { name: 'المزيد' }).click()
  await page.getByRole('button', { name: 'تمرير' }).click()
  await expect(page.locator('.reader')).toHaveClass(/scroll/)
})

test('the corner shows the page in the whole book, counted across chapters', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'أضف كتابًا' }).click()
  const chapter = (n: number) => `## الفصل ${n}\n\n${'كلام في هذا الفصل يملأ بضع صفحات. '.repeat(60)}\n\n`
  const md = `# كتاب الصفحات\n\n${[1, 2, 3].map(chapter).join('')}`
  await page.locator('input[type="file"]').setInputFiles({ name: 'pages.md', mimeType: 'text/markdown', buffer: Buffer.from(md) })
  await expect(chap(page)).toHaveText('الفصل 1')
  await page.evaluate(() => document.fonts.ready)

  // the corner opens on the time left in the chapter; a tap shows the page in the book
  const corner = page.locator('.status button')
  await corner.click()
  await expect(corner).toHaveText(/^صفحة ١ من [٠-٩]+ في الكتاب$/)
  const arabic = new Intl.NumberFormat('ar-u-nu-arab')
  const total = Number((await corner.innerText()).match(/من ([٠-٩]+)/)![1].replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))))
  expect(total).toBeGreaterThan(3)

  // every turn is the next page of the book, from one chapter into the next, up to the end note
  for (let n = 2; n <= total; n++) {
    await page.keyboard.press('ArrowLeft')
    await expect(corner).toHaveText(`صفحة ${arabic.format(n)} من ${arabic.format(total)} في الكتاب`)
  }
  await expect(page.locator('.endnote')).toBeInViewport()
})
