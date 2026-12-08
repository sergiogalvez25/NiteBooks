/**
 * Word repetition across the crosswords of a book: which answers appear in more than
 * one puzzle, and on which pages. Used by the crossword form and by the preflight.
 */
import type { Book, Page } from './model'
import { normKey } from './lexicon'

export interface WordRepeat {
  word: string
  /** Number of puzzles (not pages) where the word is an answer. */
  puzzles: number
  /** Physical page indexes, without duplicates, in order. */
  pages: number[]
}

/** Answers of every crossword item on a page (one entry per puzzle). */
export function crosswordWords(page: Page): string[][] {
  if (page.kind !== 'crossword' || page.role !== 'content') return []
  return (page.generated?.items ?? []).map((it: any) => [...new Set<string>([...(it.across ?? []), ...(it.down ?? [])].map((c: any) => normKey(String(c.word ?? ''))).filter(Boolean))])
}

/** Every crossword answer used by more than one puzzle of the book, most repeated first. */
export function crosswordRepeats(book: Book): WordRepeat[] {
  const map = new Map<string, WordRepeat>()
  for (const p of book.pages) {
    for (const words of crosswordWords(p)) {
      for (const w of words) {
        const r = map.get(w) ?? { word: w, puzzles: 0, pages: [] }
        r.puzzles += 1
        if (!r.pages.includes(p.index)) r.pages.push(p.index)
        map.set(w, r)
      }
    }
  }
  return [...map.values()].filter((r) => r.puzzles > 1).sort((a, b) => b.puzzles - a.puzzles || a.word.localeCompare(b.word))
}

/** Short Spanish summary: "NUTRICIONISTA ×32, ALIMENTACION ×20 y 5 más". */
export function repeatsSummary(repeats: WordRepeat[], max = 5): string {
  const head = repeats.slice(0, max).map((r) => `${r.word} ×${r.puzzles}`)
  const rest = repeats.length - head.length
  return rest > 0 ? `${head.join(', ')} y ${rest} más` : head.join(', ')
}
