import { useEffect, useState, lazy, Suspense } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { Toaster } from 'sonner'
import { Layout } from './components/Layout'
import { TooltipProvider, Spinner } from './components/ui/primitives'
import { useApp } from './store/app'
import Dashboard from './pages/Dashboard'
import SectionPage from './pages/SectionPage'
import ResourcesPage from './pages/Resources'
import SettingsPage from './pages/Settings'
import PrintPage from './pages/PrintPage'
import { FontFaces } from './render/fonts'

const EditorPage = lazy(() => import('./editor/EditorPage'))
const FastBooksPage = lazy(() => import('./pages/FastBooks'))
const PublicationsPage = lazy(() => import('./pages/Publications'))

export default function App() {
  const init = useApp((s) => s.init)
  const settings = useApp((s) => s.settings)
  const [error, setError] = useState<string | null>(null)
  const loc = useLocation()

  useEffect(() => {
    init().catch((e) => setError(String(e?.message ?? e)))
  }, [init])

  if (loc.pathname.startsWith('/print')) {
    return (
      <>
        <FontFaces />
        <PrintPage />
      </>
    )
  }

  if (error) return <div className="p-10 text-destructive">No se pudo iniciar la aplicación: {error}</div>
  if (!settings)
    return (
      <div className="flex h-full items-center justify-center gap-3 text-muted-foreground">
        <Spinner /> Cargando…
      </div>
    )

  return (
    <TooltipProvider>
      <FontFaces />
      <Routes>
        <Route
          path="/editor/:bookId"
          element={
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center gap-3 text-muted-foreground">
                  <Spinner /> Abriendo el editor…
                </div>
              }
            >
              <EditorPage />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/section/:type" element={<SectionPage />} />
          <Route
            path="/fast"
            element={
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center">
                    <Spinner />
                  </div>
                }
              >
                <FastBooksPage />
              </Suspense>
            }
          />
          <Route
            path="/publications"
            element={
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center">
                    <Spinner />
                  </div>
                }
              >
                <PublicationsPage />
              </Suspense>
            }
          />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
      <Toaster position="bottom-right" richColors closeButton theme={document.documentElement.classList.contains('dark') ? 'dark' : 'light'} />
    </TooltipProvider>
  )
}
