import JSZip from 'jszip'
import { describe, expect, it } from 'vitest'
import { parseEpub, resolvePath } from '../src/import/epub'

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='

async function epub(opts: { drm?: boolean; lang?: string } = {}) {
  const zip = new JSZip()
  zip.file('mimetype', 'application/epub+zip')
  zip.file('META-INF/container.xml', '<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>')
  if (opts.drm) zip.file('META-INF/encryption.xml', '<encryption><EncryptedData><EncryptionMethod Algorithm="http://www.w3.org/2001/04/xmlenc#aes128-cbc"/></EncryptedData></encryption>')
  zip.file(
    'OEBPS/content.opf',
    `<?xml version="1.0"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>رحلة</dc:title><dc:creator>كاتب</dc:creator><dc:language>${opts.lang ?? 'ar'}</dc:language></metadata>
    <manifest><item id="cov" href="images/cover.png" media-type="image/png" properties="cover-image"/><item id="c1" href="text/one.xhtml" media-type="application/xhtml+xml"/><item id="c2" href="text/two.xhtml" media-type="application/xhtml+xml"/></manifest>
    <spine page-progression-direction="rtl"><itemref idref="c1"/><itemref idref="c2"/></spine></package>`,
  )
  zip.file('OEBPS/images/cover.png', PNG, { base64: true })
  const page = (title: string, body: string) =>
    `<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml"><head><title>x</title><style>p{color:red}</style></head><body><h1>${title}</h1>${body}</body></html>`
  zip.file('OEBPS/text/one.xhtml', page('الفصل الأول', '<span id="p1"/><p style="color:red" onclick="alert(1)">أبحرت السفينة عند الفجر.</p><script>alert(1)</script><p><img src="../images/cover.png" alt="غلاف"/></p>'))
  zip.file('OEBPS/text/two.xhtml', page('الفصل الثاني', '<p>وكان البحر هادئًا.</p>'))
  return zip.generateAsync({ type: 'uint8array' })
}

describe('EPUB → book', () => {
  it('reads metadata, chapters, headings and pictures', async () => {
    const b = await parseEpub(await epub(), 'ملف')
    expect(b.title).toBe('رحلة')
    expect(b.author).toBe('كاتب')
    expect(b.lang).toBe('ar')
    expect(b.cover).toMatch(/^data:image\/png;base64,/)
    expect(b.chapters.map((c) => c.title)).toEqual(['الفصل الأول', 'الفصل الثاني'])
    const one = b.chapters[0].html
    expect(one).toContain('أبحرت السفينة عند الفجر.')
    expect(one).toMatch(/<img src="data:image\/png;base64,/)
    expect(one).not.toMatch(/script|onclick|style|<h1/)
    // the empty <span/> must not swallow the paragraph after it
    expect(one).toMatch(/<span id="p1"><\/span><p>|<span><\/span><p>/)
  })

  it('treats a right-to-left spine as Arabic when the language is missing', async () => {
    const b = await parseEpub(await epub({ lang: '' }), 'ملف')
    expect(b.lang).toBe('ar')
  })

  it('refuses books with DRM', async () => {
    await expect(parseEpub(await epub({ drm: true }), 'ملف')).rejects.toThrow('DRM')
  })

  it('refuses files that are not EPUBs', async () => {
    await expect(parseEpub(new TextEncoder().encode('not a zip'), 'ملف')).rejects.toThrow('EPUB')
  })

  it('resolves paths inside the zip', () => {
    expect(resolvePath('OEBPS/text/', '../images/a%20b.png#x')).toBe('OEBPS/images/a b.png')
    expect(resolvePath('', './c.xhtml')).toBe('c.xhtml')
  })
})
