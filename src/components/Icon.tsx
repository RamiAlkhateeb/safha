// Line icons, drawn at 24×24 with the current text colour. Arrows that mean "back" or "next" point the Arabic way.
const PATHS = {
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  // back to the library: in a right-to-left app it points right
  back: 'M9 5l7 7-7 7',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  type: 'M3 19l5-13 5 13M4.8 14.5h6.4M15 19l3.5-9 3.5 9M16.1 16h4.8',
  bookmark: 'M6 3h12v18l-6-4.5L6 21z',
  // previous chapter (to the right) and next chapter (to the left)
  prevChapter: 'M6 6l6 6-6 6M16 6v12',
  nextChapter: 'M18 6l-6 6 6 6M8 6v12',
  book: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM12 7v6M9 10h6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  copy: 'M9 9h10v12H9zM5 15H4V3h12v1',
  // opens something below it; turned over (CSS) once open
  chevron: 'M6 9l6 6 6-6',
  // the share button of an iPhone or iPad: a box with an arrow out of its top
  share: 'M12 3v12M8 7l4-4 4 4M8 10H6v11h12V10h-2',
} as const

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
