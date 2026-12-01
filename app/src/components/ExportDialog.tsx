import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CheckCircle2, Download, FileCheck2, FileText, FolderOpen, Loader2, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import type { Book } from '@/lib/model'
import { preflight } from '@/lib/preflight'
import { useFonts } from '@/render/fonts'
import { useApp } from '@/store/app'
import type { ExportResultDTO } from '@/shared/api'
import { Button } from './ui/button'
import { Badge, Checkbox, Label } from './ui/primitives'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { MeasuredSize, Measures } from './Measures'
import { PACK_LABEL, exportMarketing, type MarketingOptions } from '@/marketing/exportMarketing'

type Target = 'kdp' | 'cover' | 'a4' | 'letter'

const LABEL: Record<Target | 'metadata' | 'images' | 'etsy', string> = {
  images: 'Imagen',
  etsy: 'Pack Etsy',
  kdp: 'PDF interior KDP',
  cover: 'PDF de portada KDP',
  a4: 'PDF imprimible A4',
  letter: 'PDF imprimible Carta',
  metadata: 'Ficha (txt + json)'
}

/** Export a saved book straight from the library, without opening the editor. */
export function ExportDialog({ bookId, open, onOpenChange }: { bookId: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const fonts = useFonts((s) => s.fonts)
  const refreshBooks = useApp((s) => s.refreshBooks)
  const [book, setBook] = useState<Book | null>(null)
  const [targets, setTargets] = useState<Record<Target, boolean>>({ kdp: true, cover: false, a4: false, letter: false })
  const [metadata, setMetadata] = useState(true)
  const [pack, setPack] = useState<MarketingOptions>({ images: false, etsy: false })
  const [includeSolutions, setIncludeSolutions] = useState(true)
  const [singleSided, setSingleSided] = useState(false)
  const [printableCover, setPrintableCover] = useState(true)
  const [printableThanks, setPrintableThanks] = useState(true)
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState('')
  const [result, setResult] = useState<ExportResultDTO | null>(null)

  useEffect(() => {
    if (!open) return
    setResult(null)
    void window.api.library.get(bookId).then((b) => {
      setBook(b)
      setTargets({ kdp: true, cover: !!b.cover.generator?.enabled, a4: false, letter: false })
    })
  }, [open, bookId])
  useEffect(() => window.api.exporter.onProgress(setProgress), [])

  const checks = useMemo(() => (book ? preflight(book, fonts) : []), [book, fonts])
  const errors = checks.filter((c) => c.level === 'error')
  const warnings = checks.filter((c) => c.level === 'warning')
  const pending = book ? book.pages.filter((p) => p.status !== 'confirmed').length : 0

  const run = async () => {
    if (!book) return
    const t = (Object.keys(targets) as Target[]).filter((k) => targets[k] && (k !== 'cover' || !!book.cover.generator?.enabled))
    // The Etsy pack ships the printables: make sure A4 and Letter are exported too.
    if (pack.etsy) for (const k of ['a4', 'letter'] as const) if (!t.includes(k)) t.push(k)
    if (!t.length && !metadata) return toast.error('Elige al menos un formato.')
    setRunning(true)
    setResult(null)
    try {
      const r = await window.api.exporter.run(book.id, { targets: t, includeSolutions, singleSided, metadata, printableCover, printableThanks })
      if (pack.images || pack.etsy) r.files.push(...(await exportMarketing(await window.api.library.get(book.id), pack, setProgress)))
      setResult({ ...r })
      await refreshBooks()
      if (r.ok) toast.success('Exportación completada')
      else toast.warning('Exportación completada con avisos')
    } catch (e: any) {
      toast.error('La exportación falló', { description: e?.message })
    } finally {
      setRunning(false)
      setProgress('')
    }
  }

  const options: Target[] = ['kdp', ...(book?.cover.generator?.enabled ? (['cover'] as Target[]) : []), 'a4', 'letter']

  return (
    <Dialog open={open} onOpenChange={(o) => !running && onOpenChange(o)}>
      <DialogContent className="max-w-[560px]" data-testid="export-dialog">
        <DialogHeader>
          <DialogTitle>Exportar «{book?.metadata.kdp.title || '…'}»</DialogTitle>
          <DialogDescription>Los archivos se guardan en «Exportados» → «{book?.metadata.kdp.title || '…'}», dentro de tu carpeta NiteBooks.</DialogDescription>
        </DialogHeader>
        {book && (
          <div className="space-y-4">
            <div className="space-y-1.5 text-sm" data-testid="export-dialog-checks">
              {errors.length === 0 && pending === 0 && (
                <div className="flex items-center gap-2 text-success">
                  <CheckCircle2 className="h-4 w-4" /> Todas las páginas confirmadas y comprobación previa correcta.
                </div>
              )}
              {pending > 0 && (
                <div className="flex items-center gap-2 text-warning">
                  <AlertTriangle className="h-4 w-4" /> Quedan {pending} página(s) sin confirmar.
                </div>
              )}
              {errors.map((c) => (
                <div key={c.id} className="flex gap-2 text-destructive">
                  <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {c.label}
                  {c.detail ? `: ${c.detail}` : ''}
                </div>
              ))}
              {warnings.slice(0, 3).map((c) => (
                <div key={c.id} className="flex gap-2 text-warning">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> {c.label}
                  {c.detail ? `: ${c.detail}` : ''}
                </div>
              ))}
            </div>
            <div className="rounded-lg border p-3">
              <Measures book={book} />
            </div>
            <div className="space-y-2.5 rounded-lg border p-3">
              {options.map((t) => (
                <label key={t} className="flex items-center gap-2.5 text-sm">
                  <Checkbox checked={targets[t]} onCheckedChange={(v) => setTargets({ ...targets, [t]: v === true })} data-testid={`export-dialog-${t}`} />
                  {LABEL[t]}
                </label>
              ))}
              <label className="flex items-center gap-2.5 text-sm">
                <Checkbox checked={metadata} onCheckedChange={(v) => setMetadata(v === true)} />
                {LABEL.metadata}
              </label>
              <div className="border-t pt-2.5 text-xs font-medium text-muted-foreground">Para vender</div>
              {(['images', 'etsy'] as const).map((k) => (
                <label key={k} className="flex items-center gap-2.5 text-sm">
                  <Checkbox checked={pack[k]} onCheckedChange={(v) => setPack({ ...pack, [k]: v === true })} data-testid={`export-dialog-${k}`} />
                  {PACK_LABEL[k]}
                </label>
              ))}
              {(targets.a4 || targets.letter || pack.etsy) && (
                <div className="ml-6 space-y-2 rounded-md bg-muted/60 p-2.5">
                  <Label className="text-xs text-muted-foreground">Opciones del imprimible</Label>
                  {book.type === 'puzzles' && (
                    <label className="flex items-center gap-2.5 text-sm">
                      <Checkbox checked={includeSolutions} onCheckedChange={(v) => setIncludeSolutions(v === true)} /> Incluir soluciones
                    </label>
                  )}
                  <label className="flex items-center gap-2.5 text-sm">
                    <Checkbox checked={singleSided} onCheckedChange={(v) => setSingleSided(v === true)} /> A una cara
                  </label>
                  <label className="flex items-center gap-2.5 text-sm">
                    <Checkbox checked={printableCover} onCheckedChange={(v) => setPrintableCover(v === true)} data-testid="printable-cover" /> Portada al principio
                  </label>
                  <label className="flex items-center gap-2.5 text-sm">
                    <Checkbox checked={printableThanks} onCheckedChange={(v) => setPrintableThanks(v === true)} data-testid="printable-thanks" /> Página final de agradecimiento y uso personal
                  </label>
                </div>
              )}
            </div>
            {result && (
              <ul className="space-y-2" data-testid="export-dialog-result">
                {(['images', 'etsy'] as const).map((k) => {
                  const group = result.files.filter((f) => f.target === k)
                  if (!group.length) return null
                  const notes = group.filter((f) => f.note)
                  return (
                    <li key={k} className="space-y-1 rounded-md border px-3 py-2 text-sm" data-target={k} data-count={group.length}>
                      <div className="flex items-center gap-2">
                        <FileCheck2 className="h-4 w-4" />
                        <button className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => window.api.shell.showItem(group[0].file)}>
                          {k === 'etsy' ? 'Pack para Etsy' : 'Imágenes de muestra'} · {group.length} archivos
                        </button>
                        <Badge variant={notes.length ? 'warning' : 'success'}>{notes.length ? 'Avisos' : 'OK'}</Badge>
                      </div>
                      {notes.map((f) => (
                        <div key={f.file} className="text-xs text-warning">
                          {f.file.split(/[\\/]/).pop()}: {f.note}
                        </div>
                      ))}
                    </li>
                  )
                })}
                {result.files.filter((f) => f.target !== 'images' && f.target !== 'etsy').map((f) => (
                  <li key={f.file} className="space-y-1 rounded-md border px-3 py-2 text-sm" data-target={f.target} data-ok={f.validation ? String(f.validation.ok) : 'na'}>
                    <div className="flex items-center gap-2">
                      {f.target === 'metadata' ? <FileText className="h-4 w-4" /> : <FileCheck2 className="h-4 w-4" />}
                      <button className="min-w-0 flex-1 truncate text-left hover:underline" onClick={() => window.api.shell.showItem(f.file)} title={f.file}>
                        {LABEL[f.target]}
                      </button>
                      {f.validation && <Badge variant={f.validation.ok ? 'success' : 'warning'}>{f.validation.ok ? 'OK' : 'Avisos'}</Badge>}
                    </div>
                    <MeasuredSize file={f} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <DialogFooter>
          {result && (
            <Button variant="outline" onClick={() => window.api.library.openFolder(bookId, 'exports')}>
              <FolderOpen /> Abrir carpeta
            </Button>
          )}
          <Button disabled={!book || running} onClick={run} data-testid="export-dialog-run">
            {running ? <Loader2 className="animate-spin" /> : <Download />} {running ? progress || 'Exportando…' : errors.length ? 'Exportar igualmente' : 'Exportar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
