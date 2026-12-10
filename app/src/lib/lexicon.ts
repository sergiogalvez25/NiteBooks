/**
 * Bundled lexicon (themes with levels and clues) + anti-repetition helpers.
 * Usage keys are normalized like the generators do (uppercase, no accents, Ñ kept).
 */
import { mandalaUsageKeys } from './mandalaStyles'
import type { LexiconEntry, LexiconIndex, LexiconTheme, PhraseBank, PhraseEntry } from '@/shared/api'

export const LEX_PREFIX = 'lex:'
export const LEX_ALL = 'lex:*'

export function isLexId(id: string | undefined | null): boolean {
  return !!id && id.startsWith(LEX_PREFIX)
}

export function normKey(w: string): string {
  return w
    .toUpperCase()
    .replace(/Ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\u0000/g, 'Ñ')
    .replace(/[^A-ZÑ]/g, '')
}

export type Usage = Record<string, number>

/** Small deterministic hash (for seeded tie-breaks). */
export function hash(s: string, seed = 0): number {
  let h = 2166136261 ^ seed
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/**
 * Words ordered by how little they have been used, keeping only the least-used tiers
 * needed to offer `want` candidates (at least `minPool`). Deterministic for a seed.
 */
export function pickWords(entries: LexiconEntry[], opts: { want: number; maxLevel: number; usage: Usage; seed: number; minLen?: number; maxLen?: number }): string[] {
  const minLen = opts.minLen ?? 3
  const maxLen = opts.maxLen ?? 99
  const pool = entries.filter((e) => e.l <= opts.maxLevel && normKey(e.w).length >= minLen && normKey(e.w).length <= maxLen)
  const sorted = pool
    .map((e) => ({ w: e.w, u: opts.usage[normKey(e.w)] ?? 0, h: hash(e.w, opts.seed) }))
    .sort((a, b) => a.u - b.u || a.h - b.h)
  const target = Math.max(opts.want * 2, opts.want + 6)
  if (sorted.length <= target) return sorted.map((x) => x.w)
  // include whole usage tiers until the pool is big enough
  const limitUsage = sorted[target - 1].u
  return sorted.filter((x) => x.u <= limitUsage).map((x) => x.w)
}

/** `want` phrases of one length level, least used first (usage keyed by text), seeded tie-break. */
export function pickPhrases(phrases: PhraseEntry[], opts: { want: number; level: number; usage: Usage; seed: number }): PhraseEntry[] {
  const pool = phrases.filter((p) => p.l === opts.level)
  return (pool.length ? pool : phrases)
    .map((p) => ({ p, u: opts.usage[p.t] ?? 0, h: hash(p.t, opts.seed) }))
    .sort((a, b) => a.u - b.u || a.h - b.h)
    .slice(0, opts.want)
    .map((x) => x.p)
}

export interface ClueChoice {
  word: string
  clue: string
  uses: number
}

/** One clue per word (least used first; seeded tie-break), words ordered by usage. */
export function pickClues(
  entries: LexiconEntry[],
  opts: { kind: 'short' | 'long'; maxLevel: number; wordUsage: Usage; clueUsage: Usage; seed: number; limit?: number }
): ClueChoice[] {
  const out: { word: string; clue: string; u: number; h: number }[] = []
  for (const e of entries) {
    if (e.l > opts.maxLevel) continue
    const cands = opts.kind === 'short' ? e.short : e.long.length ? e.long : e.short
    if (!cands.length) continue
    const clue = [...cands].sort((a, b) => (opts.clueUsage[a] ?? 0) - (opts.clueUsage[b] ?? 0) || hash(a, opts.seed) - hash(b, opts.seed))[0]
    out.push({ word: e.w, clue, u: opts.wordUsage[normKey(e.w)] ?? 0, h: hash(e.w, opts.seed) })
  }
  out.sort((a, b) => a.u - b.u || a.h - b.h)
  return (opts.limit ? out.slice(0, opts.limit) : out).map(({ word, clue, u }) => ({ word, clue, uses: u }))
}

/** Words and clues a generated page uses (for the usage ledger). */
export function extractUsage(kind: string, generated: any): { words: string[]; clues: string[] } {
  const words: string[] = []
  const clues: string[] = []
  for (const it of generated?.items ?? []) {
    if (kind === 'wordsearch') words.push(...(it.words ?? []))
    else if (kind === 'crossword') {
      for (const c of [...(it.across ?? []), ...(it.down ?? [])]) {
        words.push(c.word)
        clues.push(c.clue)
      }
    } else if (kind === 'arrowword') {
      for (const row of it.cells ?? []) for (const cell of row) for (const c of cell.clues ?? []) {
        words.push(c.word)
        clues.push(c.text)
      }
    } else if (kind === 'handwriting' && it.exercise === 'words') words.push(...(it.entries ?? []))
    // Phrases are tracked by their text in the "clues" bucket of the ledger.
    else if (kind === 'handwriting' && it.exercise === 'phrases') clues.push(...(it.entries ?? []))
    // Styled mandalas: style and pieces, so the next pages and books vary them.
    else if (kind === 'coloring') clues.push(...mandalaUsageKeys(it))
  }
  return { words: words.map(normKey), clues }
}

// ----------------------------------------------------------------- loading (renderer)
let indexCache: LexiconIndex | null = null
const themeCache = new Map<string, LexiconTheme>()

let phraseCache: PhraseBank | null = null

export async function lexiconPhrases(): Promise<PhraseBank> {
  if (!phraseCache) phraseCache = await window.api.lexicon.phrases()
  return phraseCache
}

/** Credit line required by Tatoeba's CC BY 2.0 FR licence. */
export const TATOEBA_ATTRIBUTION = 'Algunas frases proceden de Tatoeba (tatoeba.org), licencia CC BY 2.0 FR.'

export async function lexiconIndex(): Promise<LexiconIndex> {
  if (!indexCache) indexCache = await window.api.lexicon.index()
  return indexCache
}

export async function lexiconTheme(id: string): Promise<LexiconTheme> {
  if (!themeCache.has(id)) themeCache.set(id, await window.api.lexicon.theme(id))
  return themeCache.get(id)!
}

/** Entries of one theme, or of every theme for LEX_ALL. */
export async function lexiconEntries(listId: string): Promise<LexiconEntry[]> {
  const idx = await lexiconIndex()
  const ids = listId === LEX_ALL ? idx.themes.map((t) => t.id) : [listId.slice(LEX_PREFIX.length)]
  const all: LexiconEntry[] = []
  const seen = new Set<string>()
  for (const id of ids) {
    for (const e of (await lexiconTheme(id)).words) {
      const k = normKey(e.w)
      if (seen.has(k)) {
        // merge alternative clues of words present in several themes
        const prev = all.find((x) => normKey(x.w) === k)!
        prev.short = [...new Set([...prev.short, ...e.short])]
        prev.long = [...new Set([...prev.long, ...e.long])]
        continue
      }
      seen.add(k)
      all.push({ ...e, short: [...e.short], long: [...e.long] })
    }
  }
  return all
}
