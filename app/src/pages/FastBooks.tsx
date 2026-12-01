import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, BookOpen, CheckCircle2, ClipboardCopy, FileJson, Loader2, Upload, XCircle, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge, Progress, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from '@/components/ui/primitives'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { BOOK_TYPE_LABEL } from '@/lib/model'
import { parseFastBook, type FastBookContext, type FastBookResult } from '@/lib/fastbook'
import { loadTemplates } from '@/lib/templates'
import { lexiconIndex } from '@/lib/lexicon'
import { useFonts } from '@/render/fonts'
import { useApp } from '@/store/app'
import { runFastBook, type FastProgress, type FastRunResult } from '@/fastbooks/runner'
import { Catalog } from '@/fastbooks/Catalog'
import { useFastCatalog } from '@/fastbooks/catalogStore'
import { parseCatalogUpload, type CatalogItem } from '@/lib/fastbookCatalog'
import guide from '../../../resources/fastbooks/guia-fastbook.md?raw'
import exPuzzles from '../../../resources/fastbooks/ejemplos/pasatiempos-animales.json?raw'
import exHandwriting from '../../../resources/fastbooks/ejemplos/caligrafia-primeras-letras.json?raw'
import exColoring from '../../../resources/fastbooks/ejemplos/mandalas-zen.json?raw'

const EXAMPLES = [
  { id: 'puzzles', label: 'Pasatiempos de animales', text: exPuzzles },
  { id: 'handwriting', label: 'Mis primeras letras (caligrafía)', text: exHandwriting },
  { id: 'coloring', label: 'Mandalas zen (colorear)', text: exColoring }
]

function useFastContext(): FastBookContext | null {
  const fonts = useFonts((s) => s.fonts)
  const [ctx, setCtx] = useState<FastBookContext | null>(null)
  useEffect(() => {
    let alive = true
    void Promise.all([loadTemplates(), lexiconIndex()]).then(([templates, idx]) => {
      if (alive) setCtx({ templates, themes: idx.themes.map((t) => t.id), themeWords: Object.fromEntries(idx.themes.map((t) => [t.id, t.words])), fonts: fonts.filter((f) => f.commercialUse).map((f) => f.id) })
    })
    return () => {
      alive = false
    }
  }, [fonts])
  return ctx
}

function Summary({ result }: { result: FastBookResult }) {
  const s = result.summary
  return (
    <div className="space-y-4" data-testid="fast-summary">
      {s && (
        <div className="space-y-3">
          <div>
            <div className="text-lg font-semibold leading-tight" data-testid="fast-title">
              {s.title}
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5 text-xs">
              <Badge variant="secondary">{BOOK_TYPE_LABEL[s.type]}</Badge>
              <Badge variant="secondary">{s.trim}</Badge>
              <Badge variant="secondary">{s.colorMode === 'color' ? 'Interior a color' : 'Blanco y negro'}</Badge>
              <Badge variant="secondary" data-testid="fast-pages">
                {s.totalPages} páginas
              </Badge>
            </div>
          </div>
          <dl className="grid grid-cols-[120px_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-muted-foreground">Plantilla</dt>
            <dd>{s.template}</dd>
            <dt className="text-muted-foreground">Contenido</dt>
            <dd>
              <ul className="space-y-0.5">
                {s.sections.map((x, i) => (
                  <li key={i}>
                    {x.count} × {x.label.toLowerCase()} <span className="text-muted-foreground">({x.pages} pág.)</span>
                  </li>
                ))}
              </ul>
            </dd>
            <dt className="text-muted-foreground">Extras</dt>
            <dd>{s.extras.length ? s.extras.join(', ') : 'Ninguno'}</dd>
            <dt className="text-muted-foreground">Portada</dt>
            <dd>{s.cover ? 'Portada, lomo y contraportada generados' : 'Sin portada generada'}</dd>
          </dl>
        </div>
      )}
      {result.errors.length > 0 && (
        <ul className="space-y-1.5 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" data-testid="fast-errors">
          {result.errors.map((e, i) => (
            <li key={i} className="flex gap-2">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {e}
            </li>
          ))}
        </ul>
      )}
      {result.warnings.length > 0 && (
        <ul className="space-y-1.5 rounded-lg border border-warning/40 bg-warning/5 p-3 text-sm text-warning" data-testid="fast-warnings">
          {result.warnings.map((e, i) => (
            <li key={i} className="flex gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {e}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Reference({ ctx }: { ctx: FastBookContext | null }) {
  if (!ctx) return null
  return (
    <div className="grid grid-cols-2 gap-6 text-sm">
      <div>
        <h3 className="mb-2 font-semibold">Plantillas ({ctx.templates.length})</h3>
        <ul className="space-y-1">
          {ctx.templates.map((t) => (
            <li key={t.id} className="flex items-center gap-2">
              <span className="flex overflow-hidden rounded">
                {(t.format.palette ?? []).slice(0, 4).map((c: string, i: number) => (
                  <span key={i} className="h-3 w-2" style={{ background: c }} />
                ))}
              </span>
              <code className="text-xs">{t.id}</code>
              <span className="truncate text-muted-foreground">
                {t.name} · {(t.bookTypes ?? []).map((b) => BOOK_TYPE_LABEL[b]).join(', ')}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <h3 className="mb-2 font-semibold">Temas del léxico (source)</h3>
        <div className="flex flex-wrap gap-1.5">
          {ctx.themes.map((t) => (
            <code key={t} className="rounded bg-muted px-1.5 py-0.5 text-xs">
              {t}
            </code>
          ))}
        </div>
      </div>
    </div>
  )
}

export default function FastBooksPage() {
  const ctx = useFastContext()
  const navigate = useNavigate()
  const refreshBooks = useApp((s) => s.refreshBooks)
  const [text, setText] = useState('')
  const [fileName, setFileName] = useState('')
  const [drag, setDrag] = useState(false)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<FastProgress | null>(null)
  const [done, setDone] = useState<FastRunResult | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const uploadRef = useRef<HTMLInputElement>(null)
  const cancelRef = useRef(false)
  // Catalogue entry loaded in the editor box (archived after generating it).
  const [catalogId, setCatalogId] = useState<string | null>(null)
  const [tab, setTab] = useState('catalog')
  const [uploadErrors, setUploadErrors] = useState<string[]>([])
  const catalog = useFastCatalog()

  const result = useMemo(() => (ctx && text.trim() ? parseFastBook(text, ctx) : null), [ctx, text])

  const loadFile = async (f: File | undefined) => {
    if (!f) return
    if (f.size > 2_000_000) return toast.error('El archivo es demasiado grande (máximo 2 MB).')
    setText(await f.text())
    setFileName(f.name)
    setCatalogId(null)
    setDone(null)
  }

  /** Adds the Fast Books of one or more JSON files to the user's catalogue. */
  const uploadToCatalog = async (files: FileList | null) => {
    if (!files?.length || !ctx) return
    if (!catalog.loaded) await catalog.load()
    const added: CatalogItem[] = []
    const errors: string[] = []
    for (const f of Array.from(files)) {
      if (f.size > 5_000_000) {
        errors.push(`${f.name}: demasiado grande (máximo 5 MB).`)
        continue
      }
      const r = parseCatalogUpload(await f.text(), ctx, [...useFastCatalog.getState().books.map((b) => b.id), ...added.map((b) => b.id)])
      added.push(...r.added)
      errors.push(...r.errors.map((e) => (files.length > 1 ? `${f.name} · ${e}` : e)))
    }
    if (added.length) await catalog.addBooks(added)
    setTab('catalog')
    setUploadErrors(errors)
    if (added.length) toast.success(`${added.length} libro(s) añadidos al catálogo`, { description: errors.length ? `${errors.length} con errores (no añadidos).` : undefined })
    else if (!errors.length) toast.error('El archivo no contiene libros.')
    if (uploadRef.current) uploadRef.current.value = ''
  }

  const run = async () => {
    if (!result?.ok || !result.spec) return
    setRunning(true)
    setDone(null)
    cancelRef.current = false
    try {
      const r = await runFastBook(result.spec, setProgress, () => cancelRef.current)
      setDone(r)
      if (catalogId) {
        await catalog.archive([catalogId])
        setCatalogId(null)
      }
      await refreshBooks()
      if (r.failures.length) toast.warning(`Libro creado con ${r.failures.length} página(s) sin generar`)
      else toast.success('Libro generado. Ya puedes revisarlo.')
    } catch (e: any) {
      toast.error('No se pudo generar el libro', { description: e?.message ?? String(e) })
    } finally {
      setRunning(false)
      setProgress(null)
    }
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-10 py-9" data-testid="fast-books">
      <header className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/10 via-background to-amber-100/40 p-8">
        <div className="flex items-center gap-6">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <Zap className="h-8 w-8" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-semibold tracking-tight">Fast Books</h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Carga un archivo Fast Book (formato <code>fastbook/1</code>) con todo el libro descrito: ficha, tamaño, plantilla, pasatiempos y sus parámetros, extras y portada. NiteBooks lo genera entero y lo deja en tu biblioteca para revisarlo y editarlo como cualquier otro libro.
            </p>
          </div>
          <Button variant="outline" onClick={() => setGuideOpen(true)} data-testid="fast-guide">
            <BookOpen /> Guía del formato
          </Button>
        </div>
      </header>

      <div className="grid grid-cols-[1fr_420px] gap-6">
        <div className="space-y-3">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              void loadFile(e.dataTransfer.files[0])
            }}
            className={cn('flex items-center gap-4 rounded-xl border-2 border-dashed p-5 transition-colors', drag ? 'border-primary bg-primary/5' : 'border-border bg-card')}
            data-testid="fast-drop"
          >
            <FileJson className="h-9 w-9 text-primary" />
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-medium">{fileName || 'Suelta aquí el archivo .json'}</div>
              <div className="text-xs text-muted-foreground">O ábrelo desde el ordenador, o pega el contenido abajo (por ejemplo, lo que te dé Claude).</div>
            </div>
            <input ref={fileRef} type="file" accept=".json,.txt,.fastbook" className="hidden" onChange={(e) => void loadFile(e.target.files?.[0])} data-testid="fast-file" />
            <Button variant="outline" onClick={() => fileRef.current?.click()}>
              <Upload /> Abrir archivo
            </Button>
          </div>
          <Textarea
            rows={22}
            className="font-mono text-xs"
            placeholder={'{\n  "nitebooks": "fastbook/1",\n  "type": "puzzles",\n  …\n}'}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setFileName('')
              setCatalogId(null)
              setDone(null)
            }}
            data-testid="fast-text"
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Ejemplos:</span>
            {EXAMPLES.map((x) => (
              <Button
                key={x.id}
                variant="secondary"
                size="sm"
                onClick={() => {
                  setText(x.text)
                  setFileName(`Ejemplo: ${x.label}`)
                  setCatalogId(null)
                  setDone(null)
                }}
                data-testid={`fast-example-${x.id}`}
              >
                {x.label}
              </Button>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <div className="rounded-xl border bg-card p-5">
            <h2 className="mb-3 text-sm font-semibold">Resumen</h2>
            {!result && <p className="text-sm text-muted-foreground">Carga o pega un Fast Book para ver aquí lo que se va a generar.</p>}
            {result && <Summary result={result} />}
            <Button className="mt-4 w-full" size="lg" disabled={!result?.ok || running} onClick={run} data-testid="fast-generate">
              {running ? <Loader2 className="animate-spin" /> : <Zap />} {running ? 'Generando…' : 'Generar libro'}
            </Button>
            {running && progress && (
              <div className="mt-3 space-y-1.5" data-testid="fast-progress">
                <Progress value={progress.total ? (progress.done / progress.total) * 100 : 0} />
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span className="truncate">{progress.message}</span>
                  <span className="tabular-nums">
                    {progress.done}/{progress.total}
                  </span>
                </div>
                <Button variant="ghost" size="sm" onClick={() => (cancelRef.current = true)}>
                  Detener
                </Button>
              </div>
            )}
          </div>
          {done && (
            <div className="space-y-3 rounded-xl border border-success/40 bg-success/5 p-5" data-testid="fast-done">
              <div className="flex items-center gap-2 font-semibold text-success">
                <CheckCircle2 className="h-5 w-5" /> Libro creado ({done.pages} páginas)
              </div>
              <p className="text-sm text-muted-foreground">Todas las páginas quedan «generadas»: revísalas, cambia lo que quieras y confírmalas en el editor antes de exportar.</p>
              {done.failures.length > 0 && (
                <ul className="space-y-1 text-xs text-warning">
                  {done.failures.slice(0, 8).map((f, i) => (
                    <li key={i}>
                      Página {f.page} ({f.label}): {f.error}
                    </li>
                  ))}
                  {done.failures.length > 8 && <li>… y {done.failures.length - 8} más.</li>}
                </ul>
              )}
              <Button className="w-full" onClick={() => navigate(`/editor/${done.bookId}?step=3`)} data-testid="fast-open">
                Abrir y revisar el libro
              </Button>
            </div>
          )}
        </aside>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <div className="flex items-center gap-3">
          <TabsList>
            <TabsTrigger value="catalog">Catálogo</TabsTrigger>
            <TabsTrigger value="ref">Referencia rápida</TabsTrigger>
          </TabsList>
          <input ref={uploadRef} type="file" accept=".json,.txt" multiple className="hidden" onChange={(e) => void uploadToCatalog(e.target.files)} data-testid="catalog-upload-input" />
          <Button variant="outline" size="sm" disabled={!ctx} onClick={() => uploadRef.current?.click()} data-testid="catalog-upload">
            <Upload /> Subir JSON al catálogo
          </Button>
          <span className="text-xs text-muted-foreground">Uno o varios archivos con un libro, una lista [ … ] o {'{ "books": [ … ] }'}.</span>
        </div>
        {uploadErrors.length > 0 && (
          <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive" data-testid="catalog-upload-errors">
            <div className="mb-1 flex items-center justify-between font-medium">
              No se añadieron {uploadErrors.length} libro(s):
              <Button variant="ghost" size="sm" onClick={() => setUploadErrors([])}>
                Cerrar
              </Button>
            </div>
            <ul className="list-disc space-y-0.5 pl-5">
              {uploadErrors.map((e, i) => (
                <li key={i}>{e}</li>
              ))}
            </ul>
          </div>
        )}
        <TabsContent value="catalog" className="rounded-xl border bg-card/50 p-5">
          <Catalog
            ctx={ctx}
            onLoad={(t, label, id) => {
              setText(t)
              setFileName(`Catálogo: ${label}`)
              setCatalogId(id)
              setDone(null)
              window.scrollTo({ top: 0, behavior: 'smooth' })
              document.querySelector('[data-testid="fast-books"]')?.parentElement?.scrollTo({ top: 0, behavior: 'smooth' })
            }}
            onDone={() => void refreshBooks()}
          />
        </TabsContent>
        <TabsContent value="ref" className="rounded-xl border bg-card p-5">
          <Reference ctx={ctx} />
        </TabsContent>
      </Tabs>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="flex h-[85vh] max-w-[900px] flex-col">
          <DialogHeader>
            <DialogTitle>Guía del formato Fast Book</DialogTitle>
            <DialogDescription>Cópiala y pégala en tu conversación con Claude para pedirle libros en este formato.</DialogDescription>
          </DialogHeader>
          <Button
            variant="outline"
            className="w-fit"
            onClick={async () => {
              await navigator.clipboard.writeText(guide)
              toast.success('Guía copiada al portapapeles')
            }}
          >
            <ClipboardCopy /> Copiar guía
          </Button>
          <pre className="min-h-0 flex-1 overflow-auto whitespace-pre-wrap rounded-lg bg-muted/60 p-4 text-xs leading-relaxed">{guide}</pre>
        </DialogContent>
      </Dialog>
    </div>
  )
}
