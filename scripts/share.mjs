// Draws public/share/<id>.png, the 1200×630 picture an app shows for a link to a sample (bookPages in vite.config.ts):
// the book's cover, its name, and what can be read free. Run it again after a sample's name, colours or free chapters
// change: node scripts/share.mjs
import { mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { SEEDS } from '../src/books/seeds.ts'

const root = new URL('..', import.meta.url)
const face = (family, weight, file) => {
  const data = readFileSync(new URL(`node_modules/@fontsource/${file}`, root)).toString('base64')
  return `@font-face { font-family: ${family}; font-weight: ${weight}; src: url(data:font/woff2;base64,${data}) format('woff2'); }`
}
const fonts = [
  face('Amiri', 700, 'amiri/files/amiri-arabic-700-normal.woff2'),
  face('Plex', 600, 'ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2'),
].join('\n')

mkdirSync(new URL('public/share/', root), { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
for (const { id, title, author, blurb, colors, cover, sample } of SEEDS) {
  if (!sample) continue
  const [cloth, letter] = colors
  const photo = cover && `data:image/webp;base64,${readFileSync(new URL(`public/${cover}`, root)).toString('base64')}`
  await page.setContent(`<!doctype html>
    <style>
      ${fonts}
      * { box-sizing: border-box; margin: 0; }
      body { inline-size: 1200px; block-size: 630px; background: ${letter}; color: ${cloth}; font: 600 34px/1.6 Plex;
        display: grid; grid-template-columns: 320px 1fr; gap: 72px; align-items: center; padding-inline: 90px; }
      .cover { block-size: 480px; background: ${cloth}; color: ${letter}; border-radius: 16px 8px 8px 16px; position: relative;
        display: flex; flex-direction: column; justify-content: space-between; padding: 48px 48px 36px 30px; font-size: 26px; }
      .cover::before { content: ''; position: absolute; inset-block: 0; inset-inline-start: 0; inline-size: 22px; background: rgba(0, 0, 0, 0.2); }
      .cover b { font: 700 54px/1.35 Amiri; }
      .photo { block-size: 480px; inline-size: 320px; border-radius: 16px 8px 8px 16px; }
      h1 { font: 700 76px/1.35 Amiri; }
      p { margin-block: 8px 36px; }
      span { display: inline-block; background: ${cloth}; color: ${letter}; border-radius: 999px; padding: 12px 40px; font-size: 38px; }
    </style>
    <body dir="rtl" lang="ar">
      ${photo ? `<img class="photo" src="${photo}">` : `<div class="cover"><b>${title}</b>${author}</div>`}
      <div><h1>${title}</h1><p>${blurb}</p><span>اقرأ ${sample.free} مجانًا</span></div>
    </body>`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: fileURLToPath(new URL(`public/share/${id}.png`, root)) })
  console.log(`public/share/${id}.png`)
}
await browser.close()
