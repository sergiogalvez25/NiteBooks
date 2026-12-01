import { join } from 'node:path'
import { existsSync, readFileSync } from 'node:fs'
import { bundledResourcesDir } from './paths'
import { writeAtomic } from './library'

/** Bundled, read-only lexicon (resources/lexicon), shipped and updated with the app. */
export function lexiconIndex(): unknown {
  const f = join(bundledResourcesDir(), 'lexicon', 'index.json')
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf-8')) : { version: 0, themes: [] }
}

export function lexiconTheme(id: string): unknown {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error('Tema no válido')
  return JSON.parse(readFileSync(join(bundledResourcesDir(), 'lexicon', `${id}.json`), 'utf-8'))
}

/** Bundled phrases for handwriting practice (resources/phrases, Tatoeba CC BY 2.0 FR). */
export function lexiconPhrases(): unknown {
  const f = join(bundledResourcesDir(), 'phrases', 'tatoeba-es.json')
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf-8')) : { phrases: [] }
}

/**
 * Library-wide usage ledger (<library>/usage.json): which words and clues each page
 * uses, so generators can prefer what has not been used in other books.
 */
interface UsageFile {
  version: 1
  pages: Record<string, { words: string[]; clues: string[] }>
}

export class UsageLedger {
  constructor(private readonly libRoot: () => string) {}

  private file(): string {
    return join(this.libRoot(), 'usage.json')
  }

  private read(): UsageFile {
    try {
      const d = JSON.parse(readFileSync(this.file(), 'utf-8'))
      if (d?.pages) return d
    } catch {
      /* new ledger */
    }
    return { version: 1, pages: {} }
  }

  set(bookId: string, pageId: string, words: string[], clues: string[]): void {
    const d = this.read()
    d.pages[`${bookId}:${pageId}`] = { words: [...new Set(words)], clues: [...new Set(clues)] }
    writeAtomic(this.file(), JSON.stringify(d))
  }

  removeBook(bookId: string): void {
    const d = this.read()
    for (const k of Object.keys(d.pages)) if (k.startsWith(`${bookId}:`)) delete d.pages[k]
    writeAtomic(this.file(), JSON.stringify(d))
  }

  /** Usage counts across the library, optionally ignoring one book (the one being edited). */
  counts(excludeBookId?: string): { words: Record<string, number>; clues: Record<string, number> } {
    const words: Record<string, number> = {}
    const clues: Record<string, number> = {}
    for (const [k, v] of Object.entries(this.read().pages)) {
      if (excludeBookId && k.startsWith(`${excludeBookId}:`)) continue
      for (const w of v.words) words[w] = (words[w] ?? 0) + 1
      for (const c of v.clues) clues[c] = (clues[c] ?? 0) + 1
    }
    return { words, clues }
  }
}
