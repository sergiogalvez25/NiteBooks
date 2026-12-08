import { useEffect, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { Select } from '@/components/ui/select'
import { Field } from '@/components/ui/primitives'
import { listTextResources, loadClues, loadWordlist, useTextResources, type ClueEntry } from '@/lib/resources'
import { LEX_ALL, LEX_PREFIX, extractUsage, isLexId, lexiconEntries, lexiconIndex, lexiconPhrases, normKey, pickClues, pickPhrases, pickWords, type Usage } from '@/lib/lexicon'
import type { LexiconThemeInfo } from '@/shared/api'
import type { Page } from '@/lib/model'

export const LEVELS = [
  { value: '1', label: 'Fácil (vocabulario común)' },
  { value: '2', label: 'Fácil y media' },
  { value: '3', label: 'Todas (incluye difíciles)' }
]

/** Themes that make sense as a word-search/crossword theme (not grammar buckets). */
const NOT_A_THEME = new Set(['general'])

export function useLexiconThemes(): LexiconThemeInfo[] {
  const [t, setT] = useState<LexiconThemeInfo[]>([])
  useEffect(() => {
    void lexiconIndex().then((i) => setT(i.themes))
  }, [])
  return t
}

/** Word sources: bundled lexicon themes + the user's lists in Recursos. */
export function useWordSourceOptions(kind: 'wordlists' | 'clues') {
  const themes = useLexiconThemes()
  const { items } = useTextResources(kind)
  const lex = themes
    .filter((t) => !NOT_A_THEME.has(t.id) || kind === 'clues')
    .map((t) => ({ value: `${LEX_PREFIX}${t.id}`, label: `★ ${t.name} (${t.words})` }))
  const own = items.map((l) => ({ value: l.id, label: `${l.name} (${l.count})` }))
  const all = kind === 'clues' ? [{ value: LEX_ALL, label: '★ Todo el léxico NiteBooks' }] : []
  return { options: [...all, ...lex, ...own], themes }
}

export async function themeName(listId: string): Promise<string> {
  if (listId === LEX_ALL) return ''
  if (isLexId(listId)) return (await lexiconIndex()).themes.find((t) => `${LEX_PREFIX}${t.id}` === listId)?.name ?? ''
  return (await listTextResources('wordlists')).find((l) => l.id === listId)?.name ?? ''
}

/** Empty choice = rotate through the lexicon themes by puzzle number (variety without setup). */
export async function resolveWordSource(listId: string, page: Page): Promise<string> {
  if (listId) return listId
  const themes = (await lexiconIndex()).themes.filter((t) => !NOT_A_THEME.has(t.id))
  if (!themes.length) return (await listTextResources('wordlists'))[0]?.id ?? ''
  return `${LEX_PREFIX}${themes[((page.number ?? 1) - 1) % themes.length].id}`
}

// Usage counts include this book too, so a book does not repeat itself either.
const counts = () => window.api.usage.counts()

/** Words for a word search (least-used first). */
export async function wordsForPage(page: Page, want: number, maxLen: number): Promise<{ words: string[]; theme: string }> {
  const listId = await resolveWordSource(page.params.wordlistId, page)
  const theme = await themeName(listId)
  if (!isLexId(listId)) return { words: await loadWordlist(listId), theme }
  const entries = await lexiconEntries(listId)
  const u = await counts()
  return { words: pickWords(entries, { want, maxLevel: Number(page.params.level ?? 3), usage: u.words, seed: page.seed, maxLen }), theme }
}

/** Tatoeba phrases for a handwriting page: chosen length level, least used in the library first. */
export async function phrasesForPage(page: Page, want: number): Promise<string[]> {
  const bank = await lexiconPhrases()
  const u = await counts()
  return pickPhrases(bank.phrases, { want, level: Number(page.params.phraseLevel ?? 1), usage: u.clues, seed: page.seed }).map((p) => p.t)
}

/**
 * Usage counts without the page's own current content: regenerating a page must not
 * count the words it is about to replace as "used elsewhere".
 */
export async function countsWithoutPage(page: Page): Promise<{ words: Usage; clues: Usage }> {
  const u = await counts()
  if (!page.generated) return u
  const own = extractUsage(page.kind, page.generated)
  const words = { ...u.words }
  const clues = { ...u.clues }
  for (const w of new Set(own.words)) if (words[w]) words[w] -= 1
  for (const c of new Set(own.clues)) if (clues[c]) clues[c] -= 1
  return { words, clues }
}

/** word;clue entries for crosswords (long clues) and arrowwords (short clues), with their usage. */
export async function cluesForPage(page: Page, kind: 'short' | 'long'): Promise<ClueEntry[]> {
  const listId = page.params.clueListId || LEX_ALL
  const u = await countsWithoutPage(page)
  if (!isLexId(listId)) return (await loadClues(listId)).map((e) => ({ ...e, uses: u.words[normKey(e.word)] ?? 0 }))
  const entries = await lexiconEntries(listId)
  return pickClues(entries, { kind, maxLevel: Number(page.params.level ?? 3), wordUsage: u.words, clueUsage: u.clues, seed: page.seed })
}

/** "233 palabras · 180 sin usar en tu biblioteca" */
export function Coverage({ listId }: { listId: string }) {
  const [text, setText] = useState('')
  useEffect(() => {
    let alive = true
    ;(async () => {
      if (!isLexId(listId)) return setText('')
      const entries = await lexiconEntries(listId)
      const u = await window.api.usage.counts()
      const unused = entries.filter((e) => !u.words[normKey(e.w)]).length
      if (alive) setText(`${entries.length} palabras · ${unused} sin usar todavía en tu biblioteca`)
    })()
    return () => {
      alive = false
    }
  }, [listId])
  if (!text) return null
  return (
    <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground" data-testid="coverage">
      <Sparkles className="h-3 w-3 text-primary" /> {text}
    </p>
  )
}

export function LevelSelect({ value, onChange }: { value: number | undefined; onChange: (v: number) => void }) {
  return (
    <Field label="Nivel del vocabulario">
      <Select ariaLabel="Nivel del vocabulario" value={String(value ?? 3)} onValueChange={(v) => onChange(Number(v))} options={LEVELS} />
    </Field>
  )
}
