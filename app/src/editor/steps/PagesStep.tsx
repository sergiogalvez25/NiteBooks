import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ZoomIn, ZoomOut, Maximize2, Undo2, Redo2, Type, Image as ImageIcon, Shapes, Sticker, Eye, EyeOff, ArrowRight, Square, Circle as CircleIcon, Minus, Star } from 'lucide-react'
import { toast } from 'sonner'
import { useEditor } from '@/store/editor'
import { kdpGeometry, contentArea, fitRect } from '@/lib/geometry'
import { uid, type PageElement } from '@/lib/model'
import { Button } from '@/components/ui/button'
import { Tooltip } from '@/components/ui/primitives'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown'
import { NumberField } from '../ui'
import { PageList } from '../pages/PageList'
import { CanvasEditor } from '../pages/CanvasEditor'
import { Inspector } from '../pages/Inspector'
import { SvgLibraryDialog } from '../pages/SvgLibraryDialog'
import { confirmCurrent, generatePage, needsGeneration } from '../pages/actions'
import { bookAssetUrl, trackImage } from '@/render/assets'

export function PagesStep({ mode, onNext }: { mode: 'content' | 'extras'; onNext: () => void }) {
  const book = useEditor((s) => s.book)!
  const pageId = useEditor((s) => s.pageId)
  const selectedId = useEditor((s) => s.selectedId)
  const busy = useEditor((s) => s.busy)
  const { setPage, select, undo, redo, addElement, removeElement, updateElement } = useEditor()
  const history = useEditor((s) => (pageId ? s.history[pageId] : undefined))
  const [zoomPct, setZoomPct] = useState<number | null>(null)
  const [fitZoom, setFitZoom] = useState(1)
  const [guides, setGuides] = useState(true)
  const [svgOpen, setSvgOpen] = useState(false)
  const areaRef = useRef<HTMLDivElement>(null)

  const pages = useMemo(() => book.pages.filter((p) => (mode === 'content' ? p.role === 'content' : p.role !== 'content')), [book.pages, mode])
  const page = pages.find((p) => p.id === pageId) ?? pages[0]

  useEffect(() => {
    if (page && page.id !== pageId) setPage(page.id)
  }, [page, pageId, setPage])

  const geom = page ? kdpGeometry(book.format, book.pages.length, page.index) : null

  // Fit-to-screen zoom.
  useEffect(() => {
    const el = areaRef.current
    if (!el || !geom) return
    const calc = () => setFitZoom(Math.max(0.2, Math.min((el.clientWidth - 64) / geom.width, (el.clientHeight - 64) / geom.height)))
    calc()
    const ro = new ResizeObserver(calc)
    ro.observe(el)
    return () => ro.disconnect()
  }, [geom?.width, geom?.height])
  const zoom = zoomPct ? zoomPct / 100 : fitZoom

  const nudge = useCallback(
    (dx: number, dy: number) => {
      if (!page || !selectedId || !geom) return
      const el = page.elements.find((e) => e.id === selectedId)
      if (!el || el.locked) return
      const content = contentArea(book.format, geom.live, page)
      updateElement(page.id, el.id, (c) => {
        const base = c.props?.autoFit ? { ...content } : { x: c.x, y: c.y, w: c.w, h: c.h }
        return { ...c, ...base, x: base.x + dx, y: base.y + dy, props: { ...c.props, autoFit: false } }
      })
    },
    [page, selectedId, geom, book.format, updateElement]
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (!page) return
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        undo()
      } else if (ctrl && (e.key.toLowerCase() === 'y' || (e.key.toLowerCase() === 'z' && e.shiftKey))) {
        e.preventDefault()
        redo()
      } else if (ctrl && e.key === 'Enter') {
        e.preventDefault()
        confirmCurrent()
      } else if (ctrl && e.key.toLowerCase() === 'g') {
        e.preventDefault()
        if (needsGeneration(page)) void generatePage(page.id, { newSeed: !!page.generated })
      } else if (ctrl && e.key === '0') {
        e.preventDefault()
        setZoomPct(null)
      } else if (ctrl && (e.key === '+' || e.key === '=')) {
        e.preventDefault()
        setZoomPct(Math.min(400, Math.round(zoom * 100) + 10))
      } else if (ctrl && e.key === '-') {
        e.preventDefault()
        setZoomPct(Math.max(20, Math.round(zoom * 100) - 10))
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (!selectedId) return
        const el = page.elements.find((x) => x.id === selectedId)
        if (!el) return
        e.preventDefault()
        if (el.type === 'puzzle') toast.info('El contenido principal no se elimina; puedes regenerarlo o moverlo.')
        else if (el.locked) toast.info('El elemento está bloqueado.')
        else removeElement(page.id, el.id)
      } else if (e.key.startsWith('Arrow') && selectedId) {
        e.preventDefault()
        const step = e.shiftKey ? 10 : 1
        nudge(e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0, e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0)
      } else if (e.key === 'PageDown' || e.key === 'PageUp') {
        e.preventDefault()
        const i = pages.findIndex((p) => p.id === page.id)
        const n = pages[i + (e.key === 'PageDown' ? 1 : -1)]
        if (n) setPage(n.id)
      } else if (e.key === 'Escape') select(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [page, pages, selectedId, undo, redo, removeElement, nudge, setPage, select, zoom])

  if (!page || !geom) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <p className="max-w-md text-sm text-muted-foreground">
          {mode === 'content' ? 'El plan no tiene páginas de contenido. Vuelve al paso 1 y añade alguna.' : 'Este libro no tiene soluciones ni páginas extra. Puedes activarlas en el paso 1.'}
        </p>
        <Button onClick={onNext}>
          Continuar <ArrowRight />
        </Button>
      </div>
    )
  }

  const content = contentArea(book.format, geom.live, page)
  const center = (w: number, h: number) => ({ x: content.x + (content.w - w) / 2, y: content.y + (content.h - h) / 2, w, h })
  const add = (el: Omit<PageElement, 'id' | 'rotation' | 'locked'>) => addElement(page.id, { id: uid(), rotation: 0, locked: false, ...el })

  const addText = () => add({ type: 'text', ...center(220, 40), name: 'Texto', props: { text: 'Escribe aquí', sizePt: 16, fontId: book.format.fonts.body, align: 'center' } })
  const addShape = (shape: string) =>
    add({ type: 'shape', ...center(shape === 'line' ? 200 : 120, shape === 'line' ? 10 : 120), name: 'Forma', props: { shape, strokeWidth: 1.5, stroke: '#111111', fill: 'none' } })
  const addImage = async () => {
    const files = await window.api.dialog.openFile({ title: 'Añadir imagen', filters: [{ name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp', 'svg'] }] })
    if (!files[0]) return
    const rel = await window.api.library.importAsset(book.id, files[0])
    if (rel.toLowerCase().endsWith('.svg')) {
      add({ type: 'svg', ...center(200, 200), name: 'SVG', props: { src: rel } })
      return
    }
    const size = await trackImage(bookAssetUrl(book.id, rel))
    if (!size) return toast.error('No se pudo leer la imagen')
    const r = fitRect({ x: content.x, y: content.y, w: content.w * 0.6, h: content.h * 0.6 }, size.w / size.h)
    add({ type: 'image', ...center(r.w, r.h), name: 'Imagen', props: { src: rel, naturalW: size.w, naturalH: size.h, fit: 'contain' } })
  }

  const busyLabel = busy[page.id]
  const remaining = pages.filter((p) => p.status !== 'confirmed').length

  return (
    <div className="grid h-full grid-cols-[250px_minmax(0,1fr)_340px] grid-rows-[minmax(0,1fr)] overflow-hidden">
      <PageList pages={pages} />
      <div className="flex min-h-0 min-w-0 flex-col">
        <div className="flex h-12 shrink-0 items-center gap-1 border-b bg-background px-3">
          <Tooltip content="Deshacer (Ctrl+Z)">
            <Button variant="ghost" size="icon-sm" onClick={undo} disabled={!history?.past.length} aria-label="Deshacer" data-testid="undo">
              <Undo2 />
            </Button>
          </Tooltip>
          <Tooltip content="Rehacer (Ctrl+Y)">
            <Button variant="ghost" size="icon-sm" onClick={redo} disabled={!history?.future.length} aria-label="Rehacer" data-testid="redo">
              <Redo2 />
            </Button>
          </Tooltip>
          <div className="mx-2 h-5 w-px bg-border" />
          <Tooltip content="Añadir texto">
            <Button variant="ghost" size="sm" onClick={addText} data-testid="add-text" aria-label="Añadir texto">
              <Type /> <span className="hidden 2xl:inline">Texto</span>
            </Button>
          </Tooltip>
          <Button variant="ghost" size="sm" onClick={addImage} aria-label="Añadir imagen" title="Añadir imagen">
            <ImageIcon /> <span className="hidden 2xl:inline">Imagen</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" aria-label="Añadir forma" title="Añadir forma">
                <Shapes /> <span className="hidden 2xl:inline">Forma</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => addShape('rect')}>
                <Square /> Rectángulo
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => addShape('ellipse')}>
                <CircleIcon /> Elipse
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => addShape('line')}>
                <Minus /> Línea
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => addShape('star')}>
                <Star /> Estrella
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="ghost" size="sm" onClick={() => setSvgOpen(true)} aria-label="Añadir SVG de la biblioteca" title="Añadir SVG de la biblioteca">
            <Sticker /> <span className="hidden 2xl:inline">SVG</span>
          </Button>
          <div className="flex-1" />
          {mode === 'extras' && book.type === 'puzzles' && book.plan.solutionsMode !== 'none' && (
            <div className="mr-2 flex items-center gap-2 text-xs text-muted-foreground">
              Soluciones por página
              <NumberField
                className="h-8 w-28"
                value={book.plan.solutionsPerPage}
                min={1}
                max={12}
                onChange={(v) => useEditor.getState().applyPlan({ ...book.plan, solutionsPerPage: v })}
                ariaLabel="Soluciones por página"
              />
            </div>
          )}
          <Tooltip content={guides ? 'Ocultar guías' : 'Mostrar guías'}>
            <Button variant="ghost" size="icon-sm" onClick={() => setGuides(!guides)} aria-label="Guías">
              {guides ? <Eye /> : <EyeOff />}
            </Button>
          </Tooltip>
          <Tooltip content="Alejar (Ctrl −)">
            <Button variant="ghost" size="icon-sm" onClick={() => setZoomPct(Math.max(20, Math.round(zoom * 100) - 10))} aria-label="Alejar">
              <ZoomOut />
            </Button>
          </Tooltip>
          <NumberField className="h-8 w-28" value={Math.round(zoom * 100)} min={20} max={400} step={10} suffix="%" onChange={(v) => setZoomPct(v)} ariaLabel="Zoom" />
          <Tooltip content="Acercar (Ctrl +)">
            <Button variant="ghost" size="icon-sm" onClick={() => setZoomPct(Math.min(400, Math.round(zoom * 100) + 10))} aria-label="Acercar">
              <ZoomIn />
            </Button>
          </Tooltip>
          <Tooltip content="Ajustar a la pantalla (Ctrl 0)">
            <Button variant="ghost" size="icon-sm" onClick={() => setZoomPct(null)} aria-label="Ajustar a la pantalla">
              <Maximize2 />
            </Button>
          </Tooltip>
        </div>
        <div ref={areaRef} className="canvas-surface relative min-h-0 flex-1 overflow-auto">
          <div className="flex min-h-full min-w-full items-center justify-center p-8" style={{ width: 'max-content', height: 'max-content' }}>
            <CanvasEditor book={book} page={page} geom={geom} zoom={zoom} showGuides={guides} busyLabel={busyLabel} />
          </div>
        </div>
        <div className="flex h-11 shrink-0 items-center justify-between border-t bg-background px-4 text-xs text-muted-foreground">
          <span>
            {remaining === 0 ? 'Todas las páginas de este paso están confirmadas.' : `${remaining} página(s) por confirmar`} · Pulsa <kbd className="kbd">?</kbd> para ver los atajos
          </span>
          <Button size="sm" variant={remaining === 0 ? 'default' : 'ghost'} onClick={onNext} data-testid="pages-next">
            {mode === 'content' ? 'Soluciones y extras' : 'Ficha del libro'} <ArrowRight />
          </Button>
        </div>
      </div>
      <Inspector book={book} page={page} geom={geom} pages={pages} />
      <SvgLibraryDialog
        open={svgOpen}
        onOpenChange={setSvgOpen}
        onPick={(a) => add({ type: 'svg', ...center(140, 140), name: a.name, props: { asset: a.file } })}
      />
    </div>
  )
}
