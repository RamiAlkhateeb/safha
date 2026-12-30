// Signing in, making an account, and a new password for one: the same steps as in Zubda, whose accounts work here too.
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { cleanPerson, isEmail, passwordOk, type AuthError } from '../domain/auth'
import { changePassword, requestReset, signIn, signUp, useAuth } from '../state/auth'
import { toast } from '../state/toast'
import { ERRORS } from './messages'
import { Field, PasswordRules, Screen } from './parts'

const EMAIL = { type: 'email', inputMode: 'email', autoComplete: 'email', dir: 'ltr' } as const

/** The address typed on the screen before */
const useTypedEmail = () => (useLocation().state as { email?: string } | null)?.email ?? ''

export function LogInPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState(useTypedEmail())
  const [password, setPassword] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  if (auth.status === 'in' && !busy) return <Navigate to="/account" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    setError(null)
    if (!isEmail(email) || !password) return
    setBusy(true)
    const res = await signIn(email, password)
    if (!res.ok) {
      setBusy(false)
      return setError(res.error)
    }
    void navigate('/', { replace: true })
    toast('أهلًا بعودتك')
  }
  return (
    <Screen title="تسجيل الدخول">
      <p className="shelf-note">حسابك في زبدة يعمل هنا أيضًا، بالبريد وكلمة المرور نفسيهما.</p>
      <form onSubmit={submit} noValidate>
        <Field id="email" label="البريد الإلكتروني" {...EMAIL} value={email} onChange={(e) => setEmail(e.target.value)} error={tried && !isEmail(email) ? ERRORS.email : undefined} />
        <Field
          id="password"
          label="كلمة المرور"
          type="password"
          autoComplete="current-password"
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error ? ERRORS[error] : tried && !password ? 'أدخل كلمة المرور.' : undefined}
        />
        <Link className="link-btn text" to="/forgot-password" state={{ email }}>
          نسيت كلمة المرور؟
        </Link>
        <button type="submit" className="btn solid" disabled={busy}>
          سجّل الدخول
        </button>
      </form>
      <p className="alt">
        ليس لك حساب؟{' '}
        <Link className="link-btn text" to="/signup" replace state={{ email }}>
          أنشئ حسابًا
        </Link>
      </p>
    </Screen>
  )
}

export function SignUpPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState(useTypedEmail())
  const [password, setPassword] = useState('')
  const [agree, setAgree] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  const [confirm, setConfirm] = useState(false)
  if (auth.status === 'in' && !busy) return <Navigate to="/account" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    setError(null)
    if (!cleanPerson(name) || !isEmail(email) || !passwordOk(password) || !agree) return
    setBusy(true)
    const res = await signUp(cleanPerson(name), email, password)
    if (res.ok && res.signedIn) {
      void navigate('/', { replace: true })
      return toast('أُنشئ حسابك')
    }
    setBusy(false)
    if (res.ok) setConfirm(true)
    else setError(res.error)
  }
  if (confirm) return <CheckEmail email={email} what="لتأكيد حسابك" />
  const onEmail = error === 'exists' || error === 'email'
  return (
    <Screen title="أنشئ حسابك">
      <p className="shelf-note">يحفظ موضع قراءتك وتمييزاتك ومكتباتك على كل أجهزتك. ويعمل الحساب في زبدة أيضًا.</p>
      <form onSubmit={submit} noValidate>
        <Field id="name" label="الاسم" type="text" autoComplete="name" dir="auto" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} error={tried && !cleanPerson(name) ? 'أدخل اسمك.' : undefined} />
        <Field
          id="email"
          label="البريد الإلكتروني"
          {...EMAIL}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value)
            setError(null)
          }}
          error={onEmail ? ERRORS[error] : tried && !isEmail(email) ? ERRORS.email : undefined}
        />
        <Field id="password" label="كلمة المرور" type="password" autoComplete="new-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} error={tried && !passwordOk(password) ? 'أكمل شروط كلمة المرور.' : undefined} />
        <PasswordRules password={password} />
        <label className="agree">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            أوافق على <Link to="/privacy">الشروط وسياسة الخصوصية</Link>.
          </span>
        </label>
        {tried && !agree && (
          <p className="error" role="alert">
            وافق على الشروط لتنشئ حسابًا.
          </p>
        )}
        {error && !onEmail && (
          <p className="error" role="alert">
            {ERRORS[error]}
          </p>
        )}
        <button type="submit" className="btn solid" disabled={busy}>
          أنشئ الحساب
        </button>
      </form>
      <p className="alt">
        لك حساب؟{' '}
        <Link className="link-btn text" to="/login" replace state={{ email }}>
          سجّل الدخول
        </Link>
      </p>
    </Screen>
  )
}

/** It says the same whether or not the address has an account, so it can't be used to find out who has one */
function CheckEmail({ email, what }: { email: string; what: string }) {
  return (
    <Screen title="راجع بريدك">
      <p role="status">
        إن كان العنوان صحيحًا، فستصل إلى <bdi>{email.trim()}</bdi> رسالة فيها رابط {what}.
      </p>
      <p className="fine">إن لم تجدها، فابحث في البريد غير المرغوب فيه.</p>
    </Screen>
  )
}

export function ForgotPasswordPage() {
  const expired = (useLocation().state as { expired?: boolean } | null)?.expired
  const [email, setEmail] = useState(useTypedEmail())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  const [sent, setSent] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!isEmail(email)) return setError('email')
    setBusy(true)
    const res = await requestReset(email)
    setBusy(false)
    if (res.ok) setSent(true)
    else setError(res.error)
  }
  if (sent) return <CheckEmail email={email} what="لاختيار كلمة مرور جديدة" />
  return (
    <Screen title="نسيت كلمة المرور؟" back="/login">
      <p className="shelf-note">{expired ? 'لم يعد الرابط صالحًا. اطلب رابطًا جديدًا.' : 'نرسل إلى بريدك رابطًا لتختار كلمة مرور جديدة.'}</p>
      <form onSubmit={submit} noValidate>
        <Field id="email" label="البريد الإلكتروني" {...EMAIL} value={email} onChange={(e) => setEmail(e.target.value)} error={error ? ERRORS[error] : undefined} />
        <button type="submit" className="btn solid" disabled={busy}>
          أرسل الرابط
        </button>
      </form>
    </Screen>
  )
}

/** From the link in the email, or from the account's screen */
export function NewPasswordPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const inside = (useLocation().state as { from?: string } | null)?.from === 'account'
  const [password, setPassword] = useState('')
  const [again, setAgain] = useState('')
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<AuthError | null>(null)
  if (auth.status === 'loading') return <Screen title="كلمة مرور جديدة">{null}</Screen>
  if (auth.status === 'out') return <Navigate to="/forgot-password" replace state={{ expired: true }} />
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    setError(null)
    if (!passwordOk(password) || password !== again) return
    setBusy(true)
    const res = await changePassword(password)
    setBusy(false)
    if (!res.ok) return setError(res.error)
    if (inside) void navigate(-1)
    else void navigate('/', { replace: true })
    toast('حُفظت كلمة المرور الجديدة')
  }
  return (
    <Screen title="كلمة مرور جديدة" back="/account">
      <p className="shelf-note">تتغيّر في زبدة أيضًا، فالحساب واحد.</p>
      <form onSubmit={submit} noValidate>
        <Field id="password" label="كلمة المرور الجديدة" type="password" autoComplete="new-password" dir="ltr" value={password} onChange={(e) => setPassword(e.target.value)} error={tried && !passwordOk(password) ? 'أكمل شروط كلمة المرور.' : undefined} />
        <PasswordRules password={password} />
        <Field id="again" label="أعد كتابتها" type="password" autoComplete="new-password" dir="ltr" value={again} onChange={(e) => setAgain(e.target.value)} error={tried && again !== password ? 'الكلمتان غير متطابقتين.' : undefined} />
        {error && (
          <p className="error" role="alert">
            {ERRORS[error]}
          </p>
        )}
        <button type="submit" className="btn solid" disabled={busy}>
          احفظ كلمة المرور
        </button>
      </form>
    </Screen>
  )
}
