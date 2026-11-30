import { KDP } from './kdpSpecs'
import { KINDS, defaultParams } from './kinds'
import {
  newSeed,
  uid,
  type Book,
  type ContentKind,
  type ExtraKind,
  type Page,
  type PageElement,
  type Plan,
  type SolutionRef
} from './model'

export function contentElement(): PageElement {
  return { id: uid(), type: 'puzzle', x: 0, y: 0, w: 0, h: 0, rotation: 0, locked: false, name: 'Contenido', props: { autoFit: true } }
}

function newPage(partial: Partial<Page> & Pick<Page, 'role' | 'kind' | 'key'>): Page {
  return {
    id: uid(),
    index: 0,
    status: 'pending',
    params: defaultParams(partial.kind),
    seed: newSeed(),
    generated: null,
    elements: [contentElement()],
    overrides: {},
    ...partial
  }
}

const FRONT_EXTRAS: ExtraKind[] = ['cover_image', 'belongs_to', 'title_page', 'copyright', 'instructions']

function sameRefs(a: SolutionRef[] | undefined, b: SolutionRef[]): boolean {
  if (!a || a.length !== b.length) return false
  return a.every((r, i) => r.pageId === b[i].pageId && r.item === b[i].item)
}

export interface PlanWarning {
  level: 'error' | 'warning' | 'info'
  message: string
}

/**
 * Rebuild the page list from the plan, preserving existing pages (by stable key)
 * and their generated content and status.
 */
export function buildPages(book: Book, plan: Plan = book.plan): Page[] {
  const existing = new Map(book.pages.map((p) => [p.key, p]))
  const used = new Set<string>()
  const take = (key: string): Page | undefined => {
    const p = existing.get(key)
    if (p) used.add(key)
    return p
  }

  // 1. Content pages per plan item (merge duplicated kinds).
  const perKind = new Map<ContentKind, { count: number; perPage: number }>()
  for (const it of plan.items) {
    if (it.count <= 0) continue
    const prev = perKind.get(it.kind)
    perKind.set(it.kind, { count: (prev?.count ?? 0) + it.count, perPage: Math.max(1, it.perPage || 1) })
  }
  const lists = new Map<ContentKind, Page[]>()
  for (const [kind, { count, perPage }] of perKind) {
    const n = Math.ceil(count / perPage)
    const pages: Page[] = []
    for (let i = 0; i < n; i++) {
      const key = `${kind}#${i + 1}`
      const puzzleCount = Math.min(perPage, count - i * perPage)
      const number = i * perPage + 1
      const old = take(key)
      if (old) {
        const p: Page = { ...old, number, params: { ...old.params, puzzleCount } }
        if ((old.params.puzzleCount ?? 1) !== puzzleCount && old.generated) {
          p.generated = null
          p.status = 'pending'
        }
        pages.push(p)
      } else {
        pages.push(newPage({ role: 'content', kind, key, number, params: { ...defaultParams(kind), puzzleCount } }))
      }
    }
    lists.set(kind, pages)
  }

  // 2. Ordering.
  let content: Page[] = []
  const kindsInOrder = [...perKind.keys()]
  if (plan.orderMode === 'interleaved') {
    const max = Math.max(0, ...[...lists.values()].map((l) => l.length))
    for (let i = 0; i < max; i++) for (const k of kindsInOrder) if (lists.get(k)![i]) content.push(lists.get(k)![i])
  } else if (plan.orderMode === 'manual') {
    const all = new Map<string, Page>()
    for (const l of lists.values()) for (const p of l) all.set(p.key, p)
    for (const old of book.pages) {
      if (old.role === 'content' && all.has(old.key)) {
        content.push(all.get(old.key)!)
        all.delete(old.key)
      }
    }
    content.push(...all.values())
  } else {
    for (const k of kindsInOrder) content.push(...lists.get(k)!)
  }

  // 3. Blocks (for solutions placement): consecutive runs of the same kind.
  const blocks: Page[][] = []
  for (const p of content) {
    const last = blocks[blocks.length - 1]
    if (last && last[0].kind === p.kind) last.push(p)
    else blocks.push([p])
  }

  const makeSolutionPages = (pages: Page[], scope: string): Page[] => {
    const out: Page[] = []
    const byKind = new Map<string, SolutionRef[]>()
    for (const p of pages) {
      if (!KINDS[p.kind].hasSolution) continue
      const refs = byKind.get(p.kind) ?? []
      for (let j = 0; j < (p.params.puzzleCount ?? 1); j++) refs.push({ pageId: p.id, item: j })
      byKind.set(p.kind, refs)
    }
    const per = Math.max(1, plan.solutionsPerPage || 1)
    for (const [kind, refs] of byKind) {
      // Differences and big puzzles: keep at most what fits sensibly.
      const chunk = kind === 'differences' ? Math.min(per, 2) : per
      for (let c = 0; c * chunk < refs.length; c++) {
        const slice = refs.slice(c * chunk, (c + 1) * chunk)
        const key = `sol:${scope}:${kind}:${c + 1}`
        const old = take(key)
        const allGenerated = slice.every((r) => content.find((p) => p.id === r.pageId)?.generated)
        const status = old && old.status === 'confirmed' && sameRefs(old.solutionRefs, slice) ? 'confirmed' : allGenerated ? 'generated' : 'pending'
        const params = { ...(old?.params ?? {}), solvedKind: kind }
        out.push(
          old
            ? { ...old, solutionRefs: slice, status, params }
            : newPage({ role: 'solution', kind: 'solutions', key, solutionRefs: slice, status, params })
        )
      }
    }
    return out
  }

  // 4. Assemble.
  const result: Page[] = []
  for (const k of FRONT_EXTRAS) {
    if (!plan.extraPages.includes(k as any)) continue
    // The cover needs an image first, so it starts pending.
    result.push(take(`extra:${k}`) ?? newPage({ role: 'extra', kind: k, key: `extra:${k}`, status: k === 'cover_image' ? 'pending' : 'generated' }))
  }
  // A full-page cover is page 1 (recto); a blank verso keeps the content on the same sides.
  if (plan.extraPages.includes('cover_image')) {
    const k = 'extra:cover_back'
    result.splice(1, 0, take(k) ?? newPage({ role: 'extra', kind: 'blank', key: k, status: 'generated' }))
  }
  const withBacks = (pages: Page[]): Page[] => {
    if (book.type !== 'coloring' || !plan.singleSided) return pages
    const out: Page[] = []
    for (const p of pages) {
      out.push(p)
      if (p.kind === 'coloring') {
        const key = `back:${p.id}`
        out.push(take(key) ?? newPage({ role: 'extra', kind: 'coloring_back', key, status: 'generated' }))
      }
    }
    return out
  }
  const solutionsOn = plan.solutionsMode !== 'none' && book.type === 'puzzles'
  if (solutionsOn && plan.solutionsMode === 'after_each_block') {
    blocks.forEach((b, i) => {
      result.push(...withBacks(b))
      result.push(...makeSolutionPages(b, `b${i + 1}`))
    })
  } else {
    result.push(...withBacks(content))
    if (solutionsOn) result.push(...makeSolutionPages(content, 'end'))
  }
  if (plan.extraPages.includes('blank_to_even') && result.length % 2 === 1) {
    result.push(take('extra:blank_end') ?? newPage({ role: 'extra', kind: 'blank', key: 'extra:blank_end', status: 'generated' }))
  }
  return result.map((p, i) => ({ ...p, index: i + 1 }))
}

/** Generated content pages that would be dropped by applying `plan`. */
export function droppedGeneratedPages(book: Book, plan: Plan): Page[] {
  const next = new Set(buildPages(book, plan).map((p) => p.key))
  return book.pages.filter((p) => p.role === 'content' && p.generated && !next.has(p.key))
}

export function planWarnings(total: number, bookType: Book['type']): PlanWarning[] {
  const w: PlanWarning[] = []
  if (total < KDP.minPages)
    w.push({ level: 'error', message: `KDP exige al menos ${KDP.minPages} páginas (ahora ${total}).` })
  if (total > KDP.maxPages) w.push({ level: 'error', message: `KDP admite como máximo ${KDP.maxPages} páginas.` })
  if (total % 2 === 1)
    w.push({ level: 'warning', message: 'El total es impar: añade una página o activa «Página en blanco para cuadrar».' })
  w.push({ level: 'info', message: 'El número de páginas determina el medianil (margen interior) mínimo.' })
  if (bookType === 'coloring') w.push({ level: 'info', message: 'Con «a una cara», cada dibujo lleva detrás una página sin imprimir.' })
  return w
}

export const HANDWRITING_TITLE: Record<string, string> = {
  prewriting: 'Trazos',
  letters: 'Letras',
  syllables: 'Sílabas',
  words: 'Palabras',
  phrases: 'Frases',
  numbers: 'Números'
}

/** Header title for a page, e.g. "Sopa de letras nº 12". */
export function pageTitle(page: Page, bookType?: Book['type']): string {
  if (page.overrides?.header?.text) return page.overrides.header.text
  if (page.role === 'solution') return 'Soluciones'
  if (page.role === 'extra') return KINDS[page.kind].label
  const k = KINDS[page.kind]
  if (page.kind === 'coloring') return page.params?.title || ''
  if (page.kind === 'handwriting') return page.params?.title || HANDWRITING_TITLE[page.params?.exercise as string] || k.label
  const n = page.number ?? 1
  const count = page.params?.puzzleCount ?? 1
  return count > 1 ? `${k.plural} nº ${n}–${n + count - 1}` : `${k.label} nº ${n}`
}
