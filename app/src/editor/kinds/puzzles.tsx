import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Label, Switch, Textarea } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { listTextResources, loadClues, loadWordlist, useTextResources, type ClueEntry } from '@/lib/resources'
import type { Book, Page } from '@/lib/model'
import { FieldRow, NumberField, Segmented } from '../ui'
import { generateViaBackend, registerKind, type KindFormProps } from './registry'

const DIFFICULTY = [
  { value: 'easy', label: 'Fácil' },
  { value: 'medium', label: 'Media' },
  { value: 'hard', label: 'Difícil' },
  { value: 'expert', label: 'Experto' }
]

function LargePrint({ page, setParams, onToggle }: KindFormProps & { onToggle?: (on: boolean) => Record<string, any> }) {
  return (
    <FieldRow label="Letra grande" hint="Tipografía y casillas más grandes para lectores mayores.">
      <Switch checked={!!page.params.largePrint} onCheckedChange={(v) => setParams({ largePrint: v, ...(onToggle?.(v) ?? {}) })} />
    </FieldRow>
  )
}

/** Pick a resource for a page: explicit id, or rotate through the list by puzzle number for variety. */
async function resolveResource(kind: 'wordlists' | 'clues', id: string, page: Page, fallback?: string): Promise<{ id: string; name: string } | null> {
  const all = await listTextResources(kind)
  if (id) {
    const f = all.find((x) => x.id === id)
    if (f) return f
  }
  if (fallback) {
    const f = all.find((x) => x.id === fallback)
    if (f) return f
  }
  if (!all.length) return null
  return all[((page.number ?? 1) - 1) % all.length]
}

// ---------------------------------------------------------------- wordsearch
function WordSearchForm(props: KindFormProps) {
  const { page, setParams } = props
  const p = page.params
  const { items: lists } = useTextResources('wordlists')
  const dirs = p.directions ?? {}
  return (
    <div className="space-y-3.5">
      <Field label="Tema (lista de palabras)" hint="Si no eliges, se va rotando por las listas para dar variedad.">
        <Select
          ariaLabel="Lista de palabras"
          value={p.wordlistId || ''}
          placeholder="Automático (rotar listas)"
          onValueChange={(v) => {
            const l = lists.find((x) => x.id === v)
            setParams({ wordlistId: v, theme: l?.name ?? '' })
          }}
          options={lists.map((l) => ({ value: l.id, label: `${l.name} (${l.count})` }))}
        />
      </Field>
      <Field label="Palabras de esta página" hint="Una por línea. Si escribes palabras aquí, se usan en lugar de la lista.">
        <Textarea
          rows={5}
          value={(p.words ?? []).join('\n')}
          onChange={(e) => setParams({ words: e.target.value.split(/\r?\n/).map((w) => w.trim()).filter(Boolean) })}
          placeholder="Vacío = usar la lista"
          data-testid="ws-words"
        />
        <Button
          size="sm"
          variant="ghost"
          className="mt-1"
          onClick={async () => {
            const r = await resolveResource('wordlists', p.wordlistId, page)
            if (r) setParams({ words: await loadWordlist(r.id), theme: p.theme || r.name })
          }}
        >
          <Download /> Copiar la lista para editarla
        </Button>
      </Field>
      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1">
          <Label className="text-[11px]">Filas</Label>
          <NumberField value={p.rows} min={6} max={30} onChange={(v) => setParams({ rows: v })} ariaLabel="Filas" />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Columnas</Label>
          <NumberField value={p.cols} min={6} max={30} onChange={(v) => setParams({ cols: v })} ariaLabel="Columnas" />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Palabras</Label>
          <NumberField value={p.wordCount} min={3} max={40} onChange={(v) => setParams({ wordCount: v })} ariaLabel="Número de palabras" />
        </div>
      </div>
      <div className="space-y-2">
        <Label>Direcciones</Label>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {(
            [
              ['horizontal', 'Horizontal'],
              ['vertical', 'Vertical'],
              ['diagonal', 'Diagonal'],
              ['reversed', 'Invertidas']
            ] as const
          ).map(([k, l]) => (
            <label key={k} className="flex items-center gap-2">
              <Checkbox checked={dirs[k] ?? false} onCheckedChange={(v) => setParams({ directions: { ...dirs, [k]: v === true } })} /> {l}
            </label>
          ))}
        </div>
      </div>
      <FieldRow label="Columnas de la lista">
        <NumberField value={p.listColumns ?? 3} min={1} max={5} onChange={(v) => setParams({ listColumns: v })} ariaLabel="Columnas de la lista" />
      </FieldRow>
      <FieldRow label="Orden alfabético">
        <Switch checked={p.alphabetical !== false} onCheckedChange={(v) => setParams({ alphabetical: v })} />
      </FieldRow>
      <FieldRow label="Tema en la cabecera">
        <Input value={p.theme ?? ''} onChange={(e) => setParams({ theme: e.target.value })} />
      </FieldRow>
      <LargePrint {...props} onToggle={(on) => (on ? { rows: 12, cols: 12, wordCount: 10 } : { rows: 15, cols: 15, wordCount: 15 })} />
      <p className="text-[11px] text-muted-foreground">Palabras en mayúsculas y sin tildes; la Ñ se conserva. Relleno con letras según su frecuencia en español.</p>
    </div>
  )
}

registerKind('wordsearch', {
  Form: WordSearchForm,
  async generate(page: Page) {
    let words: string[] = page.params.words ?? []
    let theme = page.params.theme
    if (!words.length) {
      const r = await resolveResource('wordlists', page.params.wordlistId, page)
      if (!r) throw new Error('No hay listas de palabras en Recursos.')
      words = await loadWordlist(r.id)
      theme = theme || r.name
    }
    const out = await generateViaBackend('wordsearch', page, { words })
    return theme && theme !== page.params.theme ? { ...out, paramsPatch: { theme } } : out
  }
})

// ---------------------------------------------------------------- sudoku
function SudokuForm(props: KindFormProps) {
  const { page, setParams } = props
  return (
    <div className="space-y-3.5">
      <Field label="Tamaño">
        <Segmented value={String(page.params.size)} onChange={(v) => setParams({ size: Number(v) })} options={[{ value: '4', label: '4 × 4' }, { value: '6', label: '6 × 6' }, { value: '9', label: '9 × 9' }]} />
      </Field>
      <Field label="Dificultad" hint="Se gradúa por número de pistas y por las técnicas necesarias para resolverlo. Siempre tiene solución única.">
        <Select ariaLabel="Dificultad" value={page.params.difficulty} onValueChange={(v) => setParams({ difficulty: v })} options={DIFFICULTY} />
      </Field>
      <LargePrint {...props} />
    </div>
  )
}
registerKind('sudoku', { Form: SudokuForm, generate: (page) => generateViaBackend('sudoku', page) })

// ---------------------------------------------------------------- maze
const MAZE_SIZES: Record<string, { rows: number; cols: number; rings: number }> = {
  easy: { rows: 10, cols: 8, rings: 6 },
  medium: { rows: 18, cols: 14, rings: 10 },
  hard: { rows: 26, cols: 20, rings: 14 },
  expert: { rows: 34, cols: 26, rings: 18 }
}
function MazeForm({ page, setParams }: KindFormProps) {
  const p = page.params
  return (
    <div className="space-y-3.5">
      <Field label="Forma">
        <Segmented value={p.shape} onChange={(v) => setParams({ shape: v })} options={[{ value: 'rect', label: 'Rectangular' }, { value: 'circular', label: 'Circular' }]} />
      </Field>
      <Field label="Dificultad" hint="Ajusta el tamaño. Puedes afinarlo después.">
        <Select ariaLabel="Dificultad" value={p.difficulty} onValueChange={(v) => setParams({ difficulty: v, ...MAZE_SIZES[v] })} options={DIFFICULTY} />
      </Field>
      {p.shape === 'circular' ? (
        <FieldRow label="Anillos">
          <NumberField value={p.rings} min={3} max={30} onChange={(v) => setParams({ rings: v })} ariaLabel="Anillos" />
        </FieldRow>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Filas</Label>
            <NumberField value={p.rows} min={4} max={80} onChange={(v) => setParams({ rows: v })} ariaLabel="Filas" />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px]">Columnas</Label>
            <NumberField value={p.cols} min={4} max={80} onChange={(v) => setParams({ cols: v })} ariaLabel="Columnas" />
          </div>
        </div>
      )}
      <Field label="Algoritmo" hint="Backtracking: pasillos largos y sinuosos. Prim: muchos callejones cortos.">
        <Segmented value={p.algorithm} onChange={(v) => setParams({ algorithm: v })} options={[{ value: 'backtracker', label: 'Backtracking' }, { value: 'prim', label: 'Prim' }]} />
      </Field>
    </div>
  )
}
registerKind('maze', { Form: MazeForm, generate: (page) => generateViaBackend('maze', page) })

// ---------------------------------------------------------------- crossword & arrowword
function ClueListSelect({ page, setParams, hint }: KindFormProps & { hint?: string }) {
  const { items } = useTextResources('clues')
  return (
    <Field label="Diccionario de pistas" hint={hint}>
      <Select
        ariaLabel="Diccionario de pistas"
        value={page.params.clueListId || ''}
        placeholder="Diccionario general"
        onValueChange={(v) => {
          const l = items.find((x) => x.id === v)
          setParams({ clueListId: v, theme: l && l.id !== 'general' ? l.name : '' })
        }}
        options={items.map((l) => ({ value: l.id, label: `${l.name} (${l.count})` }))}
      />
    </Field>
  )
}

async function cluesFor(page: Page): Promise<ClueEntry[]> {
  const extra = String(page.params.extraEntries ?? '')
    .split(/\r?\n/)
    .map((l) => {
      const i = l.indexOf(';')
      return i > 0 ? { word: l.slice(0, i).trim(), clue: l.slice(i + 1).trim() } : null
    })
    .filter((x): x is ClueEntry => !!x && !!x.clue)
  if (extra.length >= 3 && page.kind === 'crossword') return extra
  const r = await resolveResource('clues', page.params.clueListId, page, 'general')
  const base = r ? await loadClues(r.id) : []
  return [...extra, ...base]
}

function CrosswordForm(props: KindFormProps) {
  const { page, setParams } = props
  const p = page.params
  return (
    <div className="space-y-3.5">
      <ClueListSelect {...props} />
      <Field label="Palabras propias (palabra;pista)" hint="Si escribes 3 o más, el crucigrama se hace solo con ellas.">
        <Textarea rows={4} value={p.extraEntries ?? ''} onChange={(e) => setParams({ extraEntries: e.target.value })} placeholder={'sol;Astro rey\nmar;Agua salada'} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-[11px]">Tamaño máximo</Label>
          <NumberField value={p.maxSize} min={7} max={21} onChange={(v) => setParams({ maxSize: v })} ariaLabel="Tamaño máximo" />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Palabras</Label>
          <NumberField value={p.wordCount} min={4} max={30} onChange={(v) => setParams({ wordCount: v })} ariaLabel="Número de palabras" />
        </div>
      </div>
      <FieldRow label="Tema en la cabecera">
        <Input value={p.theme ?? ''} onChange={(e) => setParams({ theme: e.target.value })} />
      </FieldRow>
      <LargePrint {...props} onToggle={(on) => (on ? { maxSize: 11, wordCount: 9 } : { maxSize: 13, wordCount: 12 })} />
    </div>
  )
}
registerKind('crossword', {
  Form: CrosswordForm,
  async generate(page) {
    return generateViaBackend('crossword', page, { entries: await cluesFor(page) })
  }
})

function ArrowwordForm(props: KindFormProps) {
  const { page, setParams } = props
  return (
    <div className="space-y-3.5">
      <ClueListSelect {...props} hint="Necesita un diccionario amplio con muchas palabras cortas de 2-4 letras; el general funciona bien." />
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-[11px]">Filas</Label>
          <NumberField value={page.params.rows} min={6} max={12} onChange={(v) => setParams({ rows: v })} ariaLabel="Filas" />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Columnas</Label>
          <NumberField value={page.params.cols} min={6} max={11} onChange={(v) => setParams({ cols: v })} ariaLabel="Columnas" />
        </div>
      </div>
      <LargePrint {...props} onToggle={(on) => (on ? { rows: 8, cols: 7 } : { rows: 9, cols: 8 })} />
    </div>
  )
}
registerKind('arrowword', {
  Form: ArrowwordForm,
  async generate(page) {
    return generateViaBackend('arrowword', page, { entries: await cluesFor(page) })
  }
})

// ---------------------------------------------------------------- kakuro
function KakuroForm(props: KindFormProps) {
  const { page, setParams } = props
  return (
    <div className="space-y-3.5">
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label className="text-[11px]">Filas</Label>
          <NumberField value={page.params.rows} min={5} max={14} onChange={(v) => setParams({ rows: v })} ariaLabel="Filas" />
        </div>
        <div className="space-y-1">
          <Label className="text-[11px]">Columnas</Label>
          <NumberField value={page.params.cols} min={5} max={14} onChange={(v) => setParams({ cols: v })} ariaLabel="Columnas" />
        </div>
      </div>
      <Field label="Dificultad" hint="Más difícil = bloques más largos. Siempre con solución única.">
        <Select ariaLabel="Dificultad" value={page.params.difficulty} onValueChange={(v) => setParams({ difficulty: v })} options={DIFFICULTY} />
      </Field>
      <LargePrint {...props} />
    </div>
  )
}
registerKind('kakuro', { Form: KakuroForm, generate: (page) => generateViaBackend('kakuro', page) })

// ---------------------------------------------------------------- differences
interface SvgAsset {
  id: string
  file: string
  commercialUse: boolean
  differences?: boolean
  symmetric?: boolean
}
const TYPES = [
  ['remove', 'Quitar'],
  ['color', 'Cambiar color'],
  ['move', 'Mover'],
  ['flip', 'Voltear'],
  ['resize', 'Cambiar tamaño']
] as const

function DifferencesForm({ page, setParams }: KindFormProps) {
  const p = page.params
  const [count, setCount] = useState(0)
  useEffect(() => {
    window.api.resources.readJson<SvgAsset[]>('svg-assets/assets.json').then((a) => setCount((a ?? []).filter((x) => x.commercialUse && x.differences).length))
  }, [])
  const types: string[] = p.types ?? []
  return (
    <div className="space-y-3.5">
      <FieldRow label="Diferencias">
        <NumberField value={p.count} min={5} max={10} onChange={(v) => setParams({ count: v })} ariaLabel="Número de diferencias" />
      </FieldRow>
      <FieldRow label="Objetos en la escena">
        <NumberField value={p.objectCount} min={p.count + 3} max={22} onChange={(v) => setParams({ objectCount: v })} ariaLabel="Objetos" />
      </FieldRow>
      <div className="space-y-2">
        <Label>Tipos de diferencia</Label>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {TYPES.map(([k, l]) => (
            <label key={k} className="flex items-center gap-2">
              <Checkbox checked={types.includes(k)} onCheckedChange={(v) => setParams({ types: v ? [...types, k] : types.filter((t) => t !== k) })} /> {l}
            </label>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-muted-foreground">Se usan {count} objetos SVG de Recursos marcados para «diferencias». Las diferencias se comprueban para que se vean a tamaño de impresión.</p>
    </div>
  )
}
registerKind('differences', {
  Form: DifferencesForm,
  validate: (page) => ((page.params.types ?? []).length === 0 ? 'Elige al menos un tipo de diferencia.' : null),
  async generate(page) {
    const assets = ((await window.api.resources.readJson<SvgAsset[]>('svg-assets/assets.json')) ?? []).filter((a) => a.commercialUse && a.differences)
    return generateViaBackend('differences', page, { assets: assets.map((a) => ({ id: a.id, file: a.file, symmetric: !!a.symmetric })) })
  }
})

export type { Book }
