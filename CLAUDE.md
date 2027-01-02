# Safha (صفحة): working conventions

A phone-first book reader, Arabic only. Vite + React 19 + TypeScript. Everything works without an account and stays in the browser; an optional account (Supabase, `docs/ACCOUNTS.md`) carries it to other devices.

## Commands
- `npm run dev`, `npm run build` (`tsc -b && vite build`), `npm run lint` (oxlint), `npm test` (vitest, `tests/`), `npm run test:e2e` (Playwright, `e2e/`, against a production build under `/safha/`; pass `--trace off` unless debugging).
- `node scripts/icons.mjs` cuts the logo (`src/components/logo.webp`), the favicon and the home-screen icons (`public/`) out of `design/logo.jpg` (after that picture changes); `node scripts/share.mjs` redraws the picture shown for a link to a sample (`public/share/<id>.png`, after its name, colours or free chapters change).
- `/publish-book <file>` (`.claude/skills/publish-book/`) adds a free book for every reader: only its owner starts it, and nothing is pushed before they say yes to what they saw. `node scripts/check-book.mjs <id>` checks a free book's text, entry and pictures.
- `/edit-book <book and change>` (`.claude/skills/edit-book/`) changes a published one, in the same way. `node scripts/book-changes.mjs <id>` says which words an edit takes out, as a highlight on them leaves the page.

## Product rules
- **Arabic only.** Every string on screen is Arabic, written directly in the components (no i18n layer). `<html lang="ar" dir="rtl">`. Use logical CSS properties (`inline-start`, `margin-inline`, …), never left/right, except where a page turn is physically left or right.
- A book's own direction comes from its language (`dirOf` in `src/domain/text.ts`): an English EPUB reads left to right inside the Arabic app, and its page turns follow it.
- Numbers on screen are Arabic-Indic digits with Arabic number agreement: use `num`, `percent`, `counted`, `duration`, `pageOf` from `src/domain/format.ts`.
- Pages turn the Arabic way: in an RTL book the next page is to the left, the left edge and ← go forward.
- The reader's styles replace the book's: imported HTML keeps structure only (no inline styles, no classes but `poem`, `bayt`, `sadr`, `ajuz`).
- Every imported book goes through `sanitize()` (`src/import/sanitize.ts`, DOMPurify). Never put book HTML in the page any other way.
- A book's pictures are `src/books/<id>/<name>.webp`, written in its Markdown as `<img src="<name>.webp" alt="…">` and put in as `data:` URLs when it is opened (`loadSeedText`), as the sanitiser lets nothing else through.
- A reading position is a **character offset in the chapter** (`Position.off`), never a page number, so it survives size, font and screen changes. Highlights and bookmarks are offsets too. Offsets count `textContent` of the chapter (the chapter heading `.chap` added by the reader comes first and is skipped).
- **Marks follow their words** when a free book is edited: opening it (`followEdits` in `src/reader/follow.ts`, rules in `src/domain/places.ts`) looks for each highlight by its words and the letters around it (`Highlight.near`), and for bookmarks and the place by their first words. A highlight whose words are gone has `e` = `s` (`isLost`): listed, not painted, and never put on other words. Sync takes a mark the app moved as unchanged by the reader (`mergeMarks`), so one deleted elsewhere stays deleted.
- **Samples**: a book that is sold has its first chapters here, free (`sample` in `src/books/seeds.ts`: what is free, the titles of the other chapters, the shop's address). They come first on the shelves and on a first visit's band; the page after the last free chapter, the contents list and the band link to the shop (`BuyLink`). This repository is public: **only the free chapters may ever be in it**, never the text of the others. The first is *أساسيات الاستثمار*, chapters 1 and 2.
- The other free books are public-domain Arabic texts. The files in `src/books/` are development selections until checked against reliable editions; keep `excerpt: true` on them until then.
- Any book can be deleted from the library: it asks first (`DeleteSheet`), and Undo follows. An added book is marked (`BookMeta.deleted`, `deleteUpload`) and listed under "المحذوفة مؤخرًا" with its place and marks kept; after 30 days, or when asked there, it is erased with them (`eraseUpload`, `forgetBook`). A free book is part of the app, so it is only hidden (`Prefs.hidden`, `hideSeed`), keeps its place and marks, and can be put back at any time. Nothing may assume there is always a book to show.
- **Libraries** are named lists of book ids (`Library` in `src/domain/libraries.ts`): the ready-made ones in `src/books/libraries.ts` (free books only), the reader's own in `librariesStore`. They never hold or hide a book: deleting a library leaves its books, and "add to the home page" (`showSeeds`) only brings back a free book that was deleted from it. An added book is always on the home page. A deleted book keeps its place in a library until it is erased (`forgetBook`).
- A file added again opens the book it made before (`sameUpload`: same title, author and text), and brings it back if it was deleted.
- Failing is not being empty: when added books can't be read the library says so (`useUploads().status`), and a screen that can't load shows the router's Arabic error screen (`Failed` in `src/app/App.tsx`). Don't turn a failed read into an empty list or a missing book.
- Leaving a book goes back in the browser's history to the library, not to a new copy of it (`leave` in `ReaderPage`), so Back in the library never reopens the book.
- **Reading aloud** (`src/reader/useSpeech.ts`) uses the browser's speech with voices of the device only (`pickVoice`), never one that sends the text to a server. What is said is cut into short pieces with chapter offsets (`src/domain/speech.ts`); the piece being said is marked with the CSS Custom Highlight API, so the chapter's HTML and its offsets don't change.
- **Reading goal** (`src/domain/goal.ts`): time counts while a book is on screen and was touched in the last 3 minutes, or is read aloud. Days are the reader's local dates, and each keeps the goal it had, so changing the goal does not undo earlier days.
- **Accounts are optional** and shared with Zubda (repo `Courses`): the same project, people and password rules. Without `VITE_SUPABASE_*` there is no account UI and no request. Only the project's URL and publishable key go in the app, never a secret key. Screens call `src/state/auth.ts` only; `src/state/sync.ts` is the only file that reads or writes the table. Deleting the account deletes it in Zubda too: the screen must say so. Nothing here may change Zubda's tables.
- **Sync** (`src/domain/sync.ts`) compares both sides with the copy they last had in common, so deletions follow too, and saves only over the revision it read. Added books, with the place and marks in them (`isAdded`), and the text settings stay on the device.
- **Feedback** (`src/components/Feedback.tsx`, `src/state/feedback.ts`) goes to the Worker `feedback-worker` in the repo `Nxt.UI`, shared by the other apps: same fields, rules and words. The developer's address is a secret of the Worker, never in this repository. Nothing is sent before "إرسال", and everything that goes with it is shown first.
- **A PDF keeps its own pages** (`src/reader/PdfReader.tsx`, which `ReaderPage` opens in its place; PDF.js in `src/import/pdf.ts`, loaded only then). It is a `Book` with `pages`, `toc`, its file in `pdf`, and no chapters. A place in it is its page: `Position.ch` from 0, `off` 0, the one exception to the offset rule. No text settings or reading aloud. The file is only drawn: never add PDF.js's sandbox, which runs scripts in it. `pdfDecoders` in `vite.config.ts` puts its decoders for scans in `pdf/`; the legacy build is used, for older phones.
- **Highlights in a PDF** are places on its page: `Highlight.boxes`, a box to each line as fractions of the page, as the file never changes. Words are put together from where each letter is drawn (`readLetters` in `src/import/pdf.ts`, rules in `src/domain/pdfWords.ts`) and selected by the app (`usePdfSelection`): PDF.js's text layer and the browser's selection take the wrong words in Arabic files. Lists show a picture of the place (`Passage`), drawn from the file, as the words a file names can be wrong; where they are not sound `text` is empty, and copying and sharing are not offered.
- MOBI, AZW and KFX are refused with an Arabic explanation (`src/import/index.ts`).
- **Installable and offline** (`vite-plugin-pwa` in `vite.config.ts`, registered by `src/state/pwa.ts`). The service worker precaches every built file, so anything the app needs must go through the build (imported, or in `public/`). A new version waits for the library's "حدّث" or the next launch, never skips waiting on its own: an open page would ask for files the new version no longer has. Nothing about updates or installing is shown in the reader. No service worker in dev.
- **Every free book has a page of its own** in the build, `read/<id>.html` (`bookPages` in `vite.config.ts`): the app's page with the book's title, line and picture, so its address (`/safha/read/<id>`) can be shared or put in a profile. The service worker leaves these out.

## Layout
| Folder | What lives there | May import |
| --- | --- | --- |
| `src/domain/` | pure rules: types, formatting, reading settings and time left, cover colours. No React, no browser storage | `domain` |
| `src/import/` | file → book: Markdown (`marked`, verse fences), EPUB (`JSZip`), PDF (`pdf.ts`), sanitising | `domain` |
| `src/books/` | the free books: `seeds.ts` (the list, data only, as `vite.config.ts` reads it too), `catalog.ts` (loads a text), `libraries.ts` (the ready-made libraries), one `.md` each | `domain` |
| `src/state/` | persisted stores (`createPersistedStore`, localStorage keys `safha:*:v1`), the IndexedDB library of added books, the book loader, the pictures of PDF highlights for the library (`passages.ts`), toasts, the service worker and install prompt (`pwa.ts`) | `domain`, `import`, `books` |
| `src/components/` | shared UI: `Sheet` (modal dialog; Tab stays inside it), `QuoteSheet` (a quote drawn as a picture, `quoteImage.ts`), `Cover`, `Passage` (a PDF highlight's picture), `BuyLink`, `Icon`, `Logo`, `Toaster` | `domain`, `state` |
| `src/library/` | the library screen (its tab is `?view=`), the page of one library (`/libraries/:id`), and their sheets | everything above |
| `src/reader/` | the reader: `engine.ts` (`Paginator`, columns, offsets, marks), `ReaderPage`, its sheets, `SelectionBar`; `PdfReader`, `pdfPages.ts` (drawn pages and their words), `usePdfSelection` and `PdfSheets` for a PDF | everything above |
| `src/account/` | signing in and up, a new password, the account, terms and privacy | `domain`, `state`, `components` |
| `src/app/` | router | anything |

`library/` and `reader/` don't import each other.

## Storage
- localStorage, only through `createPersistedStore` (`src/state/persisted.ts`): it re-reads before each update and syncs across tabs. Keys: `safha:settings:v1`, `safha:positions:v1`, `safha:highlights:v1`, `safha:bookmarks:v1`, `safha:libraries:v1`, `safha:reading:v1` (goal and time read), `safha:sync:v1` (the copy last in common with the account), `safha:prefs:v1`, `safha:feedback:v1` (a message not sent yet). The Supabase library keeps the sign-in itself, under `safha-auth`. Bump the version if a shape changes incompatibly.
- Added books: IndexedDB database `safha`, stores `meta` and `content` (`src/state/library.ts`).
- The service worker's Cache Storage (Workbox's precache, and `safha-fonts` for font letters not precached) holds only the app's own files; added books and reading data stay in IndexedDB and localStorage.

## Design
- Colours and fonts only from `src/styles/tokens.css`. Fonts are self-hosted with `@fontsource` (Plex Sans Arabic for the interface; Noto Naskh, Amiri or Plex for the text; Literata for Latin text). Nothing loads from a CDN.
- Paper themes (`white`, `ivory`, `grey`, `black`) are classes on the reader; the library follows the system light / dark setting. The status bar (`theme-color`) follows too: the library's `--bg`, put in index.html at build time from tokens.css, and the paper's `--pg` while a book is open.
- The reader is quiet: no bars until the middle of the page is tapped; hidden bars are `inert`.
- Check new screens at 390×844 and 320 wide, in light and dark, and on a laptop (two-page spread at ≥760px wide in landscape).
