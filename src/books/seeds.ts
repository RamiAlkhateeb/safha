// The free books that come with the app, as the library lists them; each one's text is a Markdown file beside this one
// (format in src/import/markdown.ts). To add a book: write <id>.md and add a line here. Only data here: the build reads
// this list too (vite.config.ts), to give every book an address of its own.
//
// Three kinds:
// - A sample (`sample`): the first chapters of a book that is sold. This repository is public, so ONLY the free chapters
//   may ever be in it: never the text of the others.
// - Whole books of our own, free to read and to take away (`download`): the PDF is public/books/<id>.pdf.
// - A whole free book. One whose text is a selection, or was not checked against a reliable edition, has `excerpt: true`.
//
// They are in the libraries (libraries.ts); none is on the home page until the reader adds it (Prefs.home).
import type { BookMeta } from '../domain/types.ts'

/** Where the full books are sold. Once a book has a product page of its own, give its sample that address instead */
export const SHOP = 'https://payhip.com/ramialkhateeb'

export const SEEDS: readonly BookMeta[] = [
  // zubda's short books: simple introductions written by the owner, each 30 to 40 printed pages
  {
    id: 'start-investing',
    title: 'ابدأ الاستثمار',
    author: 'رامي الخطيب',
    lang: 'ar',
    source: 'seed',
    colors: ['#293681', '#d0e7e6'],
    cover: 'covers/start-investing.webp',
    blurb: 'من المال في الدرج إلى خطة استثمار في صفحة واحدة.',
    download: true,
  },
  {
    id: 'accounting-basics',
    title: 'المحاسبة ببساطة',
    author: 'رامي الخطيب',
    lang: 'ar',
    source: 'seed',
    colors: ['#1d5570', '#dceff6'],
    cover: 'covers/accounting-basics.webp',
    blurb: 'اقرأ القوائم المالية وأعدّها بنفسك مع بقالة صغيرة.',
    download: true,
  },
  {
    id: 'behind-the-numbers',
    title: 'ما وراء الأرقام',
    author: 'رامي الخطيب',
    lang: 'ar',
    source: 'seed',
    colors: ['#6b2338', '#f8e1e6'],
    cover: 'covers/behind-the-numbers.webp',
    blurb: 'كيف يُحسب الربح والذمم والمخزون، ولماذا.',
    download: true,
  },
  {
    id: 'money-and-time',
    title: 'المال والوقت',
    author: 'رامي الخطيب',
    lang: 'ar',
    source: 'seed',
    colors: ['#1f5b4f', '#ddf0e4'],
    cover: 'covers/money-and-time.webp',
    blurb: 'القروض والسندات والتقاعد، بفكرة واحدة.',
    sample: {
      free: 'الفصل الأول',
      rest: [
        'الفصل الثاني: القروض ومبلغ التقاعد',
        'الفصل الثالث: النظام المالي والأذونات',
        'الفصل الرابع: السندات ذات الكوبون ومخاطر الائتمان',
        'الفصل الخامس: البدء المبكر وخطط العمل',
        'الفصل السادس: الضريبة وكم تدّخر',
        'الفصل السابع: مزيج متغير، وكيف يدوم المال',
      ],
      shop: SHOP,
    },
  },
  {
    id: 'stocks-and-companies',
    title: 'الأسهم والشركات',
    author: 'رامي الخطيب',
    lang: 'ar',
    source: 'seed',
    colors: ['#7a3b1d', '#fbe9d7'],
    cover: 'covers/stocks-and-companies.webp',
    blurb: 'كيف تقرأ شركة، وكيف تعمل السوق.',
    sample: {
      free: 'الفصل الأول',
      rest: [
        'الفصل الثاني: نسبة السعر إلى الربح والتوزيعات',
        'الفصل الثالث: الديون والسعر والقيمة',
        'الفصل الرابع: الأسهم بوصفها حقوقًا، وقيمتها',
        'الفصل الخامس: المضاعفات والتدفقات النقدية المخصومة',
        'الفصل السادس: افتراضات النمو ووعود التقاعد',
        'الفصل السابع: الأسواق والأسعار والأوامر',
        'الفصل الثامن: منصات التداول والهامش والبيع على المكشوف',
        'الفصل التاسع: المشتقات والبدائل',
      ],
      shop: SHOP,
    },
  },
  {
    id: 'risk-and-portfolios',
    title: 'المخاطرة والمحافظ',
    author: 'رامي الخطيب',
    lang: 'ar',
    source: 'seed',
    colors: ['#4b2e6b', '#ede3f6'],
    cover: 'covers/risk-and-portfolios.webp',
    blurb: 'كيف تقيس العائد والمخاطرة، وتبني مزيجك.',
    sample: {
      free: 'الفصل الأول',
      rest: [
        'الفصل الثاني: التقلب والسجل التاريخي',
        'الفصل الثالث: الارتباط والمخاطرة القابلة للإزالة',
        'الفصل الرابع: أفضل مزيج لك',
        'الفصل الخامس: محفظة السوق وبيتا',
        'الفصل السادس: اختبار النموذج، وعوامل أكثر',
        'الفصل السابع: ألفا والحظ والمهارة',
        'الفصل الثامن: المقارنة المنصفة وكفاءة الأسواق',
      ],
      shop: SHOP,
    },
  },
]
