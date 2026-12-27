// Every book's HTML passes through here before it reaches the page: seed books, Markdown and EPUB files alike.
// A book file can carry scripts, event handlers, styles, forms and remote links; none of that survives. The reader's
// own fonts and paper colours replace the publisher's styling, so `style` and `class` go too, apart from the few
// classes the app itself writes (verse layout, see markdown.ts).
import DOMPurify from 'dompurify'

const TAGS = [
  'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'em', 'i', 'strong', 'b', 'u', 's', 'blockquote', 'ul', 'ol', 'li', 'br',
  'hr', 'img', 'figure', 'figcaption', 'table', 'thead', 'tbody', 'tr', 'td', 'th', 'sup', 'sub', 'span', 'div', 'a',
  'pre', 'code', 'section', 'small', 'cite', 'q', 'abbr', 'dfn', 'aside', 'article', 'header', 'footer', 'del', 'ins',
  'mark',
]
const ATTRS = ['src', 'alt', 'colspan', 'rowspan', 'lang', 'dir', 'title', 'class']
/** Attributes that never hold an address: without this DOMPurify checks them against ALLOWED_URI_REGEXP and drops them */
const NOT_ADDRESSES = ['colspan', 'rowspan', 'lang', 'dir']
/** Classes the app writes itself; any other class is dropped */
export const APP_CLASSES = new Set(['poem', 'bayt', 'sadr', 'ajuz'])

let hooked = false
function hook() {
  if (hooked) return
  hooked = true
  DOMPurify.addHook('uponSanitizeAttribute', (_node, data) => {
    if (data.attrName !== 'class') return
    const kept = data.attrValue.split(/\s+/).filter((c) => APP_CLASSES.has(c))
    if (kept.length) data.attrValue = kept.join(' ')
    else data.keepAttr = false
  })
}

export function clean(html: string): string {
  hook()
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: TAGS,
    ALLOWED_ATTR: ATTRS,
    ADD_URI_SAFE_ATTR: NOT_ADDRESSES,
    // Pictures only as data: URLs (inlined from the EPUB); links lose their address, so nothing leaves the app
    ALLOWED_URI_REGEXP: /^data:image\/(png|jpe?g|gif|webp);/i,
  })
}
