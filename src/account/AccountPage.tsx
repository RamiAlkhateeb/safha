// The account: whose it is, whether this device is up to date with it, its name, email and password, signing out, and
// deleting it.
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Sheet } from '../components/Sheet'
import { DELETE_WORD, cleanPerson, deleteConfirmed, isEmail, type AuthError } from '../domain/auth'
import { changeEmail, changeName, deleteAccount, signOut, useAuth, type User } from '../state/auth'
import { forgetAccount, syncNow, useSyncStatus, type SyncStatus } from '../state/sync'
import { toast } from '../state/toast'
import { ERRORS } from './messages'
import { Field, Screen } from './parts'

const STATUS: Record<SyncStatus, string> = {
  off: '',
  syncing: 'جارٍ الحفظ في حسابك…',
  synced: 'كل شيء محفوظ في حسابك.',
  offline: 'لا يوجد اتصال. يُحفظ في حسابك حين يعود.',
  failed: 'تعذّر الحفظ في حسابك. نحاول مرة أخرى بعد قليل، وما قرأته محفوظ على هذا الجهاز.',
}

export function AccountPage() {
  const { status, user } = useAuth()
  const sync = useSyncStatus()
  const navigate = useNavigate()
  const [sheet, setSheet] = useState<'name' | 'email' | 'delete' | null>(null)
  const [leaving, setLeaving] = useState(false)
  if (status === 'loading') return <Screen title="الحساب">{null}</Screen>
  if (!user) return leaving ? null : <Navigate to="/login" replace />
  const close = () => setSheet(null)

  const out = async () => {
    setLeaving(true)
    await syncNow()
    await signOut()
    void navigate('/', { replace: true })
    toast('خرجت من حسابك، وبقي ما قرأته على هذا الجهاز', 4200)
  }
  return (
    <Screen title="الحساب">
      <p className="shelf-note" role="status">
        {STATUS[sync]}
      </p>
      <dl className="facts">
        <div>
          <dt>الاسم</dt>
          <dd dir="auto">{user.name || '—'}</dd>
          <button type="button" className="link-btn" onClick={() => setSheet('name')} aria-label="غيّر الاسم">
            غيّر
          </button>
        </div>
        <div>
          <dt>البريد الإلكتروني</dt>
          <dd>
            <bdi>{user.email}</bdi>
          </dd>
          <button type="button" className="link-btn" onClick={() => setSheet('email')} aria-label="غيّر البريد">
            غيّر
          </button>
        </div>
        <div>
          <dt>كلمة المرور</dt>
          <dd aria-hidden="true">••••••••</dd>
          <Link className="link-btn text" to="/new-password" state={{ from: 'account' }} aria-label="غيّر كلمة المرور">
            غيّر
          </Link>
        </div>
      </dl>
      <p className="fine">
        الكتب التي أضفتها، وموضعك وتمييزاتك فيها، وإعدادات النص تبقى على هذا الجهاز وحده. <Link to="/privacy">الخصوصية</Link>
      </p>
      <button type="button" className="btn" onClick={out} disabled={leaving}>
        سجّل الخروج
      </button>
      <button type="button" className="link-btn danger" onClick={() => setSheet('delete')}>
        احذف الحساب
      </button>
      {sheet === 'name' && <NameSheet user={user} onClose={close} />}
      {sheet === 'email' && <EmailSheet user={user} onClose={close} />}
      {sheet === 'delete' && (
        <RemoveSheet
          onLeave={() => setLeaving(true)}
          onClose={() => {
            setLeaving(false)
            close()
          }}
        />
      )}
    </Screen>
  )
}

function NameSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const [name, setName] = useState(user.name)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!cleanPerson(name)) return setError('أدخل اسمك.')
    setBusy(true)
    const res = await changeName(cleanPerson(name))
    setBusy(false)
    if (res.ok) onClose()
    else setError(ERRORS[res.error])
  }
  return (
    <Sheet title="الاسم" onClose={onClose}>
      <form onSubmit={save} noValidate>
        <Field id="new-name" label="الاسم" type="text" autoComplete="name" dir="auto" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} error={error} />
        <button type="submit" className="btn solid" disabled={busy}>
          احفظ
        </button>
      </form>
    </Sheet>
  )
}

function EmailSheet({ user, onClose }: { user: User; onClose: () => void }) {
  const [email, setEmail] = useState(user.email)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  const [sent, setSent] = useState(false)
  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!isEmail(email)) return setError('email')
    if (email.trim() === user.email) return onClose()
    setBusy(true)
    const res = await changeEmail(email)
    setBusy(false)
    if (res.ok) setSent(true)
    else setError(res.error)
  }
  return (
    <Sheet title="البريد الإلكتروني" onClose={onClose}>
      {sent ? (
        <p role="status">
          أرسلنا رابطًا إلى <bdi>{email.trim()}</bdi>. يتغيّر بريدك، هنا وفي زبدة، حين تفتحه. وقد تصل رسالة إلى بريدك الحالي أيضًا لتوافق.
        </p>
      ) : (
        <form onSubmit={save} noValidate>
          <Field id="new-email" label="البريد الجديد" type="email" inputMode="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} error={error ? ERRORS[error] : undefined} />
          <button type="submit" className="btn solid" disabled={busy}>
            احفظ
          </button>
        </form>
      )}
    </Sheet>
  )
}

function RemoveSheet({ onLeave, onClose }: { onLeave: () => void; onClose: () => void }) {
  const navigate = useNavigate()
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  const remove = async (e: FormEvent) => {
    e.preventDefault()
    if (!deleteConfirmed(typed)) return
    setBusy(true)
    onLeave()
    const res = await deleteAccount()
    if (!res.ok) {
      setBusy(false)
      return setError(res.error)
    }
    forgetAccount()
    void navigate('/', { replace: true })
    toast('حُذف حسابك')
  }
  return (
    <Sheet title="حذف الحساب؟" onClose={onClose}>
      <p className="ask">
        <b>يُحذف حسابك في زبدة أيضًا، ومعه تقدّمك في دروسها</b>، لأن الحساب واحد. ولا يمكن التراجع عن هذا.
      </p>
      <p className="ask">أما ما قرأته هنا فيبقى على هذا الجهاز.</p>
      <form onSubmit={remove} noValidate>
        <Field id="word" label={`اكتب «${DELETE_WORD}» للتأكيد`} type="text" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} error={error ? ERRORS[error] : undefined} />
        <button type="submit" className="btn danger" disabled={busy || !deleteConfirmed(typed)}>
          احذف الحساب نهائيًّا
        </button>
      </form>
      <button type="button" className="btn" onClick={onClose}>
        إلغاء
      </button>
    </Sheet>
  )
}
