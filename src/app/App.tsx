import { lazy, Suspense, useState } from 'react'
import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom'
import { AccountPage } from '../account/AccountPage'
import { PrivacyPage } from '../account/PrivacyPage'
import { ForgotPasswordPage, LogInPage, NewPasswordPage, SignUpPage } from '../account/SignPages'
import { FeedbackSheet } from '../components/Feedback'
import { Toaster } from '../components/Toaster'
import LibraryDetailPage from '../library/LibraryDetailPage'
import LibraryPage from '../library/LibraryPage'
import { accountsEnabled } from '../state/supabase'

// The reader (and the Markdown parser it pulls in for the free books) loads only when a book opens
const ReaderPage = lazy(() => import('../reader/ReaderPage'))

/**
 * In place of a screen that failed: the reader's files or a book's text did not load, or its storage can't be read. A
 * reload is what tries again, as the browser remembers a script that failed to load.
 */
function Failed() {
  const [reporting, setReporting] = useState(false)
  return (
    <>
      <div className="missing" role="alert">
        <h1>تعذّر فتح هذه الصفحة</h1>
        <p>تحقّق من الاتصال، ثم حاول مرة أخرى.</p>
        <button type="button" className="go solid" onClick={() => location.reload()}>
          حاول مرة أخرى
        </button>
        <Link className="link-btn" to="/" replace>
          إلى المكتبة
        </Link>
        <button type="button" className="link-btn" onClick={() => setReporting(true)}>
          أبلغ عن مشكلة
        </button>
      </div>
      {reporting && <FeedbackSheet kind="problem" onClose={() => setReporting(false)} />}
    </>
  )
}

function NotFound() {
  return (
    <div className="missing">
      <h1>هذه الصفحة غير موجودة</h1>
      <Link className="go solid" to="/" replace>
        إلى المكتبة
      </Link>
    </div>
  )
}

const router = createBrowserRouter(
  [
    {
      errorElement: <Failed />,
      children: [
        { path: '/', element: <LibraryPage /> },
        { path: '/libraries/:libraryId', element: <LibraryDetailPage /> },
        {
          path: '/read/:bookId',
          element: (
            <Suspense fallback={null}>
              <ReaderPage />
            </Suspense>
          ),
        },
        ...(accountsEnabled
          ? [
              { path: '/login', element: <LogInPage /> },
              { path: '/signup', element: <SignUpPage /> },
              { path: '/forgot-password', element: <ForgotPasswordPage /> },
              { path: '/new-password', element: <NewPasswordPage /> },
              { path: '/account', element: <AccountPage /> },
              { path: '/privacy', element: <PrivacyPage /> },
            ]
          : []),
        { path: '*', element: <NotFound /> },
      ],
    },
  ],
  // with its last slash, so the library's address keeps it: without it the page is outside the service worker's scope
  { basename: import.meta.env.BASE_URL },
)

export function App() {
  return (
    <>
      <RouterProvider router={router} />
      <Toaster />
    </>
  )
}
