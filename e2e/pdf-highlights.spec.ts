// Highlights in a PDF: words selected on its page with a finger or a mouse, coloured, noted, listed and found again.
import { expect, test, type Page } from '@playwright/test'
import { ARABIC, ENGLISH, add, drawn, print, sheetOf, status } from './pdfFile'

interface Kept {
  id: string
  ch: number
  s: number
  e: number
  c: string
  text: string
  note?: string
  boxes: [number, number, number, number][]
}
const kept = (page: Page): Promise<Kept[]> => page.evaluate(() => JSON.parse(localStorage.getItem('safha:highlights:v1') ?? '[]'))

/** A finger on page `n`; places are fractions of it */
async function finger(page: Page, n: number) {
  const cdp = await page.context().newCDPSession(page)
  const at = async ([fx, fy]: [number, number]) => {
    const r = (await sheetOf(page, n).boundingBox())!
    return { x: r.x + fx * r.width, y: r.y + fy * r.height, id: 0 }
  }
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  return async (from: [number, number], to: [number, number] = from, hold = 600) => {
    const [a, b] = [await at(from), await at(to)]
    await send('touchStart', [a])
    await page.waitForTimeout(hold)
    if (a.x !== b.x || a.y !== b.y) for (let i = 1; i <= 6; i++) await send('touchMove', [{ x: a.x + ((b.x - a.x) * i) / 6, y: a.y + ((b.y - a.y) * i) / 6, id: 0 }])
    await send('touchEnd', [])
  }
}

/** Whether a box holds whole words: there is ink in it, and none just beside it */
const holdsWords = (page: Page, n: number, [x, y, w, h]: Kept['boxes'][number]) =>
  sheetOf(page, n)
    .locator('canvas')
    .evaluate(
      (el, box) => {
        const c = el as HTMLCanvasElement
        const ink = (fx: number, fw: number) => {
          const [left, wide] = [Math.round(fx * c.width), Math.max(1, Math.round(fw * c.width))]
          // the middle of the line: the tails of other letters can pass over and under it
          const { data } = c.getContext('2d')!.getImageData(left, Math.round((box.y + 0.3 * box.h) * c.height), wide, Math.round(0.4 * box.h * c.height))
          let dark = 0
          for (let i = 0; i < data.length; i += 4) if (data[i] < 110) dark++
          return dark
        }
        // a letter of some fonts leans a little over the space
        return ink(box.x, box.w) > 10 && ink(box.x - 2 / c.width, 1 / c.width) + ink(box.x + box.w + 1 / c.width, 1 / c.width) < 5
      },
      { x, y, w, h },
    )

const PARAGRAPH = 0.24

test('words of an Arabic PDF are highlighted with a finger, noted, listed and found again', async ({ page, browser }) => {
  await page.goto('./')
  await add(page, 'risala.pdf', await print(browser, ARABIC))
  await drawn(page, 1)
  await page.keyboard.press('ArrowLeft')
  await drawn(page, 2)
  const touch = await finger(page, 2)
  // the finger rests on a word in the first line, then goes down to the next
  await touch([0.7, PARAGRAPH], [0.5, PARAGRAPH + 0.05])
  await expect(page.getByRole('toolbar', { name: 'النص المحدّد' })).toBeVisible()
  await expect(status(page)).toContainText('صفحة ٢ من ٥')
  await page.getByRole('button', { name: 'تمييز بالأخضر' }).click()
  const [h] = await kept(page)
  expect([h.ch, h.c]).toEqual([1, 'g'])
  expect(h.e - h.s).toBeGreaterThan(3)
  // a box to each line: how many depends on the computer's fonts
  const lines = h.boxes.length
  expect(lines).toBeGreaterThan(1)
  await expect(page.locator('.pdf-marks .g')).toHaveCount(lines)
  for (const box of h.boxes) expect(await holdsWords(page, 2, box)).toBe(true)

  // it is still there the next time, and a tap on it opens it
  await page.reload()
  await drawn(page, 2)
  await expect(page.locator('.pdf-marks .g')).toHaveCount(lines)
  const box = (await page.locator('.pdf-marks .g').first().boundingBox())!
  await page.mouse.click(box.x + 15, box.y + box.height / 2)
  const sheet = page.getByRole('dialog', { name: 'تمييز' })
  await expect(sheet.locator('.passage canvas')).toBeVisible()
  await sheet.getByLabel(/ملاحظتك/).fill('أعود إليها')
  await sheet.getByRole('button', { name: 'وردي' }).click()
  await expect(page.locator('.pdf-marks .p.noted')).toHaveCount(lines)

  // in the book's list
  await page.mouse.click(195, 800)
  await page.getByRole('button', { name: 'المحتويات والعلامات والتمييزات' }).click()
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  const line = page.getByRole('tabpanel').getByRole('button')
  await expect(line).toContainText('أعود إليها')
  await expect(line).toContainText('صفحة ٢')
  await expect(line.locator('canvas')).toBeVisible()
  // the colour covers the picture exactly, or it would be beside its words
  const sizes = await line.locator('.passage').evaluate((el) => [el, el.querySelector('canvas')!].map((x) => Math.round(x.getBoundingClientRect().height)))
  expect(sizes[0]).toBe(sizes[1])
  await page.getByRole('button', { name: 'إغلاق' }).click()

  // in the library, drawn from the file again, and from there back to its page
  await page.keyboard.press('ArrowLeft')
  await expect(status(page)).toContainText('صفحة ٣ من ٥')
  await page.getByRole('button', { name: 'رجوع إلى المكتبة' }).click()
  await page.getByRole('tab', { name: 'التمييزات' }).click()
  const card = page.locator('.hl-card')
  await expect(card.locator('canvas')).toBeVisible()
  await expect(card).toContainText('رسالة في القراءة · صفحة ٢')
  await card.getByRole('button', { name: 'افتح' }).click()
  await expect(status(page)).toContainText('صفحة ٢ من ٥')

  // removed, and put back
  await expect(page.locator('.pdf-marks .p')).toHaveCount(lines)
  const again = (await page.locator('.pdf-marks .p').first().boundingBox())!
  await page.mouse.click(again.x + 15, again.y + again.height / 2)
  await page.getByRole('button', { name: 'إزالة التمييز' }).click()
  await expect(page.locator('.pdf-marks')).toHaveCount(0)
  await page.getByRole('button', { name: 'تراجع' }).click()
  await expect(page.locator('.pdf-marks .p.noted')).toHaveCount(lines)
})

test('a selection in a PDF is changed by its ends and put away by a tap, and swipes still turn pages', async ({ page, browser }) => {
  await page.goto('./')
  await add(page, 'risala.pdf', await print(browser, ARABIC))
  await drawn(page, 1)
  const touch = await finger(page, 1)
  const width = () => page.locator('.pdf-sel i').evaluateAll((all) => all.reduce((n, el) => n + el.getBoundingClientRect().width, 0))
  await touch([0.5, PARAGRAPH])
  const one = await width()
  expect(one).toBeGreaterThan(5)
  const drag = async (end: 'start' | 'end', dx: number, dy = 0) => {
    const r = (await page.locator(`.pdf-handle[data-end="${end}"]`).boundingBox())!
    await page.mouse.move(r.x + 22, r.y + 22)
    await page.mouse.down()
    await page.mouse.move(r.x + 22 + dx, r.y + 22 + dy, { steps: 5 })
    await page.mouse.up()
  }
  // Arabic: it starts on the right and ends on the left
  await drag('start', 80)
  const two = await width()
  expect(two).toBeGreaterThan(one + 30)
  await drag('end', -80)
  await expect.poll(width).toBeGreaterThan(two + 30)
  await drag('end', 0, 60)
  await expect.poll(() => page.locator('.pdf-sel i').count()).toBeGreaterThan(1)

  // a tap at the edge only puts it away; the next one turns the page
  await page.mouse.click(20, 420)
  await expect(page.locator('.pdf-sel')).toHaveCount(0)
  await expect(page.getByRole('toolbar', { name: 'النص المحدّد' })).toHaveCount(0)
  await expect(status(page)).toContainText('صفحة ١ من ٥')
  // a finger that moves at once is turning the page
  await touch([0.2, PARAGRAPH], [0.8, PARAGRAPH], 30)
  await expect(status(page)).toContainText('صفحة ٢ من ٥')
  await expect(page.locator('.pdf-sel')).toHaveCount(0)
  expect(await kept(page)).toEqual([])
})

test('a page made larger stays still while words on it are selected', async ({ page, browser }) => {
  await page.goto('./')
  await add(page, 'risala.pdf', await print(browser, ARABIC))
  await drawn(page, 1)
  for (let i = 0; i < 2; i++) await page.keyboard.press('+')
  await expect.poll(async () => (await sheetOf(page, 1).boundingBox())!.width).toBeGreaterThan(600)
  const before = (await sheetOf(page, 1).boundingBox())!
  // a word in the middle of the screen, and up two lines from it
  const [x, y] = [(195 - before.x) / before.width, (160 - before.y) / before.height]
  await (await finger(page, 1))([x, y], [x, y - 70 / before.height])
  await expect(page.locator('.pdf-sel i').nth(1)).toBeVisible()
  expect(await sheetOf(page, 1).boundingBox()).toEqual(before)
  await page.getByRole('button', { name: 'تمييز بالأصفر' }).click()
  // drawn again at this size, the words are where the highlight is
  await page.waitForTimeout(300)
  for (const box of (await kept(page))[0].boxes) expect(await holdsWords(page, 1, box)).toBe(true)
})

test('words of an English PDF are selected with a mouse, and can be copied and shared', async ({ page, browser, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width: 1366, height: 768 })
  await page.goto('./')
  await add(page, 'reading.pdf', await print(browser, ENGLISH))
  await drawn(page, 1)
  const r = (await sheetOf(page, 1).boundingBox())!
  const select = async () => {
    await page.mouse.move(r.x + 0.03 * r.width, r.y + 0.21 * r.height)
    await page.mouse.down()
    await page.mouse.move(r.x + 0.5 * r.width, r.y + 0.215 * r.height, { steps: 4 })
    await page.mouse.up()
  }
  await select()
  await page.getByRole('button', { name: 'نسخ' }).click()
  await expect(page.locator('.pdf-sel')).toHaveCount(0)
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toMatch(/^«Some words to try a [a-z ]+» — On Reading$/)
  await select()
  await page.getByRole('button', { name: 'شارك صورة' }).click()
  await expect(page.getByRole('dialog', { name: 'الاقتباس صورة' }).getByRole('img')).toHaveAttribute('alt', /^Some words to try a/)
  await page.keyboard.press('Escape')
  // a drag over blank paper takes nothing, and is no tap to turn the page
  await page.mouse.move(r.x + 0.9 * r.width, r.y + 0.9 * r.height)
  await page.mouse.down()
  await page.mouse.move(r.x + 0.95 * r.width, r.y + 0.95 * r.height, { steps: 4 })
  await page.mouse.up()
  await expect(page.locator('.pdf-sel')).toHaveCount(0)
  await expect(status(page)).toContainText('صفحة ١ من ٤')
})

test('a scanned page says it has no words to highlight', async ({ page, browser }) => {
  const scan = await browser.newPage()
  await scan.setContent('<title>Scan</title><canvas width="400" height="500"></canvas>')
  await scan.evaluate(() => {
    const c = document.querySelector('canvas')!.getContext('2d')!
    c.font = '40px serif'
    c.fillText('A scanned page', 40, 200)
  })
  const file = await scan.pdf({ format: 'A5' })
  await scan.close()
  await page.goto('./')
  await add(page, 'scan.pdf', file)
  await drawn(page, 1)
  await (await finger(page, 1))([0.3, 0.35])
  await expect(page.getByText('هذه الصفحة صورة')).toBeVisible()
  await expect(page.locator('.pdf-sel')).toHaveCount(0)
})
