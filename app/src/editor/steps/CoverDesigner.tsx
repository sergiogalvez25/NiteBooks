import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, Info } from 'lucide-react'
import { useEditor } from '@/store/editor'
import { Button } from '@/components/ui/button'
import { Input, Switch, Textarea } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { KDP } from '@/lib/kdpSpecs'
import { autoBackPoints, autoTagline, coverGeometry } from '@/lib/cover'
import { defaultCoverDesign, type CoverDesign, type CoverLayout } from '@/lib/model'
import { CoverSvg } from '@/render/cover'
import { FieldRow, Panel, Segmented } from '../ui'

const LAYOUTS: { value: CoverLayout; label: string }[] = [
  { value: 'band', label: 'Banda de color arriba' },
  { value: 'frame', label: 'Marco de la plantilla' },
  { value: 'split', label: 'Diagonal' },
  { value: 'centered', label: 'Centrada con medallón' },
  { value: 'stripes', label: 'Franjas y cinta' },
  { value: 'arch', label: 'Arco' }
]

function CoverPreview({ guides }: { guides: boolean }) {
  const book = useEditor((s) => s.book)!
  const ref = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(800)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return (
    <div ref={ref} className="canvas-surface rounded-xl border p-4" data-testid="cover-preview">
      <div className="page-shadow mx-auto w-fit">
        <CoverSvg book={book} mode="editor" pixelWidth={Math.max(300, w - 32)} showGuides={guides} />
      </div>
    </div>
  )
}

export function CoverDesigner() {
  const book = useEditor((s) => s.book)!
  const updateBook = useEditor((s) => s.updateBook)
  const [guides, setGuides] = useState(true)
  const d = book.cover.generator
  const set = (patch: Partial<CoverDesign>) => updateBook((b) => ({ ...b, cover: { ...b.cover, generator: { ...(b.cover.generator ?? defaultCoverDesign()), ...patch } } }))
  const g = coverGeometry(book)

  if (!d?.enabled) {
    return (
      <Panel title="Portada y contraportada generadas" description="NiteBooks puede diseñar la portada completa para KDP (contraportada, lomo y portada) con los colores, fuentes y adornos de tu plantilla.">
        <Button onClick={() => set({ enabled: true })} data-testid="cover-enable">
          Diseñar la portada con NiteBooks
        </Button>
      </Panel>
    )
  }

  return (
    <div className="space-y-4" data-testid="cover-designer">
      <Panel
        title="Portada y contraportada generadas"
        description="Se imprime siempre a color en KDP. Usa la paleta, las fuentes y los adornos del formato; la composición viene de la plantilla y puedes cambiarla."
        actions={
          <Button variant="ghost" size="sm" onClick={() => setGuides(!guides)}>
            {guides ? <EyeOff /> : <Eye />} Guías
          </Button>
        }
      >
        <CoverPreview guides={guides} />
        <p className="mt-2 text-xs text-muted-foreground">
          <span className="text-[#ef4444]">Rojo</span>: corte (fuera, el sangrado). <span className="text-[#6366f1]">Azul</span>: pliegues del lomo. <span className="text-[#10b981]">Verde</span>: zona segura para el texto. El recuadro gris de la contraportada queda libre para el código de barras de KDP.
        </p>
      </Panel>
      <div className="grid grid-cols-2 gap-4">
        <Panel title="Diseño">
          <div className="space-y-3">
            <FieldRow label="Composición">
              <Select ariaLabel="Composición de la portada" value={d.layout} onValueChange={(v) => set({ layout: v as CoverLayout })} options={LAYOUTS} />
            </FieldRow>
            <FieldRow label="Fondo">
              <Segmented
                value={d.background}
                onChange={(v) => set({ background: v })}
                options={[
                  { value: 'light', label: 'Claro' },
                  { value: 'accent', label: 'Color' },
                  { value: 'dark', label: 'Oscuro' }
                ]}
              />
            </FieldRow>
            <FieldRow label="Imagen de portada">
              <Select
                ariaLabel="Imagen de portada"
                value={d.art}
                onValueChange={(v) => set({ art: v as CoverDesign['art'] })}
                options={[
                  { value: 'content', label: 'Vista previa del interior' },
                  ...(book.cover.file ? [{ value: 'image', label: 'Imagen importada' }] : []),
                  { value: 'none', label: 'Solo adornos' }
                ]}
              />
            </FieldRow>
            <FieldRow label="Texto en el lomo" hint={g.spineText || !d.spineText ? undefined : `KDP solo admite texto en el lomo a partir de ${KDP.spineTextMinPages} páginas (este libro tiene ${g.pageCount}).`}>
              <Switch checked={d.spineText} onCheckedChange={(v) => set({ spineText: v })} />
            </FieldRow>
            <FieldRow label="Mostrar el autor en el libro" hint="Desmarcado, el autor no sale en ninguna página: ni en la portada, ni en el lomo, ni en la portadilla, ni en el copyright. En la ficha de KDP sigue siendo obligatorio.">
              <Switch checked={d.showAuthor !== false} onCheckedChange={(v) => set({ showAuthor: v })} data-testid="cover-show-author" />
            </FieldRow>
            <Button variant="outline" size="sm" onClick={() => updateBook((b) => ({ ...b, cover: { ...b.cover, generator: { ...d, enabled: false } } }))}>
              No generar portada
            </Button>
          </div>
        </Panel>
        <Panel title="Textos" description="El título, el subtítulo y el autor salen de la ficha KDP.">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <div className="text-sm font-medium">Distintivo de la portada</div>
              <Input value={d.tagline} placeholder={autoTagline(book) || 'Por ejemplo: 100 sopas de letras'} onChange={(e) => set({ tagline: e.target.value })} data-testid="cover-tagline" />
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-medium">Texto de la contraportada</div>
              <Textarea rows={4} value={d.backText} placeholder={book.metadata.kdp.description || 'Vacío = la descripción de la ficha KDP.'} onChange={(e) => set({ backText: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <div className="text-sm font-medium">Puntos destacados (uno por línea)</div>
              <Textarea rows={4} value={d.backPoints.join('\n')} placeholder={autoBackPoints(book).join('\n')} onChange={(e) => set({ backPoints: e.target.value.split(/\r?\n/) })} />
            </div>
            <p className="flex gap-1.5 text-[11px] text-muted-foreground">
              <Info className="h-3.5 w-3.5 shrink-0" /> Exporta el «PDF de portada KDP» en el paso de revisión. El tamaño del lomo se recalcula con el número de páginas y el tipo de papel.
            </p>
          </div>
        </Panel>
      </div>
    </div>
  )
}
