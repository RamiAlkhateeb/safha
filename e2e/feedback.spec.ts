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

test('the error screen offers to report the problem', async ({ page }) => {
  await page.route('**/assets/ReaderPage-*.js', (route) => route.abort())
  await page.goto('./read/kalila')
  await page.getByRole('button', { name: 'أبلغ عن مشكلة' }).click()
  await page.getByText('اعرض ما سيُرفق').click()
  await expect(page.locator('.feedback-form dl')).toContainText('/read/kalila')
})
