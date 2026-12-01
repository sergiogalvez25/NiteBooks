import { useEffect, useMemo, useState } from 'react'
import { CheckCircle2, AlertTriangle, XCircle, Download, FolderOpen, FileText, Loader2, FileCheck2, History, Save } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { useEditor } from '@/store/editor'
import { useFonts } from '@/render/fonts'
import { preflight, type CheckLevel } from '@/lib/preflight'
import { Button } from '@/components/ui/button'
import { Badge, Checkbox, Label } from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/ui/dialog'
import { cn, formatDate } from '@/lib/utils'
import type { ExportResultDTO } from '@/shared/api'
import { PageThumb } from '../pages/PageThumb'
import { MeasuredSize, Measures } from '@/components/Measures'
import { PACK_LABEL, exportMarketing, type MarketingOptions } from '@/marketing/exportMarketing'
import { Panel } from '../ui'

const ICON: Record<CheckLevel, React.ReactNode> = {
  ok: <CheckCircle2 className="h-4 w-4 text-success" />,
  warning: <AlertTriangle className="h-4 w-4 text-warning" />,
  error: <XCircle className="h-4 w-4 text-destructive" />
}

const TARGET_LABEL = { kdp: 'Interior KDP', cover: 'Portada KDP', a4: 'Imprimible A4', letter: 'Imprimible Carta', metadata: 'Ficha (txt + json)', images: 'Imágenes de muestra', etsy: 'Pack para Etsy' } as const

export function ReviewStep({ onGoStep }: { onGoStep: (n: number) => void }) {
  const book = useEditor((s) => s.book)!
  const { setPage, saveNow, updateBook } = useEditor()
  const navigate = useNavigate()
  const allConfirmed = book.pages.every((p) => p.status === 'confirmed')

  /** Save the reviewed book and go back to the library; it can be exported later from there. */
  const saveAndClose = async () => {
    if (allConfirmed && book.status !== 'exported') updateBook((b) => ({ ...b, status: 'complete' }))
    await saveNow()
    toast.success(allConfirmed ? 'Libro guardado como completo. Puedes exportarlo desde el Dashboard.' : 'Libro guardado.')
    navigate('/')
  }
  const fonts = useFonts((s) => s.fonts)
  const checks = useMemo(() => preflight(book, fonts), [book, fonts])
  const [targets, setTargets] = useState({ kdp: true, cover: !!book.cover.generator?.enabled, a4: false, letter: false })
  const [includeSolutions, setIncludeSolutions] = useState(true)
  const [singleSided, setSingleSided] = useState(false)
  const [printableCover, setPrintableCover] = useState(true)
  const [printableThanks, setPrintableThanks] = useState(true)
  const [metadata, setMetadata] = useState(true)
  const [pack, setPack] = useState<MarketingOptions>({ images: false, etsy: false })
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')
  const [result, setResult] = useState<ExportResultDTO | null>(null)
  const [confirmAnyway, setConfirmAnyway] = useState(false)
  const errors = checks.filter((c) => c.level === 'error')

  useEffect(() => window.api.exporter.onProgress(setProgress), [])

  const run = async () => {
    const t = (Object.keys(targets) as (keyof typeof targets)[]).filter((k) => targets[k] && (k !== 'cover' || !!book.cover.generator?.enabled))
    if (pack.etsy) for (const k of ['a4', 'letter'] as const) if (!t.includes(k)) t.push(k)
    if (!t.length && !metadata && !pack.images) return toast.error('Elige al menos un formato de exportación.')
    setRunning(true)
    setResult(null)
    try {
      await saveNow()
      const r = await window.api.exporter.run(book.id, { targets: t, includeSolutions, singleSided, metadata, printableCover, printableThanks })
      if (pack.images || pack.etsy) r.files.push(...(await exportMarketing(useEditor.getState().book!, pack, setProgress)))
      setResult({ ...r })
      // Reload to pick up export history and status from disk.
      const fresh = await window.api.library.get(book.id)
      useEditor.setState((s) => ({ book: s.book ? { ...s.book, exports: fresh.exports, status: fresh.status } : s.book }))
      if (r.ok) toast.success('Exportación completada')
      else toast.warning('Exportación completada con avisos')
    } catch (e: any) {
      toast.error('La exportación falló', { description: e?.message })
    } finally {
      setRunning(false)
      setProgress('')
    }
  }

  const goTo = (pageIndex: number) => {
    const p = book.pages[pageIndex - 1]
    if (!p) return
    setPage(p.id)
    onGoStep(p.role === 'content' ? 3 : 4)
  }

  return (
    <div className="grid h-full grid-cols-[1fr_400px]">
      <div className="h-full overflow-y-auto p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Vista general</h2>
            <p className="text-xs text-muted-foreground">{book.pages.length} páginas. Haz clic en una para editarla.</p>
          </div>
        </div>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-4" data-testid="overview-grid">
          {book.pages.map((p) => (
            <button key={p.id} onClick={() => goTo(p.index)} className="group text-left" style={{ contentVisibility: 'auto', containIntrinsicSize: '130px 200px' }}>
              <div className={cn('overflow-hidden rounded border bg-white shadow-sm transition-all group-hover:shadow-md', p.status !== 'confirmed' && 'ring-2 ring-warning/60')}>
                <PageThumb book={book} page={p} width={130} total={book.pages.length} format={book.format} />
              </div>
              <div className="mt-1 flex items-center gap-1 text-[11px]">
                {p.status === 'confirmed' ? <CheckCircle2 className="h-3 w-3 text-success" /> : <AlertTriangle className="h-3 w-3 text-warning" />}
                <span className="tabular-nums text-muted-foreground">{p.index}</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <aside className="h-full space-y-4 overflow-y-auto border-l bg-muted/20 p-5">
        <Panel title="Comprobación previa">
          <ul className="space-y-2.5" data-testid="preflight">
            {checks.map((c) => (
              <li key={c.id} className="flex gap-2.5" data-level={c.level} data-check={c.id}>
                <span className="mt-0.5">{ICON[c.level]}</span>
                <div className="min-w-0 flex-1 text-sm">
                  <div className="font-medium">{c.label}</div>
                  {c.detail && <div className="text-xs text-muted-foreground">{c.detail}</div>}
                  {c.pages && c.pages.length > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {c.pages.slice(0, 12).map((n) => (
                        <button key={n} onClick={() => goTo(n)} className="rounded bg-muted px-1.5 py-0.5 text-[10px] tabular-nums hover:bg-accent">
                          p. {n}
                        </button>
                      ))}
                      {c.pages.length > 12 && <span className="text-[10px] text-muted-foreground">+{c.pages.length - 12}</span>}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Tamaño del libro">
          <Measures book={book} />
        </Panel>

        <Panel title="Exportar">
          <div className="space-y-3">
            {(['kdp', 'cover', 'a4', 'letter'] as const).filter((t) => t !== 'cover' || book.cover.generator?.enabled).map((t) => (
              <label key={t} className="flex items-center gap-2.5 text-sm">
                <Checkbox checked={targets[t]} onCheckedChange={(v) => setTargets({ ...targets, [t]: v === true })} data-testid={`export-${t}`} />
                {t === 'kdp' ? 'PDF interior KDP (tamaño exacto, medianil alterno)' : t === 'cover' ? 'PDF de portada KDP (contraportada, lomo y portada)' : t === 'a4' ? 'PDF imprimible A4' : 'PDF imprimible Carta'}
              </label>
            ))}
            <label className="flex items-center gap-2.5 text-sm">
              <Checkbox checked={metadata} onCheckedChange={(v) => setMetadata(v === true)} data-testid="export-metadata" />
              Ficha en .txt y .json
            </label>
            <div className="border-t pt-2.5 text-xs font-medium text-muted-foreground">Para vender</div>
            {(['images', 'etsy'] as const).map((k) => (
              <label key={k} className="flex items-center gap-2.5 text-sm">
                <Checkbox checked={pack[k]} onCheckedChange={(v) => setPack({ ...pack, [k]: v === true })} data-testid={`export-${k}`} />
                {PACK_LABEL[k]}
              </label>
            ))}
            {(targets.a4 || targets.letter || pack.etsy) && (
              <div className="ml-6 space-y-2 rounded-lg bg-muted/60 p-3">
                <Label className="text-xs text-muted-foreground">Opciones del imprimible</Label>
                {book.type === 'puzzles' && (
                  <label className="flex items-center gap-2.5 text-sm">
                    <Checkbox checked={includeSolutions} onCheckedChange={(v) => setIncludeSolutions(v === true)} /> Incluir soluciones
                  </label>
                )}
                <label className="flex items-center gap-2.5 text-sm">
                  <Checkbox checked={singleSided} onCheckedChange={(v) => setSingleSided(v === true)} /> A una cara (sin reversos ni páginas en blanco)
                </label>
                  <label className="flex items-center gap-2.5 text-sm">
                    <Checkbox checked={printableCover} onCheckedChange={(v) => setPrintableCover(v === true)} data-testid="printable-cover" /> Portada al principio
                  </label>
                  <label className="flex items-center gap-2.5 text-sm">
                    <Checkbox checked={printableThanks} onCheckedChange={(v) => setPrintableThanks(v === true)} data-testid="printable-thanks" /> Página final de agradecimiento y uso personal
                  </label>
              </div>
            )}
            <Button className="w-full" size="lg" disabled={running} onClick={() => (errors.length ? setConfirmAnyway(true) : run())} data-testid="export-run">
              {running ? <Loader2 className="animate-spin" /> : <Download />} {running ? progress || 'Exportando…' : 'Exportar'}
            </Button>
            <Button className="w-full" variant="outline" disabled={running} onClick={() => void saveAndClose()} data-testid="save-no-export">
              <Save /> Guardar sin exportar
            </Button>
            <p className="text-center text-[11px] text-muted-foreground">Podrás exportarlo cuando quieras desde el Dashboard («Exportar» en la tarjeta del libro).</p>
          </div>
        </Panel>

        {result && (
          <Panel title="Resultado" actions={<Button size="sm" variant="ghost" onClick={() => window.api.library.openFolder(book.id, 'exports')}><FolderOpen /> Abrir carpeta</Button>}>
            <ul className="space-y-3" data-testid="export-result">
              {(['images', 'etsy'] as const).map((k) => {
                const group = result.files.filter((f) => f.target === k)
                if (!group.length) return null
                return (
                  <li key={k} className="rounded-lg border bg-background p-3" data-target={k} data-count={group.length}>
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <FileCheck2 className="h-4 w-4" /> {TARGET_LABEL[k]} · {group.length} archivos
                    </div>
                    <button className="mt-1 block text-left text-[11px] text-muted-foreground hover:underline" onClick={() => window.api.shell.showItem(group[0].file)}>
                      Ver en la carpeta
                    </button>
                    {group.filter((f) => f.note).map((f) => (
                      <div key={f.file} className="mt-1 text-xs text-warning">{f.file.split(/[\\/]/).pop()}: {f.note}</div>
                    ))}
                  </li>
                )
              })}
              {result.files.filter((f) => f.target !== 'images' && f.target !== 'etsy').map((f) => (
                <li key={f.file} className="rounded-lg border bg-background p-3" data-target={f.target} data-ok={f.validation ? String(f.validation.ok) : 'na'}>
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {f.target === 'metadata' ? <FileText className="h-4 w-4" /> : <FileCheck2 className="h-4 w-4" />}
                    {TARGET_LABEL[f.target]}
                    {f.validation && <Badge variant={f.validation.ok ? 'success' : 'warning'} className="ml-auto">{f.validation.ok ? 'OK' : 'Avisos'}</Badge>}
                  </div>
                  <button className="mt-1 block max-w-full truncate text-left text-[11px] text-muted-foreground hover:underline" onClick={() => window.api.shell.showItem(f.file)} title={f.file}>
                    {f.file.split(/[\\/]/).pop()}
                  </button>
                  {f.validation && (
                    <div className="mt-2 space-y-1 text-xs">
                      <MeasuredSize file={f} />
                      <div className="text-muted-foreground">
                        {f.validation.fonts.length} fuentes
                        {f.validation.fonts.every((x) => x.embedded) ? ' incrustadas' : ''}
                      </div>
                      {[...f.validation.errors, ...f.validation.warnings].map((w, i) => (
                        <div key={i} className="flex gap-1.5 text-warning">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" /> {w}
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {book.exports.length > 0 && (
          <Panel title={<span className="flex items-center gap-2"><History className="h-4 w-4" /> Historial de exportaciones</span>}>
            <ul className="space-y-1.5 text-xs" data-testid="export-history">
              {book.exports.slice(0, 12).map((x) => (
                <li key={x.id} className="flex items-center gap-2">
                  {x.ok ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <AlertTriangle className="h-3.5 w-3.5 text-warning" />}
                  <span className="font-medium">{TARGET_LABEL[x.target]}</span>
                  <span className="text-muted-foreground">{x.pages ? `${x.pages} p.` : ''}</span>
                  <span className="ml-auto text-muted-foreground">{formatDate(x.at)}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </aside>
      <ConfirmDialog
        open={confirmAnyway}
        onOpenChange={setConfirmAnyway}
        title="La comprobación previa tiene errores"
        description={errors.map((e) => `${e.label}: ${e.detail ?? ''}`).join(' · ')}
        confirmLabel="Exportar igualmente"
        onConfirm={() => void run()}
      />
    </div>
  )
}
