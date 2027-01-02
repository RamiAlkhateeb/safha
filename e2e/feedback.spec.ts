import { expect, test } from '@playwright/test'

const WORKER = 'https://nxt-feedback.rami13195.workers.dev/'
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }

test.use({ serviceWorkers: 'block' })

test('a problem is reported; until it is sent the message stays, also after a reload', async ({ page }) => {
  const sent: Record<string, unknown>[] = []
  let works = false
  await page.route(WORKER, (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    sent.push(route.request().postDataJSON() as Record<string, unknown>)
    return route.fulfill(works ? { json: { number: 'K7M4Q2' }, headers: CORS } : { status: 502, json: { error: 'email' }, headers: CORS })
  })
  await page.goto('./')
  await page.getByRole('button', { name: 'أبلغ عن مشكلة' }).click()
  const send = page.getByRole('button', { name: 'إرسال', exact: true })
  await expect(send).toBeDisabled()
  await page.getByLabel('ما المشكلة؟').fill('لا يفتح الكتاب')
  await page.getByText('اعرض ما سيُرفق').click()
  await expect(page.locator('.feedback-form dl')).toContainText('390 × 844')
  await send.click()
  await expect(page.getByRole('alert')).toContainText('تعذّر الإرسال')

  await page.reload()
  await page.getByRole('button', { name: 'أبلغ عن مشكلة' }).click()
  await expect(page.getByLabel('ما المشكلة؟')).toHaveValue('لا يفتح الكتاب')
  works = true
  await send.click()
  await expect(page.getByRole('dialog')).toContainText('K7M4Q2')
  expect(sent).toHaveLength(2)
  expect(sent[0]).toMatchObject({ app: 'safha', kind: 'problem', text: 'لا يفتح الكتاب', details: { page: '/', language: 'ar' } })
  expect(sent[1].id).toBe(sent[0].id)

  await page.getByRole('button', { name: 'إغلاق' }).last().click()
  await page.getByRole('button', { name: 'شارك فكرة' }).click()
  await expect(page.getByLabel('ماذا تحب أن ترى؟')).toHaveValue('')
})

test('what is written while a message is on its way is kept', async ({ page }) => {
  let arrive = () => {}
  const onItsWay = new Promise<void>((resolve) => (arrive = resolve))
  await page.route(WORKER, async (route) => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    await onItsWay
    return route.fulfill({ json: { number: 'K7M4Q2' }, headers: CORS })
  })
  await page.goto('./')
  const report = page.getByRole('button', { name: 'أبلغ عن مشكلة' })
  const text = page.getByLabel('ما المشكلة؟')
  await report.click()
  await text.fill('الرسالة الأولى')
  await page.getByRole('button', { name: 'إرسال', exact: true }).click()
  await page.keyboard.press('Escape')
  await report.click()
  await text.fill('رسالة ثانية')
  const answered = page.waitForEvent('requestfinished', (request) => request.url() === WORKER && request.method() === 'POST')
  arrive()
  await answered
  await page.reload()
  await report.click()
  await expect(text).toHaveValue('رسالة ثانية')
})

test('the keyboard reaches what goes with a report before anything is written', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('button', { name: 'أبلغ عن مشكلة' }).click()
  await page.getByRole('checkbox').focus()
  await page.keyboard.press('Tab')
  await expect(page.getByText('اعرض ما سيُرفق')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.feedback-form dl')).toBeVisible()
  // and from there on round to the top of the sheet
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'إغلاق' })).toBeFocused()
})

test('the error screen offers to report the problem', async ({ page }) => {
  await page.route('**/assets/ReaderPage-*.js', (route) => route.abort())
  await page.goto('./read/money-and-time')
  await page.getByRole('button', { name: 'أبلغ عن مشكلة' }).click()
  await page.getByText('اعرض ما سيُرفق').click()
  await expect(page.locator('.feedback-form dl')).toContainText('/read/money-and-time')
})
