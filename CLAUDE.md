# Safha (صفحة): working conventions

A phone-first book reader, Arabic only. Vite + React 19 + TypeScript. No accounts, no backend: everything stays in the browser.

## Commands
- `npm run dev`, `npm run build` (`tsc -b && vite build`), `npm run lint` (oxlint), `npm test` (vitest, `tests/`), `npm run test:e2e` (Playwright, `e2e/`, against a production build under `/safha/`; pass `--trace off` unless debugging).
- `node scripts/icons.mjs` redraws the home-screen icons in `public/` (after the logo or the accent changes).

## Product rules
- **Arabic only.** Every string on screen is Arabic, written directly in the components (no i18n layer). `<html lang="ar" dir="rtl">`. Use logical CSS properties (`inline-start`, `margin-inline`, …), never left/right, except where a page turn is physically left or right.
- A book's own direction comes from its language (`dirOf` in `src/domain/text.ts`): an English EPUB reads left to right inside the Arabic app, and its page turns follow it.
- Numbers on screen are Arabic-Indic digits with Arabic number agreement: use `num`, `percent`, `counted`, `duration`, `pageOf` from `src/domain/format.ts`.
- Pages turn the Arabic way: in an RTL book the next page is to the left, the left edge and ← go forward.
- The reader's styles replace the book's: imported HTML keeps structure only (no inline styles, no classes but `poem`, `bayt`, `sadr`, `ajuz`).
- Every imported book goes through `sanitize()` (`src/import/sanitize.ts`, DOMPurify). Never put book HTML in the page any other way.
- A reading position is a **character offset in the chapter** (`Position.off`), never a page number, so it survives size, font and screen changes. Highlights and bookmarks are offsets too. Offsets count `textContent` of the chapter (the chapter heading `.chap` added by the reader comes first and is skipped).
- Free books are public-domain Arabic texts. The files in `src/books/` are development selections until checked against reliable editions; keep `excerpt: true` on them until then.
- Any book can be deleted from the library, with Undo. An added book asks first (`DeleteSheet`), then is marked (`BookMeta.deleted`, `deleteUpload`) and listed under "المحذوفة مؤخرًا" with its place and marks kept; after 30 days, or when asked there, it is erased with them (`eraseUpload`, `forgetBook`). A free book is part of the app, so it is only hidden (`Prefs.hidden`, `hideSeed`), keeps its place and marks, and can be put back at any time. Nothing may assume there is always a book to show.
- A file added again opens the book it made before (`sameUpload`: same title, author and text), and brings it back if it was deleted.
- Failing is not being empty: when added books can't be read the library says so (`useUploads().status`), and a screen that can't load shows the router's Arabic error screen (`Failed` in `src/app/App.tsx`). Don't turn a failed read into an empty list or a missing book.
- Leaving a book goes back in the browser's history to the library, not to a new copy of it (`leave` in `ReaderPage`), so Back in the library never reopens the book.
- PDF, MOBI, AZW and KFX are refused with an Arabic explanation (`src/import/index.ts`).
- **Installable and offline** (`vite-plugin-pwa` in `vite.config.ts`, registered by `src/state/pwa.ts`). The service worker precaches every built file, so anything the app needs must go through the build (imported, or in `public/`). A new version waits for the library's "حدّث" or the next launch, never skips waiting on its own: an open page would ask for files the new version no longer has. Nothing about updates or installing is shown in the reader. No service worker in dev.

## Layout
| Folder | What lives there | May import |
| --- | --- | --- |
| `src/domain/` | pure rules: types, formatting, reading settings and time left, cover colours. No React, no browser storage | `domain` |
| `src/import/` | file → book: Markdown (`marked`, verse fences), EPUB (`JSZip`), sanitising | `domain` |
| `src/books/` | the free books (`catalog.ts` + one `.md` each) | `domain` |
| `src/state/` | persisted stores (`createPersistedStore`, localStorage keys `safha:*:v1`), the IndexedDB library of added books, the book loader, toasts, the service worker and install prompt (`pwa.ts`) | `domain`, `import`, `books` |
| `src/components/` | shared UI: `Sheet` (modal dialog; Tab stays inside it), `Cover`, `Icon`, `Logo`, `Toaster` | `domain`, `state` |
| `src/library/` | the library screen and the add-a-book sheet | everything above |
| `src/reader/` | the reader: `engine.ts` (`Paginator`, columns, offsets, marks), `ReaderPage`, its sheets | everything above |
| `src/app/` | router | anything |

`library/` and `reader/` don't import each other.

## Storage
- localStorage, only through `createPersistedStore` (`src/state/persisted.ts`): it re-reads before each update and syncs across tabs. Keys: `safha:settings:v1`, `safha:positions:v1`, `safha:highlights:v1`, `safha:bookmarks:v1`, `safha:prefs:v1`. Bump the version if a shape changes incompatibly.
- Added books: IndexedDB database `safha`, stores `meta` and `content` (`src/state/library.ts`).
- The service worker's Cache Storage (Workbox's precache, and `safha-fonts` for font letters not precached) holds only the app's own files; added books and reading data stay in IndexedDB and localStorage.

## Design
- Colours and fonts only from `src/styles/tokens.css`. Fonts are self-hosted with `@fontsource` (Plex Sans Arabic for the interface; Noto Naskh, Amiri or Plex for the text; Literata for Latin text). Nothing loads from a CDN.
- Paper themes (`white`, `ivory`, `grey`, `black`) are classes on the reader; the library follows the system light / dark setting. The status bar (`theme-color`) follows too: the library's `--bg`, put in index.html at build time from tokens.css, and the paper's `--pg` while a book is open.
- The reader is quiet: no bars until the middle of the page is tapped; hidden bars are `inert`.
- Check new screens at 390×844 and 320 wide, in light and dark, and on a laptop (two-page spread at ≥760px wide in landscape).
