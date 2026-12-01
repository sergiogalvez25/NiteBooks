/**
 * Runs a parsed Fast Book: creates the book, fills every page's parameters and generates
 * all content with the same generators as the editor. The result is a normal book (pages
 * "generated", not confirmed) that opens in the editor for review.
 */
import '@/editor/kinds'
import { kindEditors } from '@/editor/kinds/registry'
import { renderThumbnail } from '@/editor/thumbnail'
import { buildFastBook, type FastBook } from '@/lib/fastbook'
import { extractUsage } from '@/lib/lexicon'
import { KINDS } from '@/lib/kinds'
import { computeContainsAI, type Book } from '@/lib/model'

export interface FastProgress {
  done: number
  total: number
  message: string
}

export interface FastFailure {
  page: number
  label: string
  error: string
}

export interface FastRunResult {
  bookId: string
  pages: number
  failures: FastFailure[]
}

export async function runFastBook(spec: FastBook, onProgress: (p: FastProgress) => void, cancelled: () => boolean = () => false): Promise<FastRunResult> {
  onProgress({ done: 0, total: 1, message: 'Creando el libro…' })
  const created = await window.api.library.create(spec.type, spec.meta.title)
  let book: Book = buildFastBook(created, spec)
  await window.api.library.save(book)

  const content = book.pages.filter((p) => p.role === 'content' && kindEditors[p.kind]?.generate)
  const failures: FastFailure[] = []
  for (const [i, original] of content.entries()) {
    if (cancelled()) break
    const label = `${KINDS[original.kind].label}${original.number ? ` nº ${original.number}` : ''}`
    onProgress({ done: i, total: content.length, message: `Generando ${label} (página ${original.index})…` })
    const page = book.pages.find((p) => p.id === original.id)!
    const ed = kindEditors[page.kind]!
    const problem = ed.validate?.(page, book)
    if (problem) {
      failures.push({ page: page.index, label, error: problem })
      continue
    }
    try {
      const { paramsPatch, ...generated } = await ed.generate!(page, book)
      book = {
        ...book,
        pages: book.pages.map((p) => (p.id === page.id ? { ...p, params: { ...p.params, ...(paramsPatch ?? {}) }, generated, status: 'generated' } : p))
      }
      // Remember the words and clues used, so the next pages (and books) do not repeat them.
      const used = extractUsage(page.kind, generated)
      await window.api.usage.set(book.id, page.id, used.words, used.clues).catch(() => undefined)
    } catch (e: any) {
      failures.push({ page: page.index, label, error: e?.message ?? String(e) })
    }
    if ((i + 1) % 6 === 0) await window.api.library.save(book)
  }

  // Solutions follow their puzzles; extras are ready to review.
  book = {
    ...book,
    pages: book.pages.map((p) => {
      if (p.role === 'solution') {
        const all = (p.solutionRefs ?? []).every((r) => !!book.pages.find((x) => x.id === r.pageId)?.generated)
        return { ...p, status: all ? 'generated' : 'pending' }
      }
      return p
    }),
    status: 'in_progress',
    wizardStep: 3
  }
  book.containsAI = computeContainsAI(book)
  await window.api.library.save(book)
  onProgress({ done: content.length, total: content.length, message: 'Creando la miniatura…' })
  const thumb = await renderThumbnail(book).catch(() => null)
  if (thumb) await window.api.library.saveThumb(book.id, thumb).catch(() => undefined)
  onProgress({ done: content.length, total: content.length, message: '' })
  return { bookId: book.id, pages: book.pages.length, failures }
}
