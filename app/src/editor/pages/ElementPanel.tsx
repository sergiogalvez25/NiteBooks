import { AlignCenterHorizontal, AlignCenterVertical, Maximize, Lock, Unlock, Trash2, Wand2 } from 'lucide-react'
import { useEditor } from '@/store/editor'
import type { Book, Page, PageElement } from '@/lib/model'
import { contentArea, fitRect, type PageGeometry } from '@/lib/geometry'
import { Button } from '@/components/ui/button'
import { Input, Label, Switch, Textarea, Tooltip } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { useFonts, fontFamily } from '@/render/fonts'
import { FieldRow, LengthField, NumberField, Segmented } from '../ui'

const TYPE_LABEL = { puzzle: 'Contenido', text: 'Texto', image: 'Imagen', svg: 'SVG', shape: 'Forma' } as const

export function ElementPanel({ book, page, geom }: { book: Book; page: Page; geom: PageGeometry }) {
  const selectedId = useEditor((s) => s.selectedId)
  const { updateElement, removeElement } = useEditor()
  const fonts = useFonts((s) => s.fonts).filter((f) => f.commercialUse)
  const el = page.elements.find((e) => e.id === selectedId)
  if (!el) return <p className="py-6 text-center text-sm text-muted-foreground">Selecciona un elemento en el lienzo para ver sus propiedades.</p>
  const content = contentArea(book.format, geom.live, page)
  const box = el.props?.autoFit ? content : { x: el.x, y: el.y, w: el.w, h: el.h }
  const set = (patch: Partial<PageElement>) =>
    updateElement(page.id, el.id, (cur) => ({ ...cur, ...(cur.props?.autoFit ? { ...box } : {}), ...patch, props: { ...cur.props, autoFit: false, ...(patch.props ?? {}) } }))
  const setProps = (p: Record<string, any>) => updateElement(page.id, el.id, (cur) => ({ ...cur, props: { ...cur.props, ...p } }))
  const aspect = el.type === 'image' && el.props.naturalW ? el.props.naturalW / el.props.naturalH : null

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="text-sm font-semibold">{el.name ?? TYPE_LABEL[el.type]}</div>
        <div className="flex gap-1">
          <Tooltip content={el.locked ? 'Desbloquear' : 'Bloquear'}>
            <Button variant="ghost" size="icon-sm" onClick={() => updateElement(page.id, el.id, { locked: !el.locked })} aria-label={el.locked ? 'Desbloquear' : 'Bloquear'} data-testid="el-lock">
              {el.locked ? <Lock /> : <Unlock />}
            </Button>
          </Tooltip>
          {el.type !== 'puzzle' && (
            <Tooltip content="Eliminar (Supr)">
              <Button variant="ghost" size="icon-sm" onClick={() => removeElement(page.id, el.id)} aria-label="Eliminar elemento">
                <Trash2 className="text-destructive" />
              </Button>
            </Tooltip>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <Tooltip content="Centrar horizontalmente">
          <Button variant="outline" size="sm" disabled={el.locked} onClick={() => set({ x: content.x + (content.w - box.w) / 2 })} aria-label="Centrar horizontalmente">
            <AlignCenterVertical />
          </Button>
        </Tooltip>
        <Tooltip content="Centrar verticalmente">
          <Button variant="outline" size="sm" disabled={el.locked} onClick={() => set({ y: content.y + (content.h - box.h) / 2 })} aria-label="Centrar verticalmente">
            <AlignCenterHorizontal />
          </Button>
        </Tooltip>
        <Tooltip content="Ajustar al área útil">
          <Button
            variant="outline"
            size="sm"
            disabled={el.locked}
            data-testid="el-fit"
            onClick={() => {
              if (el.type === 'puzzle') return updateElement(page.id, el.id, (c) => ({ ...c, rotation: 0, props: { ...c.props, autoFit: true } }))
              const r = fitRect(content, aspect)
              set({ ...r, rotation: 0 })
            }}
            aria-label="Ajustar al área útil"
          >
            <Maximize />
          </Button>
        </Tooltip>
        <Tooltip content="Restablecer rotación">
          <Button variant="outline" size="sm" disabled={el.locked} onClick={() => set({ rotation: 0 })} aria-label="Restablecer rotación">
            <Wand2 />
          </Button>
        </Tooltip>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['x', 'X'],
            ['y', 'Y'],
            ['w', 'Ancho'],
            ['h', 'Alto']
          ] as const
        ).map(([k, l]) => (
          <div key={k} className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">{l}</Label>
            <LengthField valuePt={box[k]} minPt={k === 'w' || k === 'h' ? 4 : -1000} onChange={(v) => !el.locked && set({ [k]: v })} ariaLabel={l} />
          </div>
        ))}
        <div className="col-span-2 space-y-1">
          <Label className="text-[11px] text-muted-foreground">Rotación</Label>
          <NumberField value={el.rotation} min={-360} max={360} suffix="°" onChange={(v) => !el.locked && set({ rotation: v })} ariaLabel="Rotación" />
        </div>
      </div>

      {el.type === 'text' && (
        <div className="space-y-3 border-t pt-4">
          <Textarea rows={4} value={el.props.text ?? ''} onChange={(e) => setProps({ text: e.target.value })} aria-label="Texto" data-testid="el-text" />
          <FieldRow label="Fuente">
            <Select ariaLabel="Fuente" value={el.props.fontId ?? book.format.fonts.body} onValueChange={(v) => setProps({ fontId: v })} options={fonts.map((f) => ({ value: f.id, label: <span style={{ fontFamily: fontFamily(f.id) }}>{f.family}</span> }))} />
          </FieldRow>
          <FieldRow label="Tamaño" hint={(el.props.sizePt ?? 14) < 7 ? 'Menor de 7 pt: puede no leerse bien.' : undefined}>
            <NumberField value={el.props.sizePt ?? 14} min={4} max={200} step={0.5} decimals={1} suffix="pt" onChange={(v) => setProps({ sizePt: v })} ariaLabel="Tamaño de texto" />
          </FieldRow>
          <FieldRow label="Alineación">
            <Segmented value={el.props.align ?? 'left'} onChange={(v) => setProps({ align: v })} options={[{ value: 'left', label: 'Izq.' }, { value: 'center', label: 'Centro' }, { value: 'right', label: 'Der.' }]} />
          </FieldRow>
          <FieldRow label="Negrita">
            <Switch checked={!!el.props.bold} onCheckedChange={(v) => setProps({ bold: v })} />
          </FieldRow>
          <FieldRow label="Color">
            <input type="color" value={el.props.color ?? '#111111'} onChange={(e) => setProps({ color: e.target.value })} className="h-8 w-14 rounded border" aria-label="Color del texto" />
          </FieldRow>
        </div>
      )}

      {el.type === 'shape' && (
        <div className="space-y-3 border-t pt-4">
          <FieldRow label="Forma">
            <Select ariaLabel="Forma" value={el.props.shape ?? 'rect'} onValueChange={(v) => setProps({ shape: v })} options={[{ value: 'rect', label: 'Rectángulo' }, { value: 'ellipse', label: 'Elipse' }, { value: 'line', label: 'Línea' }, { value: 'star', label: 'Estrella' }]} />
          </FieldRow>
          <FieldRow label="Grosor de línea" hint="Mínimo de impresión: 0,5 pt.">
            <NumberField value={el.props.strokeWidth ?? 1} min={0.25} max={20} step={0.25} decimals={2} suffix="pt" onChange={(v) => setProps({ strokeWidth: v })} ariaLabel="Grosor" />
          </FieldRow>
          {el.props.shape === 'rect' && (
            <FieldRow label="Esquinas">
              <NumberField value={el.props.radius ?? 0} min={0} max={100} suffix="pt" onChange={(v) => setProps({ radius: v })} ariaLabel="Radio" />
            </FieldRow>
          )}
          <FieldRow label="Discontinua">
            <Switch checked={!!el.props.dashed} onCheckedChange={(v) => setProps({ dashed: v })} />
          </FieldRow>
          <FieldRow label="Color de línea">
            <input type="color" value={el.props.stroke ?? '#111111'} onChange={(e) => setProps({ stroke: e.target.value })} className="h-8 w-14 rounded border" aria-label="Color de línea" />
          </FieldRow>
          <FieldRow label="Relleno">
            <div className="flex items-center gap-2">
              <Switch checked={!!el.props.fill && el.props.fill !== 'none'} onCheckedChange={(v) => setProps({ fill: v ? '#eeeeee' : 'none' })} aria-label="Con relleno" />
              {el.props.fill && el.props.fill !== 'none' && <input type="color" value={el.props.fill} onChange={(e) => setProps({ fill: e.target.value })} className="h-8 w-14 rounded border" aria-label="Color de relleno" />}
            </div>
          </FieldRow>
        </div>
      )}

      {el.type === 'image' && (
        <div className="space-y-3 border-t pt-4">
          <FieldRow label="Ajuste">
            <Select ariaLabel="Ajuste de imagen" value={el.props.fit ?? 'contain'} onValueChange={(v) => setProps({ fit: v })} options={[{ value: 'contain', label: 'Contener' }, { value: 'cover', label: 'Cubrir' }, { value: 'fill', label: 'Estirar' }]} />
          </FieldRow>
          {el.props.naturalW && (
            <p className="text-xs text-muted-foreground">
              {el.props.naturalW} × {el.props.naturalH} px · {Math.round(Math.min(el.props.naturalW / (box.w / 72), el.props.naturalH / (box.h / 72)))} ppp a este tamaño
            </p>
          )}
        </div>
      )}

      {el.type === 'svg' && (
        <div className="space-y-3 border-t pt-4">
          <FieldRow label="Color (si el SVG lo admite)">
            <input type="color" value={el.props.color ?? '#111111'} onChange={(e) => setProps({ color: e.target.value })} className="h-8 w-14 rounded border" aria-label="Color" />
          </FieldRow>
        </div>
      )}

      <div className="border-t pt-3">
        <Label className="text-[11px] text-muted-foreground">Nombre</Label>
        <Input className="mt-1 h-8" value={el.name ?? ''} placeholder={TYPE_LABEL[el.type]} onChange={(e) => updateElement(page.id, el.id, { name: e.target.value })} />
      </div>
    </div>
  )
}
