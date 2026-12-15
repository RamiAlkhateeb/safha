import { lazy, Suspense } from 'react'
import { createBrowserRouter, Link, RouterProvider } from 'react-router-dom'
import { Toaster } from '../components/Toaster'
import LibraryPage from '../library/LibraryPage'

// The reader (and the Markdown parser it pulls in for the free books) loads only when a book opens
const ReaderPage = lazy(() => import('../reader/ReaderPage'))

function NotFound() {
  return (
    <div className="missing">
      <h1>هذه الصفحة غير موجودة</h1>
      <Link className="go solid" to="/">
        إلى المكتبة
      </Link>
    </div>
  )
}

const router = createBrowserRouter(
  [
    { path: '/', element: <LibraryPage /> },
    {
      path: '/read/:bookId',
      element: (
        <Suspense fallback={null}>
          <ReaderPage />
        </Suspense>
      ),
    },
    { path: '*', element: <NotFound /> },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, '') || '/' },
)

export function App() {
  return (
    <>
      <RouterProvider router={router} />
      <Toaster />
    </>
  )
}
