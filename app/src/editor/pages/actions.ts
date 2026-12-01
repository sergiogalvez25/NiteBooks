import { toast } from 'sonner'
import { useEditor } from '@/store/editor'
import { kindEditors } from '../kinds/registry'
import { defaultParams } from '@/lib/kinds'
import { computeContainsAI, newSeed, type Page } from '@/lib/model'
import { kdpGeometry } from '@/lib/geometry'
import { extractUsage } from '@/lib/lexicon'

export function needsGeneration(page: Page): boolean {
  return page.role === 'content' && !!kindEditors[page.kind]?.generate
}

/** Generate (or regenerate with a new seed) the content of a page. */
export async function generatePage(pageId: string, opts: { newSeed?: boolean; resetParams?: boolean } = {}): Promise<boolean> {
  const st = useEditor.getState()
  const book = st.book
  const page = book?.pages.find((p) => p.id === pageId)
  if (!book || !page) return false
  const ed = kindEditors[page.kind]
  if (!ed?.generate) return false
  if (st.busy[pageId]) return false
  let target: Page = page
  if (opts.newSeed || opts.resetParams) {
    target = {
      ...page,
      seed: opts.newSeed ? newSeed() : page.seed,
      params: opts.resetParams ? { ...defaultParams(page.kind), puzzleCount: page.params.puzzleCount ?? 1, theme: page.params.theme ?? '' } : page.params
    }
  }
  const problem = ed.validate?.(target, book)
  if (problem) {
    toast.error(problem)
    return false
  }
  st.setBusy(pageId, 'Generando…')
  try {
    const { paramsPatch, ...generated } = await ed.generate(target, book)
    useEditor.getState().updatePage(pageId, (p) => ({
      ...p,
      seed: target.seed,
      params: { ...target.params, ...(paramsPatch ?? {}) },
      generated,
      status: 'generated'
    }))
    if (generated.containsAI !== undefined) {
      const st2 = useEditor.getState()
      const ai = computeContainsAI(st2.book!)
      if (ai !== st2.book!.containsAI) st2.updateBook((b) => ({ ...b, containsAI: ai }))
    }
    syncSolutionStatuses(pageId)
    // Usage ledger: remember which words/clues this page uses (anti-repetition across books).
    const used = extractUsage(page.kind, generated)
    void window.api.usage.set(book.id, pageId, used.words, used.clues).catch(() => undefined)
    if (generated.warnings?.length) toast.warning(generated.warnings[0])
    return true
  } catch (e: any) {
    toast.error('No se pudo generar la página', { description: e?.message ?? String(e) })
    return false
  } finally {
    useEditor.getState().setBusy(pageId, undefined)
  }
}

/** Solution pages depending on `pageId` go back to "generated" (need review again). */
export function syncSolutionStatuses(pageId: string) {
  const { book, updatePage } = useEditor.getState()
  if (!book) return
  for (const sp of book.pages) {
    if (sp.role !== 'solution' || !sp.solutionRefs?.some((r) => r.pageId === pageId)) continue
    const all = sp.solutionRefs.every((r) => !!useEditor.getState().book!.pages.find((p) => p.id === r.pageId)?.generated)
    const status = all ? 'generated' : 'pending'
    if (sp.status !== status) updatePage(sp.id, (p) => ({ ...p, status }), { history: false })
  }
}

export function canConfirm(page: Page): string | null {
  if (page.kind === 'cover_image' && !page.params.file) return 'Importa la imagen de portada antes de confirmarla.'
  if (page.kind === 'cover_image' && typeof page.params.aiGenerated !== 'boolean') return 'Indica si la portada está generada con IA.'
  if (page.role === 'content' && needsGeneration(page) && !page.generated) return 'Genera la página antes de confirmarla.'
  if (page.role === 'solution' && page.status === 'pending') return 'Las soluciones aparecerán cuando se generen sus pasatiempos.'
  return null
}

export function confirmCurrent(): void {
  const { book, pageId, confirmPage } = useEditor.getState()
  const page = book?.pages.find((p) => p.id === pageId)
  if (!page) return
  const problem = canConfirm(page)
  if (problem) {
    toast.error(problem)
    return
  }
  const next = confirmPage(page.id)
  if (!next) toast.success('¡Todas las páginas de este paso están confirmadas!')
}

export function geomForPage(pageId: string) {
  const book = useEditor.getState().book!
  const page = book.pages.find((p) => p.id === pageId)!
  return kdpGeometry(book.format, book.pages.length, page.index)
}
