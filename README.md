# Safha (صفحة)

A book reader for the phone, in Arabic. It opens with a small shelf of free classical Arabic books, and lets you add your own EPUB, PDF or Markdown file and read it page by page, like an e-reader.

No account is needed: books you add, your place in each book, your highlights and bookmarks stay in your browser (IndexedDB and localStorage). It installs on the home screen like an app and, after one visit, works without a connection.

## What it does

- **Samples**: the first chapters of a book that is sold, free to read; its last page, its contents and the library lead to the full book in the shop. The first is *أساسيات الاستثمار* (chapters 1 and 2 of 6), at `/safha/read/investing`.
- **Library**: the samples, the free books, the books you added, and a "continue reading" band for the last book you opened. A circle on the corner of each cover fills as the book is read, and is a tick once it is finished. A second tab lists every highlight across books. The bin under a book deletes it, after asking: an added book waits under "المحذوفة مؤخرًا" for 30 days, where it can be put back with its place and highlights or erased at once; a free book only leaves the shelf, and "أعد الكتب المجانية المحذوفة" puts it back as it was.
- **Libraries**: the "المكتبات" tab groups books like the collections of an e-reader. Some are ready-made (Arabic poetry, wisdom, money); you can make your own from any of the books, rename it, change its books and delete it (the books stay). From a library, a free book that is not on the home page is added to it with a tap.
- **Reader**: real pages (CSS columns), turned by a tap on the page edge, a swipe, or the arrow keys, the Arabic way (the next page is to the left). Two pages side by side on a wide screen. A scroll mode is in the text settings.
- **Text settings**: a short sheet that keeps the page in view and changes it as you tap: size, three Arabic typefaces (Noto Naskh, Amiri, IBM Plex Sans Arabic), paper colour (white, ivory, grey, black). Line spacing, margins, page turns or scrolling and justification are under "المزيد", or a drag up on the sheet.
- **Your place**: saved as a character offset in the chapter, not a page number, so it holds when you change the size or turn the phone.
- **Highlights and bookmarks**: select text to highlight it in one of four colours or copy it; the ribbon marks a page. Both are listed in the contents sheet. Removing a highlight, a bookmark or a book can be undone from the message that follows; deleting a book asks first. When a free book is edited, they stay on their words.
- **Notes and quotes**: write a note on selected text or on a highlight; it shows with it in the lists. Any selected text or highlight can be shared or saved as a picture in the colours of the book's cover.
- **Reading goal**: minutes a day, set in the library once something has been read, with the last seven days and the days in a row it was reached.
- **Listening**: "استمع" in the reader's bar reads the book aloud from the page on screen with the device's own voice, marks the sentence, turns the pages and goes on into the next chapter. It needs a voice for the book's language on the device, and stops when the screen is locked.
- **An account, if you want one**: carries your place, highlights and notes, bookmarks, libraries and reading goal to your other devices. Shared with Zubda. Set-up is in [docs/ACCOUNTS.md](docs/ACCOUNTS.md).
- **Feedback**: "رأيك يهمنا" at the end of the library, and "أبلغ عن مشكلة" on the error screen, email a message to the developer through the Worker in the repo `Nxt.UI` (`feedback-worker`). It says what goes with it before it is sent; an unsent message stays in the browser.
- **Where you are**: the corner shows the page in the chapter, the time left in the chapter, or the page in the whole book (tap to switch), and the percentage read. The book's pages are counted in the background for the screen and settings in use, and counted again when they change.
- **Verse**: classical poetry is set in two halves (sadr and ajuz), side by side when the page is wide enough.
- **Installed and offline**: a Progressive Web App. Chrome and Edge (Android or a computer) install it from the library's "ثبّت" once something has been read, or from the browser's menu; on an iPhone or iPad the library explains Share → "إضافة إلى الشاشة الرئيسية". It then opens full screen, with the status bar in the paper's colour while reading. A service worker keeps the app, the free books and the fonts' Arabic and Latin letters and what reads a PDF (about 4 MB before compression), so everything opens offline. A new version downloads in the background; the library offers "حدّث", or it applies the next time the app opens. On an iPhone the home-screen app has its own storage, apart from Safari's, so the hint comes on the first visit.

## Adding a book

A file you added before opens the book it made, not a second copy.

- **EPUB** (without DRM): chapters follow the book's spine, pictures are kept (up to a size budget), and the reader's own styles replace the book's.
- **Markdown** (`.md`, `.markdown`, `.txt`): `# Title` and `## Chapter` headings, optional front matter (`title`, `author`, `lang`). Verse goes in a fenced block marked `poem` (or `شعر`), one line per verse, halves split by ` ... `:

  ````markdown
  ```poem
  قفا نبكِ من ذكرى حبيبٍ ومنزلِ ... بسِقطِ اللوى بين الدَّخولِ فحَوْملِ
  ```
  ````

- **PDF**: shown by its own pages, as they are (PDF.js), because the text inside Arabic PDFs often comes out in the wrong order, and scanned books have none. Two fingers or the bar's buttons make a page larger; the paper colour tints or darkens it; the file's contents list, a page number and bookmarks lead to a page; a wide screen shows two. The direction follows the text of the first pages (Arabic for a scan) and can be changed. A long press on a word (or a drag with a mouse) selects words to highlight in a colour, with a note, unless the page is a scan; the lists show each highlight as a picture of its place on the page. Copying and sharing a quote are offered when the file names its letters right, as some Arabic files do not. The text's size and face and reading aloud are for EPUB and Markdown books only. Files with a password are refused.

## The free books

`src/books/`: one Markdown file per book, listed in `src/books/seeds.ts` (title, author, cover colours, blurb). **The current texts are short selections typed for development and must be checked against reliable editions** (for example Arabic Wikisource or Hindawi's free editions) before release, or replaced with the full texts. The samples are the exception: they are the owner's own books, their pictures are in `src/books/<id>/`, and only their free chapters may be here, because this repository is public. The shop's address is `SHOP` in `seeds.ts`. To add a book, type `/publish-book <file>` in Claude Code, which prepares it, shows it and asks before publishing; or by hand: drop a `.md` file there, add its entry to `SEEDS` and to a library in `libraries.ts`, and run `node scripts/check-book.mjs <id>`. To change a published book, type `/edit-book <book and change>`.

## Commands

```bash
npm install
```

```bash
npm run dev
```

| Script | What it does |
| --- | --- |
| `npm run dev` | dev server |
| `npm run build` | type-check (`tsc -b`) and production build |
| `npm run lint` | oxlint |
| `npm test` | vitest: Arabic number formatting, reading rules, the PDF reader's rules, finding the words on a PDF's page, how highlights follow an edited book, the Markdown and EPUB importers, the seed books |
| `npm run test:e2e` | Playwright smoke tests against a production build under `/safha/` (`npx playwright install chromium` first) |

`node scripts/icons.mjs` redraws the home-screen icons in `public/` and the logo in the library from `design/logo.jpg`, and `node scripts/share.mjs` the picture shown for a link to a sample.

## Deploying

`.github/workflows/deploy.yml` lints, tests, builds and publishes to GitHub Pages on every push to `main`. Turn it on once in the repository: **Settings → Pages → Build and deployment → Source: GitHub Actions**. The site is served at `https://<owner>.github.io/safha/`. Installed apps pick up each deploy by themselves (the service worker, `sw.js`, is rebuilt with every build).

## Stack

Vite, React 19, TypeScript, react-router, marked (Markdown), JSZip (EPUB), PDF.js (PDF), DOMPurify (every imported book is sanitised), fonts self-hosted with `@fontsource`, `vite-plugin-pwa` (Workbox) for the manifest and the service worker.
