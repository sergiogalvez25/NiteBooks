import { useFonts, fontFamily } from '@/render/fonts'
import { Field, Input, Label, Switch, Textarea, Checkbox } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { themeName, useWordSourceOptions, wordsForPage } from './sources'
import { STROKE_LABEL, type StrokePattern } from '@/lib/strokes'
import { FieldRow, LengthField, NumberField, Segmented } from '../ui'
import { generateViaBackend, registerKind, type KindFormProps } from './registry'

const EXERCISES = [
  { value: 'prewriting', label: 'Trazos de preescritura' },
  { value: 'letters', label: 'Letras' },
  { value: 'syllables', label: 'Sílabas' },
  { value: 'words', label: 'Palabras' },
  { value: 'phrases', label: 'Frases' },
  { value: 'numbers', label: 'Números' }
]

const PLACEHOLDER: Record<string, string> = {
  letters: 'Vacío = una letra por ficha siguiendo el abecedario.\nO escribe letras separadas por espacios: a e i o u',
  syllables: 'Vacío = sílabas automáticas (ma me mi mo mu…)\nO escribe: pa pe pi po pu',
  words: 'Una palabra por línea (o elige una lista abajo)',
  phrases: 'Una frase por línea:\nMi mamá me mima.\nEl sol sale por el este.',
  numbers: 'Vacío = del 0 al 9\nO escribe: 1 2 3 10 20'
}

function FontPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const fonts = useFonts((s) => s.fonts).filter((f) => f.commercialUse)
  const sorted = [...fonts].sort((a, b) => Number(!!b.handwriting) - Number(!!a.handwriting))
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Fuente de caligrafía" data-testid="hw-fonts">
      {sorted.map((f) => (
        <button
          key={f.id}
          role="radio"
          aria-checked={value === f.id}
          onClick={() => onChange(f.id)}
          className={cn('rounded-lg border-2 px-2 py-2 text-left transition-colors', value === f.id ? 'border-primary bg-primary/5' : 'border-border hover:bg-accent')}
        >
          <div className="truncate text-xl leading-tight" style={{ fontFamily: fontFamily(f.id) }}>
            Aa ñ lm
          </div>
          <div className="mt-0.5 truncate text-[11px] text-muted-foreground">{f.family}</div>
        </button>
      ))}
    </div>
  )
}

function HandwritingForm({ page, setParams }: KindFormProps) {
  const p = page.params
  const { options: listOptions } = useWordSourceOptions('wordlists')
  const strokes: string[] = p.strokes ?? []
  const showCase = ['letters', 'syllables', 'words'].includes(p.exercise)
  return (
    <div className="space-y-4">
      <Field label="Tipo de ejercicio">
        <Select ariaLabel="Tipo de ejercicio" value={p.exercise} onValueChange={(v) => setParams({ exercise: v })} options={EXERCISES} />
      </Field>
      <Field label="Título de la ficha" hint="Vacío = el tipo de ejercicio.">
        <Input value={p.title ?? ''} onChange={(e) => setParams({ title: e.target.value })} />
      </Field>

      {p.exercise === 'prewriting' ? (
        <div className="space-y-2">
          <Label>Trazos</Label>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {(Object.keys(STROKE_LABEL) as StrokePattern[]).map((s) => (
              <label key={s} className="flex items-center gap-2">
                <Checkbox checked={strokes.includes(s)} onCheckedChange={(v) => setParams({ strokes: v ? [...strokes, s] : strokes.filter((x) => x !== s) })} /> {STROKE_LABEL[s]}
              </label>
            ))}
          </div>
        </div>
      ) : (
        <Field label="Contenido">
          <Textarea rows={4} value={p.content ?? ''} placeholder={PLACEHOLDER[p.exercise]} onChange={(e) => setParams({ content: e.target.value })} data-testid="hw-content" />
        </Field>
      )}
      {p.exercise === 'words' && (
        <Field label="O tomar palabras de una lista">
          <Select
            ariaLabel="Lista de palabras"
            value={p.wordlistId || ''}
            placeholder="Sin lista"
            onValueChange={async (v) => setParams({ wordlistId: v, theme: await themeName(v) })}
            options={listOptions}
          />
        </Field>
      )}
      {showCase && (
        <Field label="Letra">
          <Segmented
            value={p.case ?? 'lower'}
            onChange={(v) => setParams({ case: v })}
            options={[
              { value: 'lower', label: 'minúscula' },
              { value: 'upper', label: 'MAYÚSCULA' },
              { value: 'both', label: 'Ambas' }
            ]}
          />
        </Field>
      )}

      <Field label="Fuente" hint="Solo fuentes con licencia comercial. «Playwrite ES» está pensada para aprender a escribir.">
        <FontPicker value={p.fontId} onChange={(id) => setParams({ fontId: id })} />
      </Field>

      <Field label="Pauta">
        <Select
          ariaLabel="Pauta"
          value={p.guide}
          onValueChange={(v) => setParams({ guide: v })}
          options={[
            { value: 'montessori', label: 'Montessori (4 líneas)' },
            { value: 'double', label: 'Doble pauta' },
            { value: 'grid', label: 'Cuadrícula' },
            { value: 'single', label: 'Una línea' }
          ]}
        />
      </Field>
      <FieldRow label="Altura de la pauta">
        <LengthField valuePt={p.rowHeightPt ?? 54} minPt={24} maxPt={140} onChange={(v) => setParams({ rowHeightPt: v })} ariaLabel="Altura de la pauta" />
      </FieldRow>
      <FieldRow label="Separación entre filas">
        <LengthField valuePt={p.rowGapPt ?? 14} minPt={0} maxPt={60} onChange={(v) => setParams({ rowGapPt: v })} ariaLabel="Separación entre filas" />
      </FieldRow>

      <div className="space-y-3 rounded-lg bg-muted/50 p-3">
        <Label>Estructura de la fila</Label>
        <FieldRow label="Copias para repasar">
          <NumberField value={p.copies ?? 4} min={0} max={12} onChange={(v) => setParams({ copies: v })} ariaLabel="Copias" />
        </FieldRow>
        <FieldRow label="Estilo del repaso">
          <Segmented value={p.traceStyle ?? 'dashed'} onChange={(v) => setParams({ traceStyle: v })} options={[{ value: 'dashed', label: 'Punteado' }, { value: 'gray', label: 'Gris' }]} />
        </FieldRow>
        <FieldRow label="Desvanecer las copias">
          <Switch checked={p.fade !== false} onCheckedChange={(v) => setParams({ fade: v })} />
        </FieldRow>
        <FieldRow label="Espacio libre para escribir">
          <Switch checked={p.freeSpace !== false} onCheckedChange={(v) => setParams({ freeSpace: v })} />
        </FieldRow>
        <FieldRow label="Punto de inicio del trazo">
          <Switch checked={!!p.startDot} onCheckedChange={(v) => setParams({ startDot: v })} />
        </FieldRow>
      </div>
      <p className="text-[11px] text-muted-foreground">Los cambios de pauta y de estructura se ven al momento; el contenido nuevo se aplica al generar.</p>
    </div>
  )
}

registerKind('handwriting', {
  Form: HandwritingForm,
  validate: (page) => (page.params.exercise === 'prewriting' && !(page.params.strokes ?? []).length ? 'Elige al menos un trazo.' : null),
  async generate(page) {
    const extra: Record<string, any> = { autoIndex: page.number ?? 1 }
    if (page.params.exercise === 'words' && page.params.wordlistId && !String(page.params.content ?? '').trim()) {
      // Short, easy words first; least used in the library first.
      extra.words = (await wordsForPage({ ...page, params: { ...page.params, level: page.params.level ?? 1 } }, 20, 10)).words
    }
    const out = await generateViaBackend('handwriting', page, extra)
    const it = out.items[0]
    const theme =
      it?.exercise === 'letters' && it.entries.length <= 2
        ? `Letra ${it.entries.join(' ')}`
        : it?.exercise === 'syllables'
          ? it.entries.slice(0, 5).join(' · ')
          : page.params.theme || ''
    return theme !== page.params.theme ? { ...out, paramsPatch: { theme } } : out
  }
})
