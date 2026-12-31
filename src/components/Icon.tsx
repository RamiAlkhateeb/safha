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
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 4-6 8-6s8 2 8 6',
  read: 'M12 7c-2-2-5-2-8-2v13c3 0 6 0 8 2 2-2 5-2 8-2V5c-3 0-6 0-8 2zM12 7v13',
  note: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  picture: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9h.01',
  listen: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H4zM17 14h3v6h-3z',
  play: 'M8 5l11 7-11 7z',
  pause: 'M8 5v14M16 5v14',
  // the sentence before (to the right) and after (to the left)
  before: 'M6 6l6 6-6 6M12 6l6 6-6 6',
  after: 'M18 6l-6 6 6 6M12 6l-6 6 6 6',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  warning: 'M12 4L2.5 20h19zM12 10v4M12 17h.01',
  idea: 'M15 14c.2-1 .7-1.700 1.500-2.500 1-.9 1.500-2.200 1.500-3.500A6 6 0 0 0 6 8c0 1 .2 2.200 1.500 3.500.7.7 1.300 1.500 1.500 2.500M9 18h6M10 21.500h4',
  paper: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6',
  zoomIn: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20M7.500 10.500h6M10.500 7.500v6',
  zoomOut: 'M10.5 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zM15.500 15.500L20 20M7.500 10.500h6',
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
