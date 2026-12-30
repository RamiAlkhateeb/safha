// Cuts the app's logo and icons out of design/logo.jpg (2000×2000: a book, a spine and a shelf on blue, in a thin frame).
// The frame is left out: at these sizes it is only noise. Run it again after the picture changes: node scripts/icons.mjs
//
//   src/components/logo.webp      the Logo component (its corners are rounded in global.css)
//   public/favicon.png            the browser's tab
//   public/icon-192.png, 512      the rounded square, for Android's launcher and installed windows on a computer
//   public/maskable-512.png       full bleed, with the drawing inside the middle circle that any launcher shape keeps
//   public/apple-touch-icon.png   180×180, full bleed: iOS rounds the corners itself and fills transparency with black
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const root = new URL('..', import.meta.url)
const picture = `data:image/jpeg;base64,${readFileSync(new URL('design/logo.jpg', root)).toString('base64')}`

// `side` is the square kept from the middle of the picture, in its own pixels. Up to 1680 is inside the frame; the
// drawing itself is about 1280 wide. Past that (maskable) the blue is continued around it.
const ICONS = [
  { file: 'src/components/logo.webp', size: 152, side: 1520, radius: 0 },
  { file: 'public/favicon.png', size: 64, side: 1480, radius: 0.2 },
  { file: 'public/icon-192.png', size: 192, side: 1680, radius: 0.24 },
  { file: 'public/icon-512.png', size: 512, side: 1680, radius: 0.24 },
  { file: 'public/maskable-512.png', size: 512, side: 2200, radius: 0 },
  { file: 'public/apple-touch-icon.png', size: 180, side: 1680, radius: 0 },
]

const browser = await chromium.launch({ executablePath: process.env.CHROME_EXE || undefined })
const page = await browser.newPage()
for (const { file, size, side, radius } of ICONS) {
  const url = await page.evaluate(
    async ({ picture, size, side, radius, type }) => {
      const CLEAR = 1680 // inside the frame
      const FADE = 130 // the blue between the drawing and the frame, where the picture melts into the drawn background
      const img = new Image()
      img.src = picture
      await img.decode()
      const canvas = (s) => Object.assign(document.createElement('canvas'), { width: s, height: s })

      // drawn at the picture's own size, then made small once
      const big = canvas(side)
      const c = big.getContext('2d')
      const mid = side / 2
      if (side > CLEAR) {
        // the picture's own blue, by distance from its middle
        const blue = c.createRadialGradient(mid, mid, 0, mid, mid, 1174)
        for (const [r, color] of [[750, '#1a4e8a'], [830, '#174984'], [990, '#163f73'], [1174, '#113768']]) blue.addColorStop(r / 1174, color)
        c.fillStyle = blue
        c.fillRect(0, 0, side, side)
      }
      const kept = Math.min(side, CLEAR)
      const part = canvas(kept)
      const p = part.getContext('2d')
      p.drawImage(img, (img.width - kept) / 2, (img.height - kept) / 2, kept, kept, 0, 0, kept, kept)
      if (side > CLEAR) {
        p.globalCompositeOperation = 'destination-in'
        for (const [x, y] of [[kept, 0], [0, kept]]) {
          const fade = p.createLinearGradient(0, 0, x, y)
          fade.addColorStop(0, 'transparent')
          fade.addColorStop(FADE / kept, '#000')
          fade.addColorStop(1 - FADE / kept, '#000')
          fade.addColorStop(1, 'transparent')
          p.fillStyle = fade
          p.fillRect(0, 0, kept, kept)
        }
      }
      c.drawImage(part, (side - kept) / 2, (side - kept) / 2)

      const out = canvas(size)
      const o = out.getContext('2d')
      o.imageSmoothingQuality = 'high'
      o.beginPath()
      o.roundRect(0, 0, size, size, size * radius)
      o.clip()
      o.drawImage(big, 0, 0, size, size)
      return out.toDataURL(type, 0.9)
    },
    { picture, size, side, radius, type: file.endsWith('.webp') ? 'image/webp' : 'image/png' },
  )
  writeFileSync(new URL(file, root), Buffer.from(url.split(',')[1], 'base64'))
  console.log(file)
}
await browser.close()
