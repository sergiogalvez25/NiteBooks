import { memo, useEffect, useMemo, useState } from 'react'
import { Check, Search } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'
import { KDP } from '@/lib/kdpSpecs'
import { kdpGeometry } from '@/lib/geometry'
import { BOOK_TYPE_LABEL, type Book, type BookFormat, type BookType, type Page } from '@/lib/model'
import { defaultParams } from '@/lib/kinds'
import { contentElement } from '@/lib/plan'
import { applyTemplate, applyTemplateCover, loadTemplates, templatesFor, type DesignTemplate } from '@/lib/templates'
import { CoverSvg } from '@/render/cover'
import { PageSvg } from '@/render/PageSvg'
import { generateViaBackend } from '../kinds/registry'
import { Segmented } from '../ui'

// ------------------------------------------------------------------ sample pages
const SAMPLE_WORDS = ['GATO', 'PERRO', 'LEON', 'TIGRE', 'OSO', 'LOBO', 'ZORRO', 'CABRA', 'VACA', 'PATO', 'RANA', 'BUHO']

function samplePage(kind: Page['kind'], role: Page['role'], index: number, params: Record<string, any>, generated: any = null): Page {
  return {
    id: `tpl-sample-${kind}`,
    index,
    role,
    status: generated ? 'generated' : 'pending',
    kind,
    key: `tpl-sample-${kind}`,
    number: 1,
    params: { ...defaultParams(kind), ...params },
    seed: 7,
    generated,
    elements: [contentElement()],
    overrides: {}
  }
}

const sampleCache = new Map<BookType, Promise<Page>>()

/** One real generated page per book type (cached for the session). */
function sampleContent(type: BookType): Promise<Page> {
  let p = sampleCache.get(type)
  if (!p) {
    p = (async () => {
      const kind = type === 'puzzles' ? 'wordsearch' : type === 'handwriting' ? 'handwriting' : 'coloring'
      const params =
        type === 'puzzles'
          ? { rows: 12, cols: 12, theme: 'Animales', wordCount: 12 }
          : type === 'handwriting'
            ? { exercise: 'words', content: 'sol\nluna\nmar\nflor', copies: 3, title: 'Palabras' }
            : { source: 'mandala', title: '', mandala: { axes: 10, layers: 5, motifs: ['petal', 'leaf', 'dots'], complexity: 2 } }
      const page = samplePage(kind, 'content', 3, params)
      try {
        const out =
          type === 'puzzles' ? await generateViaBackend('wordsearch', page, { words: SAMPLE_WORDS }) : type === 'handwriting' ? await generateViaBackend('handwriting', page) : await generateViaBackend('mandala', page)
        return { ...page, generated: out, status: 'generated' as const }
      } catch {
        sampleCache.delete(type)
        return page // placeholder preview if the backend is not ready
      }
    })()
    sampleCache.set(type, p)
  }
  return p
}

const TITLE_SAMPLE: Record<BookType, string> = {
  puzzles: 'Pasatiempos para disfrutar',
  handwriting: 'Aprendo a escribir',
  coloring: 'Mandalas para colorear'
}

// ------------------------------------------------------------------ card
const TemplateCard = memo(function TemplateCard({ book, template, colorMode, content, active, onPick }: { book: Book; template: DesignTemplate; colorMode: BookFormat['colorMode']; content: Page | null; active: boolean; onPick: () => void }) {
  const format = useMemo(() => applyTemplate(book.format, template, colorMode, book.type), [book.format, template, colorMode, book.type])
  // Sample book: this template's format and cover, the generated sample page and a sample title.
  const sampleBook = useMemo<Book>(
    () => ({
      ...book,
      format,
      cover: applyTemplateCover({ ...book.cover, generator: null }, template),
      pages: content ? [content] : [],
      metadata: { ...book.metadata, kdp: { ...book.metadata.kdp, title: TITLE_SAMPLE[book.type], subtitle: '', author: '' } }
    }),
    [book, format, template, content]
  )
  const total = Math.max(book.pages.length, KDP.minPages)
  const g3 = kdpGeometry(format, total, 3)
  const pw = 118
  return (
    <button
      type="button"
      onClick={onPick}
      data-testid={`template-${template.id}`}
      className={cn('group flex flex-col gap-2 rounded-xl border-2 bg-card p-2.5 text-left transition-colors hover:border-primary/60', active ? 'border-primary' : 'border-transparent shadow-sm')}
    >
      <div className="flex justify-center gap-1.5 rounded-lg bg-muted/60 p-2">
        <div className="page-shadow" title="Portada">
          <CoverSvg book={sampleBook} mode="thumb" part="front" pixelWidth={pw} />
        </div>
        <div className="page-shadow">{content && <PageSvg book={sampleBook} page={content} geom={g3} physicalIndex={3} mode="thumb" pixelWidth={pw} />}</div>
      </div>
      <div className="flex items-start gap-2 px-0.5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-sm font-semibold">
            {template.name}
            {active && <Check className="h-3.5 w-3.5 text-primary" />}
          </div>
          <div className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{template.description || (template.builtin ? '' : 'Plantilla propia')}</div>
        </div>
        <div className="flex shrink-0 overflow-hidden rounded">
          {(template.format.palette ?? []).slice(0, 4).map((c: string, i: number) => (
            <span key={i} className="h-3 w-3" style={{ background: c }} />
          ))}
        </div>
      </div>
    </button>
  )
})

// ------------------------------------------------------------------ dialog
export function TemplateGallery({ open, onOpenChange, book, onApply }: { open: boolean; onOpenChange: (o: boolean) => void; book: Book; onApply: (f: BookFormat, t: DesignTemplate) => void }) {
  const [templates, setTemplates] = useState<DesignTemplate[]>([])
  const [scope, setScope] = useState<BookType | 'all'>(book.type)
  const [colorMode, setColorMode] = useState<BookFormat['colorMode']>(book.format.colorMode)
  const [q, setQ] = useState('')
  const [content, setContent] = useState<Page | null>(null)

  useEffect(() => {
    if (!open) return
    setColorMode(book.format.colorMode)
    void loadTemplates().then(setTemplates)
    let alive = true
    void sampleContent(book.type).then((p) => alive && setContent(p))
    return () => {
      alive = false
    }
  }, [open, book.type]) // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return templatesFor(templates, scope).filter((t) => !needle || `${t.name} ${t.description ?? ''} ${(t.tags ?? []).join(' ')}`.toLowerCase().includes(needle))
  }, [templates, scope, q])
  const own = list.filter((t) => !t.builtin)
  const builtin = list.filter((t) => t.builtin)
  const activeId = book.format.design?.templateId

  const grid = (items: DesignTemplate[]) => (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-3">
      {items.map((t) => (
        <TemplateCard key={t.id} book={book} template={t} colorMode={colorMode} content={content} active={activeId === t.id} onPick={() => onApply(applyTemplate(book.format, t, colorMode, book.type), t)} />
      ))}
    </div>
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[88vh] max-w-[1180px] flex-col gap-4" data-testid="template-gallery">
        <DialogHeader>
          <DialogTitle>Plantillas de diseño</DialogTitle>
          <DialogDescription>Colores, tipografías, marcos, adornos y portada listos para usar. No cambian el tamaño, el sangrado ni los márgenes, y puedes retocarlo todo después.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            value={scope}
            onChange={setScope}
            testId="template-scope"
            className="w-auto"
            options={[
              { value: book.type, label: `Para ${BOOK_TYPE_LABEL[book.type].toLowerCase()}` },
              { value: 'all', label: 'Todas' }
            ]}
          />
          <Segmented
            value={colorMode}
            onChange={setColorMode}
            testId="template-color"
            className="w-auto"
            options={[
              { value: 'color', label: 'Color' },
              { value: 'bw', label: 'Blanco y negro' }
            ]}
          />
          <div className="relative ml-auto w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Buscar: navidad, mar, adultos…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar plantillas" />
          </div>
        </div>
        {colorMode === 'color' && <p className="-mt-2 text-xs text-warning">Con «Color», KDP imprime el interior a color, que es bastante más caro. En «Blanco y negro» la plantilla se convierte a grises.</p>}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1" data-testid="template-list">
          {own.length > 0 && (
            <section className="space-y-2">
              <h3 className="text-sm font-semibold">Tus plantillas</h3>
              {grid(own)}
            </section>
          )}
          <section className="space-y-2">
            <h3 className="text-sm font-semibold">
              Plantillas NiteBooks <span className="font-normal text-muted-foreground">({builtin.length})</span>
            </h3>
            {builtin.length ? grid(builtin) : <p className="text-sm text-muted-foreground">No hay plantillas que coincidan.</p>}
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
