import { useEffect, type RefObject } from 'react'

/** The phone's status bar takes the paper's colour (--pg in reader.css) while a book is open */
export function usePaperColor(inside: RefObject<Element | null>, paper: string, missing = false) {
  useEffect(() => {
    const page = inside.current?.closest('.reader')
    if (!page) return
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    meta.content = getComputedStyle(page).getPropertyValue('--pg').trim()
    // the first theme-color that applies wins over the library's two (index.html)
    document.head.prepend(meta)
    return () => meta.remove()
  }, [inside, paper, missing])
}
