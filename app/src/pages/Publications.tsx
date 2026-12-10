import { useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, BookOpen, CalendarDays, ClipboardCopy, Download, FileJson, FolderDown, FileSpreadsheet, LayoutGrid, List, Pin as PinIcon, Plus, RefreshCw, Upload, Library, Sparkles, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown'
import { Spinner, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives'
import { useApp } from '@/store/app'
import { bookStoreLink } from '@/lib/model'
import { usePublications } from '@/store/publications'
import { addDays, parsePinPlan, toPinterestCsv, toPlanJson, todayLocal, type PinBoard, type PlanImportResult } from '@/lib/publications'
import { BoardDialog, PinDialog, type PinDialogTarget } from '@/publications/dialogs'
import { BoardsView, CalendarView, ListView } from '@/publications/views'
import { exportPostsWithToast, formatBytes, freePostFolders, postFolder, refreshBookImages, usePinterestFolders } from '@/publications/shared'
import { PostDialog, RegroupDialog } from '@/publications/post'
import { boardPosts } from '@/lib/boardPosts'
import { SuggestDialog } from '@/publications/suggest'
import guide from '../../../resources/publicaciones/guia-pinterest.md?raw'

// Publishing plans of the series (resources/publicaciones/planes/*.json), loadable in one click.
const SERIES_PLANS = Object.entries(import.meta.glob('../../../resources/publicaciones/planes/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)
  .map(([path, text]) => {
    let name = path.split('/').pop()!.replace(/\.json$/, '')
    try {
      name = JSON.parse(text).name || name
    } catch {
      /* keep the file name */
    }
    return { name, text }
  })
  .sort((a, b) => a.name.localeCompare(b.name, 'es'))

export default function PublicationsPage() {
  const pub = usePublications()
  const { books, refreshBooks } = useApp()
  const [tab, setTab] = useState('boards')
  const [openBoard, setOpenBoard] = useState<string | null>(null)
  const [suggestOpen, setSuggestOpen] = useState(false)
  const [postKey, setPostKey] = useState<string | null>(null)
  const [regroupOpen, setRegroupOpen] = useState(false)
  const folders = usePinterestFolders()
  const [pinTarget, setPinTarget] = useState<PinDialogTarget | null>(null)
  const [boardTarget, setBoardTarget] = useState<{ board: PinBoard | null } | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [pending, setPending] = useState<{ name: string; result: PlanImportResult } | null>(null)
  const [month, setMonth] = useState(() => {
    const [y, m] = todayLocal().split('-').map(Number)
    return { y, m }
  })
  const fileRef = useRef<HTMLInputElement>(null)

  // Fresh library on entry: books may have been created or exported since the app started.
  useEffect(() => {
    void refreshBooks()
  }, [refreshBooks])
  useEffect(() => {
    if (!pub.loaded) void pub.load()
  }, [pub])
  useEffect(() => {
    void usePinterestFolders.getState().refresh()
  }, [])
  const posts = useMemo(() => boardPosts(pub.pins), [pub.pins])
  // folders of publications already published (and the old per-pin export), to free space
  const publishedFolders = posts.filter((p) => p.published).map((p) => postFolder(p, pub.boards)).filter((f) => folders.sizes[f] !== undefined)
  const freeable = publishedFolders.reduce((s, f) => s + folders.sizes[f], 0) + folders.legacyBytes

  const bookMap = useMemo(() => new Map(books.map((b) => [b.id, b])), [books])
  const bookRefs = useMemo(() => books.map((b) => ({ id: b.id, title: b.title })), [books])

  const today = todayLocal()
  const week = addDays(today, 7)
  const stats = {
    boards: pub.boards.length,
    pins: pub.pins.length,
    scheduled: pub.pins.filter((p) => p.status === 'scheduled').length,
    week: pub.pins.filter((p) => p.date && p.date >= today && p.date < week && p.status !== 'published').length,
    published: pub.pins.filter((p) => p.status === 'published').length,
    noLink: pub.pins.filter((p) => !(p.link || bookStoreLink(books.find((b) => b.id === p.bookId))) && p.status !== 'published').length
  }

  const review = (name: string, text: string) => {
    const result = parsePinPlan(text, { version: 1, boards: pub.boards, pins: pub.pins }, bookRefs)
    setPending({ name, result })
  }

  const onFiles = async (files: FileList | null) => {
    const f = files?.[0]
    if (fileRef.current) fileRef.current.value = ''
    if (!f) return
    if (f.size > 4_000_000) return toast.error('El archivo es demasiado grande (máximo 4 MB).')
    review(f.name, await f.text())
  }

  const confirmImport = async () => {
    if (!pending?.result.ok) return
    const r = pending.result
    await pub.importPlan(r)
    setPending(null)
    toast.success(`${r.pins.length} pines y ${r.boards.length} tableros añadidos`)
    const first = r.pins.map((p) => p.date).filter(Boolean).sort()[0]
    if (first) {
      const [y, m] = first.split('-').map(Number)
      setMonth({ y, m })
    }
  }

  const exportAs = async (kind: 'json' | 'csv') => {
    const dest = await window.api.dialog.saveFile({
      title: kind === 'json' ? 'Guardar planificación (JSON)' : 'Guardar CSV para Pinterest',
      defaultPath: kind === 'json' ? `Publicaciones NiteBooks ${today}.json` : `Pinterest ${today}.csv`,
      filters: [kind === 'json' ? { name: 'JSON', extensions: ['json'] } : { name: 'CSV', extensions: ['csv'] }]
    })
    if (!dest) return
    const state = { version: 1 as const, boards: pub.boards, pins: pub.pins }
    const content = kind === 'json' ? JSON.stringify(toPlanJson(state, bookRefs), null, 2) : '﻿' + toPinterestCsv(state, (p) => p.link || bookStoreLink(books.find((b) => b.id === p.bookId)))
    await window.api.publications.saveText(dest, content)
    toast.success('Archivo guardado', { action: { label: 'Mostrar', onClick: () => void window.api.shell.showItem(dest) } })
  }

  const range = pending?.result.pins.map((p) => p.date).filter((d): d is string => !!d).sort() ?? []

  if (!pub.loaded)
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner />
      </div>
    )

  return (
    <div className="mx-auto max-w-[1500px] space-y-6 px-10 py-9" data-testid="publications">
      <header className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-[#e60023]/10 via-background to-rose-100/40 p-8">
        <div className="flex items-center gap-6">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#e60023] text-white shadow-lg">
            <PinIcon className="h-8 w-8" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-semibold tracking-tight">Publicaciones</h1>
            <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
              Planifica tu Pinterest: crea tableros, prepara pines con las imágenes de tus libros exportados y prográmalos en el calendario. También puedes subir una planificación completa en JSON (formato <code>pinterest/1</code>).
            </p>
          </div>
          <Button variant="outline" onClick={() => setGuideOpen(true)} data-testid="pub-guide">
            <BookOpen /> Guía del JSON
          </Button>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => setPinTarget({ pin: null, boardId: openBoard ?? undefined })} disabled={!pub.boards.length} data-testid="pub-new-pin">
          <Plus /> Nuevo pin
        </Button>
        <Button variant="outline" onClick={() => setBoardTarget({ board: null })} data-testid="pub-new-board">
          <LayoutGrid /> Nuevo tablero
        </Button>
        <Button variant="outline" onClick={() => setSuggestOpen(true)} disabled={!books.length} data-testid="pub-suggest">
          <Sparkles /> Generar sugerencias de publicaciones
        </Button>
        <div className="mx-1 h-6 w-px bg-border" />
        <input ref={fileRef} type="file" accept=".json,.txt" className="hidden" onChange={(e) => void onFiles(e.target.files)} data-testid="pub-upload-input" />
        <Button variant="outline" onClick={() => fileRef.current?.click()} data-testid="pub-upload">
          <Upload /> Subir JSON
        </Button>
        {SERIES_PLANS.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" data-testid="pub-series-plans">
                <Library /> Planes de las series
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {SERIES_PLANS.map((p) => (
                <DropdownMenuItem key={p.name} onSelect={() => review(p.name, p.text)}>
                  <FileJson /> {p.name}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" disabled={!pub.pins.length && !pub.boards.length}>
              <Download /> Exportar
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={() => void exportAs('json')}>
              <FileJson /> Planificación (JSON pinterest/1)
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void exportAs('csv')}>
              <FileSpreadsheet /> CSV para la subida masiva de Pinterest
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => void exportPostsWithToast(posts.filter((p) => !p.published), pub.boards, useApp.getState().books)} data-testid="pub-export-posts">
              <FolderDown /> Publicaciones pendientes (una carpeta por tablero y día)
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!freeable} onSelect={() => void freePostFolders(publishedFolders, folders.legacyBytes > 0)} data-testid="pub-free-published">
              <Trash2 /> Liberar espacio de lo ya publicado{freeable ? ` (${formatBytes(freeable)})` : ''}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="ghost"
          onClick={() => {
            refreshBookImages()
            void refreshBooks()
            toast.success('Imágenes de los libros actualizadas')
          }}
          title="Vuelve a leer las imágenes exportadas de los libros"
        >
          <RefreshCw /> Actualizar imágenes
        </Button>
        <div className="ml-auto flex flex-wrap gap-2 text-xs" data-testid="pub-stats">
          <Stat label="tableros" value={stats.boards} />
          <Stat label="pines" value={stats.pins} />
          <Stat label="programados" value={stats.scheduled} />
          <Stat label="próximos 7 días" value={stats.week} />
          <Stat label="publicados" value={stats.published} />
          {stats.noLink > 0 && <Stat label="sin enlace" value={stats.noLink} warn />}
        </div>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="boards" data-testid="pub-tab-boards">
            <LayoutGrid className="mr-1.5 h-4 w-4" /> Tableros
          </TabsTrigger>
          <TabsTrigger value="calendar" data-testid="pub-tab-calendar">
            <CalendarDays className="mr-1.5 h-4 w-4" /> Calendario
          </TabsTrigger>
          <TabsTrigger value="list" data-testid="pub-tab-list">
            <List className="mr-1.5 h-4 w-4" /> Lista
          </TabsTrigger>
        </TabsList>
        <TabsContent value="boards" className="pt-4">
          <BoardsView books={bookMap} onEditPin={setPinTarget} onEditBoard={(b) => setBoardTarget({ board: b })} openBoard={openBoard} setOpenBoard={setOpenBoard} />
        </TabsContent>
        <TabsContent value="calendar" className="pt-4">
          <CalendarView books={bookMap} onOpenPost={setPostKey} onRegroup={() => setRegroupOpen(true)} month={month} setMonth={setMonth} />
        </TabsContent>
        <TabsContent value="list" className="pt-4">
          <ListView books={bookMap} onEditPin={setPinTarget} onEditBoard={(b) => setBoardTarget({ board: b })} />
        </TabsContent>
      </Tabs>

      <PostDialog
        postKey={postKey}
        onClose={() => setPostKey(null)}
        onEditPin={setPinTarget}
        onOpenBoard={(id) => {
          setOpenBoard(id)
          setTab('boards')
        }}
      />
      <RegroupDialog open={regroupOpen} onClose={() => setRegroupOpen(false)} />
      <SuggestDialog open={suggestOpen} onClose={() => setSuggestOpen(false)} />
      <PinDialog target={pinTarget} onClose={() => setPinTarget(null)} />
      <BoardDialog open={!!boardTarget} onOpenChange={(v) => !v && setBoardTarget(null)} board={boardTarget?.board ?? null} />

      <Dialog open={!!pending} onOpenChange={(v) => !v && setPending(null)}>
        <DialogContent className="max-w-[640px]" data-testid="pub-import">
          <DialogHeader>
            <DialogTitle>Subir planificación</DialogTitle>
            <DialogDescription>{pending?.name}</DialogDescription>
          </DialogHeader>
          {pending && (
            <div className="space-y-3 text-sm">
              {pending.result.ok ? (
                <div className="rounded-lg border bg-muted/40 p-3" data-testid="pub-import-summary">
                  <div className="font-semibold">
                    {pending.result.pins.length} pines · {pending.result.boards.length} tableros nuevos
                  </div>
                  {range.length > 0 && (
                    <div className="mt-0.5 text-muted-foreground">
                      Del {range[0]} al {range[range.length - 1]} · {pending.result.pins.filter((p) => !p.date).length} sin fecha
                    </div>
                  )}
                  {pending.result.boards.length > 0 && <div className="mt-1 text-muted-foreground">Tableros: {pending.result.boards.map((b) => b.name).join(' · ')}</div>}
                </div>
              ) : (
                <ul className="space-y-1 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-destructive" data-testid="pub-import-errors">
                  {pending.result.errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              )}
              {pending.result.warnings.length > 0 && (
                <ul className="max-h-[240px] space-y-1 overflow-y-auto rounded-lg border border-warning/40 bg-warning/5 p-3 text-warning" data-testid="pub-import-warnings">
                  {pending.result.warnings.map((w, i) => (
                    <li key={i} className="flex gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {w}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button onClick={() => void confirmImport()} disabled={!pending?.result.ok || (!pending.result.pins.length && !pending.result.boards.length)} data-testid="pub-import-confirm">
              Añadir a la planificación
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="flex h-[85vh] max-w-[900px] flex-col">
          <DialogHeader>
            <DialogTitle>Guía del formato de publicaciones</DialogTitle>
            <DialogDescription>Cópiala y pégala en tu conversación con Claude para pedirle planificaciones de Pinterest en este formato.</DialogDescription>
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

function Stat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <span className={`rounded-full border px-2.5 py-1 ${warn ? 'border-warning/40 bg-warning/10 text-warning' : 'bg-card'}`}>
      <b className="tabular-nums">{value}</b> {label}
    </span>
  )
}
