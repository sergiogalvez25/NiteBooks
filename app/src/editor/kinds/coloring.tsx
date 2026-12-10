import { useState } from 'react'
import { ImagePlus, Sparkles, Wand2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge, Checkbox, Field, Input, Label, Slider } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { backendPost } from '@/lib/backendClient'
import { contentArea, kdpGeometry } from '@/lib/geometry'
import { PRINT_MIN } from '@/lib/kdpSpecs'
import type { Book, Page } from '@/lib/model'
import { useEditor } from '@/store/editor'
import { Segmented } from '../ui'
import { generateViaBackend, registerKind, type KindFormProps } from './registry'
import { CleanupDialog, type CleanupParams } from './CleanupDialog'
import { generatePage } from '../pages/actions'
import { countsWithoutPage } from './sources'
import { MANDALA_STYLES, MANDALA_STYLE_OPTIONS, isClassicMandala } from '@/lib/mandalaStyles'

const CHRISTMAS_MOTIFS = [
  ['auto', 'Al azar (según la semilla)'],
  ['tree', 'Árbol de Navidad'],
  ['snowman', 'Muñeco de nieve'],
  ['gifts', 'Regalos'],
  ['ornaments', 'Bolas de Navidad'],
  ['candycane', 'Bastones de caramelo'],
  ['bells', 'Campanas'],
  ['snowflake', 'Copo de nieve'],
  ['stocking', 'Calcetín navideño'],
  ['star', 'Estrella'],
  ['house', 'Casita de jengibre'],
  ['wreath', 'Corona navideña'],
  ['candles', 'Velas'],
  ['gingerbread', 'Galleta de jengibre'],
  ['mug', 'Taza de chocolate']
] as const

const MOTIFS = [
  ['petal', 'Pétalos'],
  ['leaf', 'Hojas'],
  ['drop', 'Gotas'],
  ['arc', 'Arcos'],
  ['dots', 'Puntos']
] as const

const AXES_OPTIONS = [{ value: '0', label: 'Automático (según el estilo)' }, ...[6, 8, 10, 12, 16, 18, 24].map((n) => ({ value: String(n), label: String(n) }))]
const RINGS_OPTIONS = [{ value: '0', label: 'Automático (según la complejidad)' }, ...[3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({ value: String(n), label: String(n) }))]

function SliderRow({ label, value, min, max, step = 1, onChange, suffix }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; suffix?: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs">
        <Label className="text-xs">{label}</Label>
        <span className="tabular-nums text-muted-foreground">
          {value}
          {suffix}
        </span>
      </div>
      <Slider min={min} max={max} step={step} value={[value]} onValueChange={([v]) => onChange(v)} aria-label={label} />
    </div>
  )
}

function contentAspect(book: Book, page: Page): number {
  const g = kdpGeometry(book.format, book.pages.length, page.index)
  const c = contentArea(book.format, g.live, page)
  const titleH = page.params.title && !book.format.header.show ? 34 : 0
  const phraseH = page.params.phrase ? 40 : 0
  return c.w / Math.max(1, c.h - titleH - phraseH)
}

/** containsAI = some coloring page currently shows an imported image marked as AI. */
function setBookAI() {
  const st = useEditor.getState()
  const b = st.book
  if (!b) return
  const ai =
    b.pages.some((p) => p.kind === 'coloring' && p.params?.source === 'import' && p.params?.aiGenerated === true) ||
    b.pages.some((p) => p.kind === 'cover_image' && p.params?.aiGenerated === true)
  if (ai !== b.containsAI) st.updateBook((x) => ({ ...x, containsAI: ai }))
}

function ColoringForm({ page, book, setParams }: KindFormProps) {
  const p = page.params
  const [dialog, setDialog] = useState(false)
  const m = p.mandala ?? {}
  const pt = p.pattern ?? {}
  const xm = p.christmas ?? {}
  const motifs: string[] = m.motifs ?? []
  const classic = isClassicMandala(m)
  const styleInfo = MANDALA_STYLES.find((s) => s.id === m.style)

  const importImage = async () => {
    const f = await window.api.dialog.openFile({ title: 'Importar imagen para colorear', filters: [{ name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] })
    if (!f[0]) return
    const rel = await window.api.library.importAsset(book.id, f[0])
    setParams({ source: 'import', importFile: rel, aiGenerated: null })
    setDialog(true)
  }

  return (
    <div className="space-y-4">
      <Field label="Origen de la imagen">
        <Segmented
          value={p.source}
          onChange={(v) => {
            setParams({ source: v })
            setTimeout(setBookAI)
          }}
          options={[
            { value: 'mandala', label: 'Mandala' },
            { value: 'pattern', label: 'Patrón' },
            { value: 'christmas', label: 'Navidad' },
            { value: 'import', label: 'Importar' }
          ]}
          testId="coloring-source"
        />
      </Field>

      {p.source === 'mandala' && (
        <div className="space-y-4">
          <Field label="Estilo">
            <Select value={m.style ?? 'clasico'} onValueChange={(v) => setParams({ mandala: { ...m, style: v } })} options={MANDALA_STYLE_OPTIONS} ariaLabel="Estilo del mandala" />
          </Field>
          {styleInfo && <p className="text-xs text-muted-foreground">{styleInfo.description}</p>}
          {!classic && (
            <>
              <Field label="Ejes de simetría">
                <Select value={String(m.axes || 0)} onValueChange={(v) => setParams({ mandala: { ...m, axes: Number(v) } })} options={AXES_OPTIONS} ariaLabel="Ejes de simetría" />
              </Field>
              <Field label="Anillos">
                <Select value={String(m.layers || 0)} onValueChange={(v) => setParams({ mandala: { ...m, layers: Number(v) } })} options={RINGS_OPTIONS} ariaLabel="Anillos" />
              </Field>
            </>
          )}
          {classic && (
            <>
              <SliderRow label="Ejes de simetría" value={m.axes || 12} min={4} max={36} onChange={(v) => setParams({ mandala: { ...m, axes: v } })} />
              <SliderRow label="Capas" value={m.layers || 6} min={2} max={10} onChange={(v) => setParams({ mandala: { ...m, layers: v } })} />
            </>
          )}
          <SliderRow label="Complejidad" value={m.complexity ?? 3} min={1} max={5} onChange={(v) => setParams({ mandala: { ...m, complexity: v } })} />
          {classic && (
            <div className="space-y-2">
              <Label>Motivos</Label>
              <div className="grid grid-cols-2 gap-2 text-sm">
                {MOTIFS.map(([k, l]) => (
                  <label key={k} className="flex items-center gap-2">
                    <Checkbox checked={motifs.includes(k)} onCheckedChange={(v) => setParams({ mandala: { ...m, motifs: v ? [...motifs, k] : motifs.filter((x) => x !== k) } })} /> {l}
                  </label>
                ))}
              </div>
            </div>
          )}
          {!classic && page.generated?.items?.[0]?.style && (
            <p className="text-xs text-muted-foreground" data-testid="mandala-used">
              Generado con el estilo «{MANDALA_STYLES.find((s) => s.id === page.generated.items[0].style)?.name ?? page.generated.items[0].style}».
            </p>
          )}
        </div>
      )}

      {p.source === 'pattern' && (
        <div className="space-y-4">
          <Field label="Teselación">
            <Select
              ariaLabel="Teselación"
              value={pt.tiling ?? 'hexagon'}
              onValueChange={(v) => setParams({ pattern: { ...pt, tiling: v } })}
              options={[
                { value: 'hexagon', label: 'Hexágonos' },
                { value: 'triangle', label: 'Triángulos' },
                { value: 'square', label: 'Cuadrados' },
                { value: 'scales', label: 'Escamas' },
                { value: 'circles', label: 'Círculos entrelazados' }
              ]}
            />
          </Field>
          <Field label="Dentro de la forma">
            <Select
              ariaLabel="Forma"
              value={pt.shape ?? 'circle'}
              onValueChange={(v) => setParams({ pattern: { ...pt, shape: v } })}
              options={[
                { value: 'none', label: 'Página completa' },
                { value: 'circle', label: 'Círculo' },
                { value: 'heart', label: 'Corazón' },
                { value: 'star', label: 'Estrella' },
                { value: 'square', label: 'Cuadrado' }
              ]}
            />
          </Field>
          <SliderRow label="Densidad" value={pt.density ?? 3} min={1} max={5} onChange={(v) => setParams({ pattern: { ...pt, density: v } })} />
        </div>
      )}

      {p.source === 'christmas' && (
        <div className="space-y-4">
          <Field label="Dibujo">
            <Select
              ariaLabel="Dibujo navideño"
              value={xm.motif ?? 'auto'}
              onValueChange={(v) => setParams({ christmas: { ...xm, motif: v } })}
              options={CHRISTMAS_MOTIFS.map(([value, label]) => ({ value, label }))}
            />
          </Field>
          <SliderRow label="Complejidad" value={xm.complexity ?? 3} min={1} max={5} onChange={(v) => setParams({ christmas: { ...xm, complexity: v } })} />
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={xm.background !== false} onCheckedChange={(v) => setParams({ christmas: { ...xm, background: !!v } })} /> Fondo (nieve, suelo y marco)
          </label>
          <p className="text-xs text-muted-foreground">Dibujos originales hechos por código, sin IA. La semilla cambia los detalles.</p>
        </div>
      )}

      {p.source === 'import' && (
        <div className="space-y-3">
          <Button variant="outline" className="w-full" onClick={importImage} data-testid="coloring-import">
            <ImagePlus /> {p.importFile ? 'Importar otra imagen' : 'Importar imagen'}
          </Button>
          {p.importFile && (
            <>
              <Button variant="secondary" className="w-full" onClick={() => setDialog(true)}>
                <Wand2 /> Ajustar la limpieza
              </Button>
              <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2 text-xs">
                <span>Generada con IA</span>
                {p.aiGenerated === true ? <Badge variant="warning">Sí</Badge> : p.aiGenerated === false ? <Badge variant="secondary">No</Badge> : <Badge variant="destructive">Sin indicar</Badge>}
              </div>
            </>
          )}
          <p className="text-[11px] text-muted-foreground">Por ejemplo, una imagen creada con una IA fuera de la app. Al importar, indica si está generada con IA (obligatorio).</p>
        </div>
      )}

      {p.source !== 'import' && (
        <SliderRow label="Grosor de línea" value={p.lineWidthPt ?? 1.2} min={PRINT_MIN.linePt} max={4} step={0.1} suffix=" pt" onChange={(v) => setParams({ lineWidthPt: Math.round(v * 10) / 10 })} />
      )}

      <Field label="Título de la página (opcional)">
        <Input value={p.title ?? ''} onChange={(e) => setParams({ title: e.target.value })} />
      </Field>
      <Field label="Frase (opcional)">
        <Input value={p.phrase ?? ''} onChange={(e) => setParams({ phrase: e.target.value })} placeholder="Por ejemplo: Respira y colorea" />
      </Field>

      <div className="flex items-center justify-between rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-coloring" /> Generar con IA
        </span>
        <Badge variant="secondary">Próximamente</Badge>
      </div>

      {p.importFile && (
        <CleanupDialog
          open={dialog}
          onOpenChange={setDialog}
          bookId={book.id}
          file={p.importFile}
          initial={{ ...p.cleanup }}
          initialAI={typeof p.aiGenerated === 'boolean' ? p.aiGenerated : null}
          onApply={async (cleanup: CleanupParams, ai: boolean) => {
            setParams({ cleanup, aiGenerated: ai, source: 'import' })
            setDialog(false)
            setTimeout(setBookAI)
            const ok = await generatePage(page.id)
            if (ok) toast.success(cleanup.vectorize ? 'Imagen limpia y vectorizada' : 'Imagen limpia')
          }}
        />
      )}
    </div>
  )
}

registerKind('coloring', {
  Form: ColoringForm,
  validate: (page) => {
    if (page.params.source === 'import' && !page.params.importFile) return 'Importa una imagen primero.'
    if (page.params.source === 'import' && typeof page.params.aiGenerated !== 'boolean') return 'Indica si la imagen está generada con IA.'
    if (page.params.source === 'mandala' && isClassicMandala(page.params.mandala) && !(page.params.mandala?.motifs ?? []).length) return 'Elige al menos un motivo.'
    return null
  },
  async generate(page, book) {
    const p = page.params
    if (p.source === 'mandala') {
      if (isClassicMandala(p.mandala)) return { ...(await generateViaBackend('mandala', page)), containsAI: false }
      // styled engine: style catalogue, page number (to cycle «Variado») and what other pages and books already used
      const u = await countsWithoutPage(page)
      const usage = Object.fromEntries(Object.entries(u.clues).filter(([k, v]) => k.startsWith('mandala') && v > 0))
      const mandala = { ...p.mandala, styleDefs: MANDALA_STYLES, usage, index: page.index + 1 }
      return { ...(await generateViaBackend('mandala', page, { mandala })), containsAI: false }
    }
    if (p.source === 'christmas') return { ...(await generateViaBackend('christmas', page, { aspect: contentAspect(book, page) })), containsAI: false }
    if (p.source === 'pattern') return { ...(await generateViaBackend('pattern', page, { aspect: contentAspect(book, page) })), containsAI: false }
    // import: run the full pipeline and store the result next to the book
    const abs = await window.api.library.absPath(book.id, p.importFile)
    const r = await backendPost<any>('/coloring/cleanup', { path: abs, params: p.cleanup, vectorize: p.cleanup?.vectorize !== false, full: true })
    const base = `coloring-${page.id.slice(0, 8)}-${Date.now().toString(36)}`
    const warnings: string[] = []
    let item: any
    if (r.svg) {
      const svgFile = await window.api.library.writeAsset(book.id, `${base}.svg`, r.svg, 'utf-8')
      const vb = /viewBox="0 0 (\d+) (\d+)"/.exec(r.svg)
      item = { source: 'import', svgFile, width: vb ? Number(vb[1]) : r.width, height: vb ? Number(vb[2]) : r.height }
    } else {
      const pngFile = await window.api.library.writeAsset(book.id, `${base}.png`, r.png, 'base64')
      item = { source: 'import', pngFile, width: r.width, height: r.height }
      const g = kdpGeometry(book.format, book.pages.length, page.index)
      const c = contentArea(book.format, g.live, page)
      const s = Math.min(c.w / r.width, c.h / r.height)
      const dpi = Math.round(r.width / ((r.width * s) / 72))
      if (dpi < PRINT_MIN.dpi) warnings.push(`La imagen queda a ${dpi} ppp a este tamaño (mínimo ${PRINT_MIN.dpi}). Vectorízala o usa una de más resolución.`)
    }
    return { items: [item], warnings, containsAI: !!p.aiGenerated }
  }
})
