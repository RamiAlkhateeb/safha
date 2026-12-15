// EPUB → a book, in the browser. An EPUB is a zip of XHTML chapters listed in a package file (OPF): read the spine in
// order, inline the pictures as data: URLs, sanitise each chapter and keep its first heading as the chapter title.
// Books with DRM can't be read (their chapters are encrypted); fonts obfuscated by the publisher are fine.
import JSZip from 'jszip'
import { isRTL } from '../domain/text'
import { countWords } from '../domain/text'
import type { Chapter } from '../domain/types'
import { clean } from './sanitize'

export class ImportError extends Error {}

export interface ParsedEpub {
  title: string
  author: string
  lang: string
  chapters: Chapter[]
  cover: string | null
}

const MIME: Record<string, string> = { png: 'image/png', gif: 'image/gif', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg' }
const mimeOf = (path: string) => MIME[path.split('.').pop()?.toLowerCase() ?? ''] ?? null
/** Pictures larger than this are left out, and all of a book's pictures together stay under IMAGE_BUDGET */
const IMAGE_MAX = 2_000_000
const IMAGE_BUDGET = 8_000_000

/** Resolves an href inside the zip against the folder of the file that holds it */
export function resolvePath(fromDir: string, href: string): string {
  const out: string[] = []
  for (const part of (fromDir + decodeURIComponent(href.split('#')[0])).split('/')) {
    if (part === '..') out.pop()
    else if (part !== '.' && part !== '') out.push(part)
  }
  return out.join('/')
}

const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml')

export async function parseEpub(data: Blob | ArrayBuffer | Uint8Array, fallbackTitle: string): Promise<ParsedEpub> {
  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(data)
  } catch {
    throw new ImportError('هذا ليس ملف EPUB صالحًا.')
  }
  const container = zip.file('META-INF/container.xml')
  if (!container) throw new ImportError('هذا ليس ملف EPUB صالحًا.')
  const enc = zip.file('META-INF/encryption.xml')
  const encText = enc ? await enc.async('text') : ''
  if (zip.file('META-INF/rights.xml') || zip.file('META-INF/sinf.xml') || /xmlenc#aes/i.test(encText)) {
    throw new ImportError('هذا الكتاب محميّ (DRM)، فلا يمكن فتحه هنا.')
  }

  const opfPath = xml(await container.async('text')).querySelector('rootfile')?.getAttribute('full-path')
  const opfFile = opfPath && zip.file(opfPath)
  if (!opfPath || !opfFile) throw new ImportError('هذا ليس ملف EPUB صالحًا.')
  const base = opfPath.includes('/') ? opfPath.replace(/[^/]*$/, '') : ''
  const opf = xml(await opfFile.async('text'))
  const dc = (name: string) => opf.getElementsByTagNameNS('*', name)[0]?.textContent?.trim() ?? ''

  const manifest = new Map<string, { href: string; type: string; props: string }>()
  for (const item of opf.getElementsByTagNameNS('*', 'item')) {
    manifest.set(item.getAttribute('id') ?? '', {
      href: resolvePath(base, item.getAttribute('href') ?? ''),
      type: item.getAttribute('media-type') ?? '',
      props: item.getAttribute('properties') ?? '',
    })
  }
  const spineEl = opf.getElementsByTagNameNS('*', 'spine')[0]
  const spine = [...opf.getElementsByTagNameNS('*', 'itemref')]
    .filter((r) => r.getAttribute('linear') !== 'no')
    .map((r) => manifest.get(r.getAttribute('idref') ?? ''))
    .filter((x): x is { href: string; type: string; props: string } => !!x)

  let budget = IMAGE_BUDGET
  const dataUrl = async (path: string): Promise<string | null> => {
    const file = zip.file(path)
    const mime = mimeOf(path)
    if (!file || !mime) return null
    const b64 = await file.async('base64')
    if (b64.length > IMAGE_MAX || b64.length > budget) return null
    budget -= b64.length
    return `data:${mime};base64,${b64}`
  }

  const coverMeta = opf.querySelector('meta[name="cover"]')?.getAttribute('content') ?? ''
  const coverItem = [...manifest.values()].find((m) => m.props.split(/\s+/).includes('cover-image')) ?? manifest.get(coverMeta)
  const cover = coverItem && /^image\/(png|jpe?g|gif|webp)$/.test(coverItem.type) ? await dataUrl(coverItem.href) : null

  const chapters: Chapter[] = []
  for (const item of spine) {
    if (!/x?html/.test(item.type)) continue
    const file = zip.file(item.href)
    if (!file) continue
    const src = await file.async('text')
    let doc = new DOMParser().parseFromString(src, 'application/xhtml+xml')
    if (doc.querySelector('parsererror')) doc = new DOMParser().parseFromString(src, 'text/html')
    const body = doc.querySelector('body')
    if (!body) continue
    const dir = item.href.includes('/') ? item.href.replace(/[^/]*$/, '') : ''
    for (const img of body.querySelectorAll('img')) {
      const s = img.getAttribute('src')
      const url = s && !s.startsWith('data:') ? await dataUrl(resolvePath(dir, s)) : null
      if (url) img.setAttribute('src', url)
      else img.remove()
    }
    // Serialise as HTML, not XML: an empty <span/> in XHTML would otherwise swallow the rest of the chapter
    const html = document.implementation.createHTMLDocument('')
    for (const n of Array.from(body.childNodes)) html.body.appendChild(html.importNode(n, true))
    const holder = document.createElement('div')
    holder.innerHTML = clean(html.body.innerHTML)
    const text = holder.textContent?.trim() ?? ''
    if (!text && !holder.querySelector('img')) continue
    if (item.href === coverItem?.href || (cover && !text && chapters.length === 0)) continue // the cover page itself
    const heading = holder.querySelector('h1, h2, h3')
    const headingText = heading?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
    const useHeading = headingText.length > 0 && headingText.length < 90
    if (useHeading) heading!.remove()
    chapters.push({ title: useHeading ? headingText : '', html: holder.innerHTML, words: countWords(holder.textContent ?? '') })
  }
  chapters.forEach((c, i) => (c.title ||= `القسم ${new Intl.NumberFormat('ar-u-nu-arab').format(i + 1)}`))

  const lang = dc('language') || (spineEl?.getAttribute('page-progression-direction') === 'rtl' ? 'ar' : 'en')
  return {
    title: dc('title') || fallbackTitle,
    author: dc('creator'),
    lang: spineEl?.getAttribute('page-progression-direction') === 'rtl' && !isRTL(lang) ? 'ar' : lang,
    chapters,
    cover,
  }
}
