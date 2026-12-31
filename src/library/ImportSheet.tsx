// Add a book: choose or drop an EPUB, PDF or Markdown file. It is parsed in the browser (src/import/), saved in IndexedDB
// and opened. A file that was added before opens the book it made. Nothing is uploaded.
import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { restoreUpload, sameUpload, saveUpload } from '../state/library'
import { prefsStore } from '../state/reading'
import { toast } from '../state/toast'

export function ImportSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  async function add(file: File) {
    setError(null)
    setBusy(file.name)
    try {
      const { importFile, ImportError } = await import('../import/index')
      try {
        const book = await importFile(file)
        let id = book.id
        try {
          const same = await sameUpload(book)
          if (same) {
            id = same.id
            if (same.deleted != null) await restoreUpload(id)
            toast(same.deleted == null ? 'هذا الكتاب في مكتبتك من قبل' : 'عاد الكتاب من المحذوفة، بمكانك وتمييزاتك فيه', 4200)
          } else await saveUpload(book)
        } catch {
          throw new ImportError('تعذّر حفظ الكتاب: مساحة التخزين في المتصفح ممتلئة أو محجوبة.')
        }
        prefsStore.update((p) => ({ ...p, last: id }))
        onClose()
        navigate(`/read/${id}`)
      } catch (e) {
        setError(e instanceof ImportError ? e.message : 'تعذّر فتح هذا الملف.')
      }
    } catch {
      setError('تعذّر تحميل أدوات القراءة. تحقّق من الاتصال وحاول مرة أخرى.')
    } finally {
      setBusy(null)
      if (input.current) input.current.value = ''
    }
  }

  async function trySample() {
    const text = (await import('./sample.md?raw')).default
    await add(new File([text], 'عادات-صغيرة-للقراءة.md', { type: 'text/markdown' }))
  }

  return (
    <Sheet title="أضف كتابًا" onClose={onClose}>
      <label
        className={`drop${over ? ' over' : ''}`}
        onDragEnter={(e) => (e.preventDefault(), setOver(true))}
        onDragOver={(e) => (e.preventDefault(), setOver(true))}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          const f = e.dataTransfer.files[0]
          if (f) void add(f)
        }}
      >
        <Icon name="book" size={34} />
        <b>اختر ملف EPUB أو PDF أو Markdown</b>
        <span>أو اسحبه وأفلته هنا · ‎.epub ‎.pdf ‎.md ‎.txt</span>
        <input
          ref={input}
          type="file"
          accept=".epub,.pdf,application/pdf,.md,.markdown,.txt,application/epub+zip,text/markdown,text/plain"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void add(f)
          }}
        />
      </label>
      <button type="button" className="btn" onClick={trySample} disabled={!!busy}>
        جرّب ملف Markdown تجريبيًّا
      </button>
      {busy && (
        <p className="busy" role="status">
          جارٍ تحويل «{busy}» إلى كتاب…
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <p className="fine">
        يُفتح الكتاب ويُحفظ في هذا المتصفح فقط، ولا يُرفع إلى أي خادم. لا يمكن فتح الكتب المحمية (DRM) مثل ملفات كندل وكثير من
        كتب المتاجر. تحلّ خطوط القارئ وألوانه محلّ تنسيق الكتاب، إلا ملفات PDF فتظهر بصفحاتها كما هي. ولا يُشغَّل أي برنامج داخل الملف.
      </p>
    </Sheet>
  )
}
