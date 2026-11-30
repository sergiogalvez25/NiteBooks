import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Keyboard } from 'lucide-react'
import { useEditor } from '@/store/editor'
import { BOOK_TYPES } from '@/components/bookTypes'
import { Button } from '@/components/ui/button'
import { Spinner, Tooltip } from '@/components/ui/primitives'
import { BackendBanner } from '@/components/BackendStatus'
import { cn } from '@/lib/utils'
import { Stepper, STEPS } from './Stepper'
import { SaveIndicator } from './SaveIndicator'
import { ShortcutsDialog } from './ShortcutsDialog'
import { PlanStep } from './steps/PlanStep'
import { FormatStep } from './steps/FormatStep'
import { PagesStep } from './steps/PagesStep'
import { MetadataStep } from './steps/MetadataStep'
import { ReviewStep } from './steps/ReviewStep'
import { useThumbnailSaver } from './thumbnail'
import '@/editor/kinds'

export default function EditorPage() {
  const { bookId } = useParams<{ bookId: string }>()
  const [search, setSearch] = useSearchParams()
  const nav = useNavigate()
  const { book, loading, loadError, load, close, updateBook } = useEditor()
  const [help, setHelp] = useState(false)
  const step = Math.min(6, Math.max(1, Number(search.get('step')) || book?.wizardStep || 1))

  useEffect(() => {
    if (bookId) void load(bookId)
    return () => {
      void close()
    }
  }, [bookId, load, close])

  useThumbnailSaver()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
      if (e.key === '?') {
        e.preventDefault()
        setHelp(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const goStep = (n: number) => {
    setSearch({ step: String(n) }, { replace: true })
    if (book && book.wizardStep !== n) updateBook((b) => ({ ...b, wizardStep: n }))
  }

  if (loadError)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <p className="text-destructive">No se pudo abrir el libro: {loadError}</p>
        <Button variant="outline" onClick={() => nav('/')}>
          Volver al dashboard
        </Button>
      </div>
    )
  if (loading || !book)
    return (
      <div className="flex h-full items-center justify-center gap-3 text-muted-foreground">
        <Spinner /> Abriendo el libro…
      </div>
    )

  const meta = BOOK_TYPES[book.type]

  return (
    <div className="flex h-full flex-col" data-testid="editor">
      <header className="flex h-14 shrink-0 items-center gap-4 border-b bg-background px-4">
        <Tooltip content="Volver a la sección">
          <Button variant="ghost" size="icon-sm" onClick={() => nav(`/section/${book.type}`)} aria-label="Volver" data-testid="editor-back">
            <ArrowLeft />
          </Button>
        </Tooltip>
        <div className="flex min-w-0 items-center gap-2.5">
          <div className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white', meta.bg)}>
            <meta.icon className="h-4 w-4" />
          </div>
          <input
            className="min-w-0 max-w-[260px] truncate rounded-md bg-transparent px-1.5 py-1 text-[15px] font-semibold outline-none hover:bg-accent focus:bg-accent"
            value={book.metadata.kdp.title}
            onChange={(e) => {
              const v = e.target.value
              updateBook((b) => ({ ...b, metadata: { ...b.metadata, kdp: { ...b.metadata.kdp, title: v } } }))
            }}
            aria-label="Título del libro"
            data-testid="editor-title"
          />
        </div>
        <div className="flex flex-1 justify-center">
          <Stepper step={step} onStep={goStep} />
        </div>
        <SaveIndicator />
        <Tooltip content="Atajos de teclado (?)">
          <Button variant="ghost" size="icon-sm" onClick={() => setHelp(true)} aria-label="Atajos de teclado">
            <Keyboard />
          </Button>
        </Tooltip>
      </header>
      <BackendBanner />
      <div className="relative min-h-0 flex-1" key={step}>
        <div className="absolute inset-0 animate-fade-in">
          {step === 1 && <PlanStep onNext={() => goStep(2)} />}
          {step === 2 && <FormatStep onNext={() => goStep(3)} />}
          {step === 3 && <PagesStep mode="content" onNext={() => goStep(4)} />}
          {step === 4 && <PagesStep mode="extras" onNext={() => goStep(5)} />}
          {step === 5 && <MetadataStep onNext={() => goStep(6)} />}
          {step === 6 && <ReviewStep onGoStep={goStep} />}
        </div>
      </div>
      <ShortcutsDialog open={help} onOpenChange={setHelp} />
      <span className="sr-only">{STEPS[step - 1].label}</span>
    </div>
  )
}
