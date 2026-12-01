import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Save, FolderOpen, AlertTriangle, Eye, EyeOff, Trash2, LayoutTemplate } from 'lucide-react'
import { TemplateGallery } from '../templates/TemplateGallery'
import { applyTemplateCover, type DesignTemplate } from '@/lib/templates'
import { toast } from 'sonner'
import { useEditor } from '@/store/editor'
import { Button } from '@/components/ui/button'
import { Input, Switch, Label, Tooltip } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { KDP, KDP_TRIMS, inToPt } from '@/lib/kdpSpecs'
import { kdpGeometry, minMargins } from '@/lib/geometry'
import { uid, type Backdrop, type BookFormat, type FrameStyle, type HeaderStyle, type Ornament, type Page } from '@/lib/model'
import { contentElement } from '@/lib/plan'
import { defaultParams } from '@/lib/kinds'
import { useFonts, fontFamily } from '@/render/fonts'
import { PageSvg } from '@/render/PageSvg'
import { FieldRow, LengthField, NumberField, Panel, Segmented } from '../ui'
import { deepMerge } from '@/lib/migrations'

type FormatTemplate = DesignTemplate

const FRAME_OPTIONS = [
  { value: 'none', label: 'Ninguno' },
  { value: 'simple', label: 'Simple' },
  { value: 'rounded', label: 'Redondeado' },
  { value: 'double', label: 'Doble' },
  { value: 'thick_thin', label: 'Grueso y fino' },
  { value: 'dashed', label: 'Discontinuo' },
  { value: 'dotted', label: 'De puntos' },
  { value: 'stitched', label: 'Pespunte' },
  { value: 'wavy', label: 'Ondulado' },
  { value: 'scallop', label: 'Festón' },
  { value: 'corners', label: 'Esquinas' },
  { value: 'decorative', label: 'Decorativo' }
]

const HEADER_OPTIONS = [
  { value: 'plain', label: 'Sencillo' },
  { value: 'underline', label: 'Subrayado' },
  { value: 'banner', label: 'Banda de color' },
  { value: 'pill', label: 'Píldora' },
  { value: 'ribbon', label: 'Cinta' },
  { value: 'tab', label: 'Pestaña' },
  { value: 'flourish', label: 'Filetes con adorno' }
]

const ORNAMENT_OPTIONS = [
  { value: 'none', label: 'Sin adornos' },
  { value: 'stars', label: 'Estrellas' },
  { value: 'sparkles', label: 'Destellos' },
  { value: 'hearts', label: 'Corazones' },
  { value: 'flowers', label: 'Flores' },
  { value: 'leaves', label: 'Hojas' },
  { value: 'bubbles', label: 'Burbujas' },
  { value: 'paws', label: 'Huellas' },
  { value: 'suns', label: 'Soles' },
  { value: 'snow', label: 'Copos de nieve' },
  { value: 'geo', label: 'Geométrico' },
  { value: 'notes', label: 'Notas musicales' }
]

const BACKDROP_OPTIONS = [
  { value: 'none', label: 'Blanco' },
  { value: 'header', label: 'Banda suave tras el título' },
  { value: 'card', label: 'Página tintada con tarjeta blanca' }
]

const SAMPLE_PAGE = (kind: Page['kind'], index: number): Page => ({
  id: `sample-${index}`,
  index,
  role: 'content',
  status: 'pending',
  kind,
  key: `sample-${index}`,
  number: index,
  params: { ...defaultParams(kind), theme: 'Tema de ejemplo' },
  seed: 1,
  generated: null,
  elements: [contentElement()],
  overrides: {}
})

function SpreadPreview() {
  const book = useEditor((s) => s.book)!
  const [guides, setGuides] = useState(true)
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(600)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const content = book.pages.filter((p) => p.role === 'content')
  const kind = content[0]?.kind ?? (book.type === 'puzzles' ? 'wordsearch' : book.type === 'handwriting' ? 'handwriting' : 'coloring')
  // Facing pages: an even (verso, left) and the following odd (recto, right).
  const firstContentIdx = content[0]?.index ?? 2
  const versoIdx = firstContentIdx % 2 === 0 ? firstContentIdx : firstContentIdx + 1
  const verso = book.pages[versoIdx - 1] ?? SAMPLE_PAGE(kind, versoIdx)
  const recto = book.pages[versoIdx] ?? SAMPLE_PAGE(kind, versoIdx + 1)
  const total = Math.max(book.pages.length, KDP.minPages)
  const gv = kdpGeometry(book.format, total, versoIdx)
  const gr = kdpGeometry(book.format, total, versoIdx + 1)
  const pw = Math.max(120, (width - 8) / 2)
  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">Vista previa · doble página</h3>
          <p className="text-xs text-muted-foreground">
            Páginas {versoIdx} y {versoIdx + 1}. <span className="text-[#6366f1]">Azul</span>: margen; <span className="text-[#10b981]">verde</span>: zona de contenido;
            gris: medianil{book.format.bleed ? '; rojo: sangrado' : ''}.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={() => setGuides(!guides)}>
          {guides ? <EyeOff /> : <Eye />} Guías
        </Button>
      </div>
      <div ref={ref} className="canvas-surface flex flex-1 items-center justify-center rounded-xl border p-6" data-testid="format-preview">
        <div className="flex page-shadow">
          <PageSvg book={book} page={{ ...verso, index: versoIdx }} geom={gv} physicalIndex={versoIdx} mode="editor" pixelWidth={pw - 24} showGuides={guides} />
          <div className="w-px bg-black/20" />
          <PageSvg book={book} page={{ ...recto, index: versoIdx + 1 }} geom={gr} physicalIndex={versoIdx + 1} mode="editor" pixelWidth={pw - 24} showGuides={guides} />
        </div>
      </div>
    </div>
  )
}

export function FormatStep({ onNext }: { onNext: () => void }) {
  const book = useEditor((s) => s.book)!
  const updateBook = useEditor((s) => s.updateBook)
  const fonts = useFonts((s) => s.fonts).filter((f) => f.commercialUse)
  const f = book.format
  const [templates, setTemplates] = useState<FormatTemplate[]>([])
  const [saveOpen, setSaveOpen] = useState(false)
  const [galleryOpen, setGalleryOpen] = useState(false)
  const [tplName, setTplName] = useState('')
  const min = minMargins(f, Math.max(book.pages.length, KDP.minPages))

  const [palettes, setPalettes] = useState<{ id: string; name: string; colors: string[] }[]>([])
  useEffect(() => {
    if (galleryOpen) return
    window.api.resources.readJson<FormatTemplate[]>('templates.json').then((t) => setTemplates(Array.isArray(t) ? t : []))
    window.api.resources.readJson<any[]>('palettes.json').then((p) => setPalettes(Array.isArray(p) ? p : []))
  }, [galleryOpen, saveOpen])

  const set = (patch: Partial<BookFormat> | ((f: BookFormat) => BookFormat)) =>
    updateBook((b) => ({ ...b, format: typeof patch === 'function' ? patch(b.format) : { ...b.format, ...patch } }))

  const custom = !KDP_TRIMS.some((t) => t.id === f.trimId)
  const fontOptions = fonts.map((x) => ({ value: x.id, label: <span style={{ fontFamily: fontFamily(x.id) }}>{x.family}</span> }))

  return (
    <div className="grid h-full grid-cols-[440px_1fr]">
      <div className="h-full space-y-4 overflow-y-auto border-r bg-muted/20 p-5">
        <div className="space-y-2 rounded-xl border bg-card p-3">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="h-4 w-4 text-primary" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">Plantilla de diseño</div>
              <div className="truncate text-xs text-muted-foreground" data-testid="current-template">
                {templates.find((t) => t.id === f.design?.templateId)?.name ?? 'Ninguna (formato propio)'}
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button className="flex-1" onClick={() => setGalleryOpen(true)} data-testid="open-templates">
              <LayoutTemplate /> Elegir plantilla
            </Button>
            <Button variant="outline" onClick={() => setSaveOpen(true)} data-testid="save-template">
              <Save /> Guardar
            </Button>
          </div>
        </div>
        <TemplateGallery
          open={galleryOpen}
          onOpenChange={setGalleryOpen}
          book={book}
          onApply={(next, t) => {
            updateBook((b) => ({ ...b, format: next, cover: applyTemplateCover(b.cover, t) }))
            setGalleryOpen(false)
            toast.success(`Plantilla «${t.name}» aplicada`)
          }}
        />

        <Panel title="Tamaño y sangrado">
          <div className="space-y-3">
            <FieldRow label="Tamaño (trim)">
              <Select
                ariaLabel="Tamaño"
                value={custom ? 'custom' : f.trimId}
                onValueChange={(id) => {
                  if (id === 'custom') return set({ trimId: 'custom' })
                  const t = KDP_TRIMS.find((x) => x.id === id)!
                  set({ trimId: t.id, trimWidthPt: inToPt(t.widthIn), trimHeightPt: inToPt(t.heightIn) })
                }}
                options={[...KDP_TRIMS.map((t) => ({ value: t.id, label: t.label })), { value: 'custom', label: 'Personalizado…' }]}
              />
            </FieldRow>
            {custom && (
              <>
                <FieldRow label="Ancho">
                  <LengthField valuePt={f.trimWidthPt} minPt={inToPt(KDP.customMinIn.w)} maxPt={inToPt(KDP.customMaxIn.w)} onChange={(v) => set({ trimWidthPt: v })} ariaLabel="Ancho" />
                </FieldRow>
                <FieldRow label="Alto">
                  <LengthField valuePt={f.trimHeightPt} minPt={inToPt(KDP.customMinIn.h)} maxPt={inToPt(KDP.customMaxIn.h)} onChange={(v) => set({ trimHeightPt: v })} ariaLabel="Alto" />
                </FieldRow>
              </>
            )}
            <FieldRow label="Sangrado" hint="Añade 0,125 in arriba, abajo y en el borde exterior. Úsalo si algo llega al borde del papel.">
              <Switch checked={f.bleed} onCheckedChange={(v) => set({ bleed: v })} data-testid="format-bleed" />
            </FieldRow>
          </div>
        </Panel>

        <Panel title="Márgenes" description="Se calculan con los mínimos de KDP según el número de páginas. Puedes ampliarlos, nunca reducirlos por debajo del mínimo. El medianil se alterna en páginas pares e impares.">
          <div className="space-y-3">
            {(
              [
                ['insidePt', 'Interior (medianil)', min.inside],
                ['outsidePt', 'Exterior', min.outside],
                ['topPt', 'Superior', min.top],
                ['bottomPt', 'Inferior', min.bottom]
              ] as const
            ).map(([k, label, m]) => (
              <FieldRow key={k} label={label}>
                <LengthField valuePt={Math.max(m, f.margins[k])} minPt={m} maxPt={inToPt(2)} onChange={(v) => set({ margins: { ...f.margins, [k]: v } })} ariaLabel={label} testId={`margin-${k}`} />
              </FieldRow>
            ))}
          </div>
        </Panel>

        <Panel title="Marco">
          <div className="space-y-3">
            <FieldRow label="Estilo">
              <Select
                ariaLabel="Estilo de marco"
                value={f.frame.style}
                onValueChange={(v) => set({ frame: { ...f.frame, style: v as FrameStyle } })}
                options={FRAME_OPTIONS}
              />
            </FieldRow>
            {f.frame.style !== 'none' && (
              <>
                <FieldRow label="Grosor" hint="Mínimo de impresión: 0,5 pt.">
                  <NumberField value={f.frame.widthPt} min={0.5} max={8} step={0.25} decimals={2} suffix="pt" onChange={(v) => set({ frame: { ...f.frame, widthPt: v } })} ariaLabel="Grosor del marco" />
                </FieldRow>
                <FieldRow label="Color">
                  <input type="color" value={f.frame.color} onChange={(e) => set({ frame: { ...f.frame, color: e.target.value } })} className="h-9 w-16 cursor-pointer rounded-md border bg-background" aria-label="Color del marco" />
                </FieldRow>
                <FieldRow label="Separación interior">
                  <NumberField value={f.frame.paddingPt} min={0} max={40} suffix="pt" onChange={(v) => set({ frame: { ...f.frame, paddingPt: v } })} ariaLabel="Separación del marco" />
                </FieldRow>
              </>
            )}
          </div>
        </Panel>

        <Panel title="Diseño" description="Adornos y fondos suaves; nunca se dibujan sobre el pasatiempo.">
          <div className="space-y-3">
            <FieldRow label="Estilo del título">
              <Select ariaLabel="Estilo del título" value={f.design.header} onValueChange={(v) => set({ design: { ...f.design, header: v as HeaderStyle } })} options={HEADER_OPTIONS} />
            </FieldRow>
            <FieldRow label="Adornos">
              <Select ariaLabel="Adornos" value={f.design.ornament} onValueChange={(v) => set({ design: { ...f.design, ornament: v as Ornament } })} options={ORNAMENT_OPTIONS} />
            </FieldRow>
            <FieldRow label="Fondo">
              <Select ariaLabel="Fondo" value={f.design.backdrop} onValueChange={(v) => set({ design: { ...f.design, backdrop: v as Backdrop } })} options={BACKDROP_OPTIONS} />
            </FieldRow>
            <FieldRow label="Color del título">
              <Segmented
                value={f.design.titleColor}
                onChange={(v) => set({ design: { ...f.design, titleColor: v } })}
                options={[
                  { value: 'ink', label: 'Tinta' },
                  { value: 'accent', label: 'Acento' }
                ]}
              />
            </FieldRow>
          </div>
        </Panel>

        <Panel title="Color">
          <div className="space-y-3">
            <Segmented
              value={f.colorMode}
              onChange={(v) => set({ colorMode: v })}
              options={[
                { value: 'bw', label: 'Blanco y negro' },
                { value: 'color', label: 'Color' }
              ]}
            />
            {f.colorMode === 'color' && (
              <div className="flex gap-2 rounded-lg bg-warning/10 p-3 text-xs text-warning">
                <AlertTriangle className="h-4 w-4 shrink-0" /> El interior a color encarece bastante la impresión en KDP. Úsalo solo si el libro lo necesita.
              </div>
            )}
            {palettes.length > 0 && (
              <FieldRow label="Aplicar paleta">
                <Select
                  ariaLabel="Aplicar paleta"
                  placeholder="Elegir de Recursos…"
                  value=""
                  onValueChange={(pid) => {
                    const pal = palettes.find((x) => x.id === pid)
                    if (pal) set({ palette: pal.colors.slice(0, 4) })
                  }}
                  options={palettes.map((x) => ({
                    value: x.id,
                    label: (
                      <span className="flex items-center gap-2">
                        <span className="flex">
                          {x.colors.slice(0, 4).map((c, i) => (
                            <span key={i} className="h-3 w-3 rounded-sm border" style={{ background: c }} />
                          ))}
                        </span>
                        {x.name}
                      </span>
                    )
                  }))}
                />
              </FieldRow>
            )}
            <FieldRow label="Paleta">
              <div className="flex gap-1.5">
                {f.palette.map((c, i) => (
                  <input
                    key={i}
                    type="color"
                    value={c}
                    aria-label={`Color ${i + 1}`}
                    onChange={(e) => set({ palette: f.palette.map((x, j) => (j === i ? e.target.value : x)) })}
                    className="h-8 w-8 cursor-pointer rounded-md border"
                  />
                ))}
              </div>
            </FieldRow>
          </div>
        </Panel>

        <Panel title="Tipografías" description="Solo fuentes con licencia para uso comercial.">
          <div className="space-y-3">
            <FieldRow label="Títulos">
              <Select ariaLabel="Fuente de títulos" value={f.fonts.title} onValueChange={(v) => set({ fonts: { ...f.fonts, title: v } })} options={fontOptions} />
            </FieldRow>
            <FieldRow label="Textos">
              <Select ariaLabel="Fuente de textos" value={f.fonts.body} onValueChange={(v) => set({ fonts: { ...f.fonts, body: v } })} options={fontOptions} />
            </FieldRow>
          </div>
        </Panel>

        <Panel title="Cabecera y pie">
          <div className="space-y-3">
            <FieldRow label="Cabecera (título)" hint="Por ejemplo: «Sopa de letras nº 12».">
              <Switch checked={f.header.show} onCheckedChange={(v) => set({ header: { ...f.header, show: v } })} />
            </FieldRow>
            {f.header.show && (
              <>
                <FieldRow label="Mostrar el tema">
                  <Switch checked={f.header.showTheme} onCheckedChange={(v) => set({ header: { ...f.header, showTheme: v } })} />
                </FieldRow>
                <FieldRow label="Tamaño">
                  <NumberField value={f.header.sizePt} min={8} max={48} suffix="pt" onChange={(v) => set({ header: { ...f.header, sizePt: v } })} ariaLabel="Tamaño de la cabecera" />
                </FieldRow>
                <FieldRow label="Alineación">
                  <Segmented value={f.header.align} onChange={(v) => set({ header: { ...f.header, align: v } })} options={[{ value: 'center', label: 'Centrada' }, { value: 'left', label: 'Izquierda' }]} />
                </FieldRow>
              </>
            )}
            <FieldRow label="Pie de página">
              <Switch checked={f.footer.show} onCheckedChange={(v) => set({ footer: { ...f.footer, show: v } })} />
            </FieldRow>
            {f.footer.show && (
              <FieldRow label="Texto del pie">
                <Input value={f.footer.text} onChange={(e) => set({ footer: { ...f.footer, text: e.target.value } })} placeholder="Por ejemplo, el nombre de la serie" />
              </FieldRow>
            )}
          </div>
        </Panel>

        <Panel title="Números de página">
          <div className="space-y-3">
            <FieldRow label="Mostrar">
              <Switch checked={f.pageNumbers.show} onCheckedChange={(v) => set({ pageNumbers: { ...f.pageNumbers, show: v } })} />
            </FieldRow>
            {f.pageNumbers.show && (
              <>
                <FieldRow label="Posición">
                  <Select
                    ariaLabel="Posición del número"
                    value={f.pageNumbers.position}
                    onValueChange={(v) => set({ pageNumbers: { ...f.pageNumbers, position: v } })}
                    options={[
                      { value: 'bottom-center', label: 'Abajo, centrado' },
                      { value: 'bottom-outside', label: 'Abajo, exterior' },
                      { value: 'top-outside', label: 'Arriba, exterior' }
                    ]}
                  />
                </FieldRow>
                <FieldRow label="Estilo">
                  <Select
                    ariaLabel="Estilo del número"
                    value={f.pageNumbers.style}
                    onValueChange={(v) => set({ pageNumbers: { ...f.pageNumbers, style: v } })}
                    options={[
                      { value: 'plain', label: '12' },
                      { value: 'dashes', label: '— 12 —' },
                      { value: 'circle', label: '⓬ En círculo' },
                      { value: 'badge', label: 'Círculo de color' },
                      { value: 'pill', label: 'Píldora de color' },
                      { value: 'page_n', label: 'Página 12' }
                    ]}
                  />
                </FieldRow>
                <FieldRow label="Empezar a numerar en la página">
                  <NumberField value={f.pageNumbers.startPage} min={1} max={50} onChange={(v) => set({ pageNumbers: { ...f.pageNumbers, startPage: v } })} ariaLabel="Página inicial" />
                </FieldRow>
                <FieldRow label="Ocultar en páginas extra">
                  <Switch checked={f.pageNumbers.hideOnExtras} onCheckedChange={(v) => set({ pageNumbers: { ...f.pageNumbers, hideOnExtras: v } })} />
                </FieldRow>
                <FieldRow label="Tamaño">
                  <NumberField value={f.pageNumbers.sizePt} min={7} max={24} suffix="pt" onChange={(v) => set({ pageNumbers: { ...f.pageNumbers, sizePt: v } })} ariaLabel="Tamaño del número" />
                </FieldRow>
              </>
            )}
          </div>
        </Panel>
        <Button className="w-full" size="lg" onClick={onNext} data-testid="format-next">
          Continuar con las páginas <ArrowRight />
        </Button>
      </div>
      <div className="min-w-0 p-6">
        <SpreadPreview />
      </div>

      <Dialog open={saveOpen} onOpenChange={setSaveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Guardar formato como plantilla</DialogTitle>
            <DialogDescription>Podrás aplicarla a otros libros desde este paso o gestionarla en Recursos.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="tpl-name">Nombre</Label>
            <Input id="tpl-name" value={tplName} onChange={(e) => setTplName(e.target.value)} placeholder="Por ejemplo: Letra grande 8,5×11" data-testid="template-name" />
          </div>
          {templates.some((t) => !t.builtin) && (
            <ul className="max-h-40 divide-y overflow-y-auto rounded-md border text-sm">
              {templates.filter((t) => !t.builtin).map((t) => (
                <li key={t.id} className="flex items-center justify-between px-3 py-1.5">
                  <span className="flex items-center gap-2">
                    <FolderOpen className="h-3.5 w-3.5 text-muted-foreground" /> {t.name}
                  </span>
                  <Tooltip content="Eliminar plantilla">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Eliminar ${t.name}`}
                      onClick={async () => {
                        const next = templates.filter((x) => x.id !== t.id)
                        await window.api.resources.writeJson('templates.json', next)
                        await window.api.resources.markRemoved('templates.json', t.id)
                        setTemplates(next)
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </Tooltip>
                </li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={!tplName.trim()}
              data-testid="template-save-confirm"
              onClick={async () => {
                const next = [...templates, { id: uid(), name: tplName.trim(), format: f }]
                await window.api.resources.writeJson('templates.json', next)
                setTemplates(next)
                setSaveOpen(false)
                setTplName('')
                toast.success('Plantilla guardada')
              }}
            >
              <Save /> Guardar plantilla
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
