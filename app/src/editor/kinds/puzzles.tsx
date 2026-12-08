import { useEffect, useState } from 'react'
import { Download, Repeat } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Label, Switch, Textarea } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import type { ClueEntry } from '@/lib/resources'
import { LEX_ALL, isLexId } from '@/lib/lexicon'
import { Coverage, LevelSelect, cluesForPage, resolveWordSource, themeName, useWordSourceOptions, wordsForPage } from './sources'
import type { Book, Page } from '@/lib/model'
import { crosswordWords } from '@/lib/repeats'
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

// ---------------------------------------------------------------- wordsearch
function WordSearchForm(props: KindFormProps) {
  const { page, setParams } = props
  const p = page.params
  const { options } = useWordSourceOptions('wordlists')
  const dirs = p.directions ?? {}
  const [effective, setEffective] = useState('')
  useEffect(() => {
    void resolveWordSource(p.wordlistId, page).then(setEffective)
  }, [p.wordlistId, page.number]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="space-y-3.5">
      <Field label="Tema" hint="★ = léxico NiteBooks. Si no eliges, se rota entre los temas para dar variedad.">
        <Select
          ariaLabel="Lista de palabras"
          value={p.wordlistId || ''}
          placeholder="Automático (rotar temas)"
          onValueChange={async (v) => setParams({ wordlistId: v, theme: await themeName(v) })}
          options={options}
        />
        <Coverage listId={effective} />
      </Field>
      {isLexId(effective) && <LevelSelect value={p.level} onChange={(v) => setParams({ level: v })} />}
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
            const r = await wordsForPage(page, p.wordCount * 2, Math.max(p.rows, p.cols))
            setParams({ words: r.words, theme: p.theme || r.theme })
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
    const ordered = !words.length // lexicon picks come least-used first
    if (!words.length) {
      const p = page.params
      const r = await wordsForPage(page, p.wordCount ?? 15, Math.max(p.rows ?? 15, p.cols ?? 15))
      if (!r.words.length) throw new Error('No hay palabras disponibles para este tema.')
      words = r.words
      theme = theme || r.theme
    }
    const out = await generateViaBackend('wordsearch', page, { words, ordered })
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
  const { options } = useWordSourceOptions('clues')
  const listId = page.params.clueListId || LEX_ALL
  return (
    <>
      <Field label="Diccionario de pistas" hint={hint}>
        <Select
          ariaLabel="Diccionario de pistas"
          value={listId}
          onValueChange={async (v) => setParams({ clueListId: v, theme: await themeName(v) })}
          options={options}
        />
        <Coverage listId={listId} />
      </Field>
      {isLexId(listId) && <LevelSelect value={page.params.level} onChange={(v) => setParams({ level: v })} />}
    </>
  )
}

function ownEntries(page: Page): ClueEntry[] {
  return String(page.params.extraEntries ?? '')
    .split(/\r?\n/)
    .map((l) => {
      const i = l.indexOf(';')
      return i > 0 ? { word: l.slice(0, i).trim(), clue: l.slice(i + 1).trim() } : null
    })
    .filter((x): x is ClueEntry => !!x && !!x.clue)
}

/** Crossword: long clues of the chosen dictionary (least used first). */
async function crosswordClues(page: Page): Promise<ClueEntry[]> {
  const extra = ownEntries(page)
  if (extra.length >= 3) return extra
  return [...extra, ...(await cluesForPage(page, 'long'))]
}

/** Arrowword: short clues; needs many short words, so the whole lexicon backs any theme. */
async function arrowwordClues(page: Page): Promise<ClueEntry[]> {
  const chosen = await cluesForPage(page, 'short')
  if ((page.params.clueListId || LEX_ALL) === LEX_ALL) return chosen
  const all = await cluesForPage({ ...page, params: { ...page.params, clueListId: LEX_ALL } }, 'short')
  return [...chosen, ...all]
}
/**
 * Which answers of this page already appear in other crosswords: of this book (with
 * their pages) and of the other books of the library.
 */
function CrosswordRepeats({ page, book }: KindFormProps) {
  const [otherBooks, setOtherBooks] = useState<Record<string, number>>({})
  const own = crosswordWords(page)
  const key = own.map((w) => w.join(',')).join('|')
  useEffect(() => {
    let alive = true
    void window.api.usage
      .counts(book.id)
      .then((u) => alive && setOtherBooks(u.words))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [book.id, key])
  if (!own.length) return null
  const inBook = new Map<string, number[]>()
  for (const p of book.pages) {
    if (p.id === page.id) continue
    for (const words of crosswordWords(p)) for (const w of words) inBook.set(w, [...new Set([...(inBook.get(w) ?? []), p.index])])
  }
  // several crosswords on this page sharing a word also count as a repeat
  const onPage = new Map<string, number>()
  for (const words of own) for (const w of words) onPage.set(w, (onPage.get(w) ?? 0) + 1)
  const rows = [...onPage.keys()]
    .map((w) => ({ w, pages: inBook.get(w) ?? [], here: (onPage.get(w) ?? 0) > 1, books: otherBooks[w] ?? 0 }))
    .filter((r) => r.pages.length || r.here || r.books)
    .sort((a, b) => b.pages.length - a.pages.length || b.books - a.books || a.w.localeCompare(b.w))
  const total = onPage.size
  return (
    <div className="space-y-1.5 rounded-md border p-2.5" data-testid="crossword-repeats">
      <p className="flex items-center gap-1.5 text-[11px] font-medium">
        <Repeat className="h-3 w-3 text-primary" />
        {rows.length ? `${rows.length} de ${total} palabras ya salen en otros crucigramas` : `Ninguna de las ${total} palabras se repite`}
      </p>
      {rows.length > 0 && (
        <ul className="max-h-36 space-y-0.5 overflow-y-auto text-[11px] text-muted-foreground">
          {rows.map((r) => (
            <li key={r.w} data-testid="crossword-repeat">
              <span className="font-medium text-foreground">{r.w}</span>
              {r.pages.length > 0 && ` · en este libro, pág. ${r.pages.slice(0, 6).join(', ')}${r.pages.length > 6 ? '…' : ''}`}
              {r.here && ' · repetida en esta página'}
              {r.books > 0 && ` · en ${r.books} página(s) de otros libros`}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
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
      <CrosswordRepeats {...props} />
    </div>
  )
}
registerKind('crossword', {
  Form: CrosswordForm,
  async generate(page) {
    return generateViaBackend('crossword', page, { entries: await crosswordClues(page) })
  }
})

function ArrowwordForm(props: KindFormProps) {
  const { page, setParams } = props
  return (
    <div className="space-y-3.5">
      <ClueListSelect {...props} hint="Se usan las pistas cortas. El tema elegido se completa con todo el léxico para poder rellenar la rejilla." />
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
    return generateViaBackend('arrowword', page, { entries: await arrowwordClues(page) })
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
