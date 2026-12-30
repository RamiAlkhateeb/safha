// Makes a library, or changes one: its name, and which books are in it. Every book can be chosen, also a free one that is
// not on the home page.
import { useState, type FormEvent } from 'react'
import { SEEDS } from '../books/catalog'
import { Cover } from '../components/Cover'
import { Sheet } from '../components/Sheet'
import { NAME_MAX, choose, cleanName, type Library } from '../domain/libraries'
import { useUploads } from '../state/library'
import { librariesStore, newId } from '../state/reading'

export function LibrarySheet({ library, onSaved, onClose }: { library?: Library; onSaved?: (id: string) => void; onClose: () => void }) {
  const { books: uploads } = useUploads()
  const all = [...uploads, ...SEEDS]
  const [name, setName] = useState(library?.name ?? '')
  const [chosen, setChosen] = useState<string[]>(library?.books ?? [])
  const [unnamed, setUnnamed] = useState(false)

  const save = (e: FormEvent) => {
    e.preventDefault()
    const called = cleanName(name)
    if (!called) return setUnnamed(true)
    const id = library?.id ?? newId('l')
    const shown = all.map((b) => b.id)
    const next = (before: readonly string[]) => choose(before, shown, chosen)
    librariesStore.update((list) =>
      library ? list.map((l) => (l.id === id ? { ...l, name: called, books: next(l.books) } : l)) : [{ id, name: called, books: next([]) }, ...list],
    )
    onClose()
    onSaved?.(id)
  }

  return (
    <Sheet title={library ? 'تعديل المكتبة' : 'مكتبة جديدة'} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <label className="field">
          اسم المكتبة
          <input
            type="text"
            dir="auto"
            value={name}
            maxLength={NAME_MAX}
            autoComplete="off"
            aria-invalid={unnamed}
            aria-describedby={unnamed ? 'unnamed' : undefined}
            onChange={(e) => {
              setName(e.target.value)
              setUnnamed(false)
            }}
          />
        </label>
        {unnamed && (
          <p className="error" id="unnamed" role="alert">
            اكتب اسمًا للمكتبة.
          </p>
        )}
        <fieldset className="pick">
          <legend>كتبها</legend>
          {all.map((b) => (
            <label key={b.id}>
              <input
                type="checkbox"
                checked={chosen.includes(b.id)}
                onChange={(e) => setChosen((c) => (e.target.checked ? [...c, b.id] : c.filter((id) => id !== b.id)))}
              />
              <Cover book={b} />
              <span>
                <b dir="auto">{b.title}</b>
                <small dir="auto">{b.author}</small>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="sheet-foot">
          <button type="submit" className="btn solid">
            {library ? 'احفظ' : 'أنشئ المكتبة'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
