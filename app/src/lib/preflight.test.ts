import { describe, it, expect } from 'vitest'
import { createBook } from './model'
import { buildPages } from './plan'
import { preflight, fontsUsed } from './preflight'

const FONTS = [
  { id: 'fredoka', family: 'Fredoka', commercialUse: true },
  { id: 'nunito', family: 'Nunito', commercialUse: true },
  { id: 'casera', family: 'Casera', commercialUse: false }
]

describe('preflight', () => {
  it('reports pending pages and page count issues', () => {
    const b = createBook('puzzles', 'T')
    b.plan.items = [{ kind: 'sudoku', count: 3, perPage: 1 }]
    b.plan.extraPages = []
    b.pages = buildPages(b)
    const c = preflight(b, FONTS)
    expect(c.find((x) => x.id === 'confirmed')!.level).toBe('error')
    expect(c.find((x) => x.id === 'count')!.level).toBe('error')
    expect(c.find((x) => x.id === 'fonts')!.level).toBe('ok')
  })

  it('passes for a confirmed 24-page book', () => {
    const b = createBook('puzzles', 'T')
    b.metadata.kdp.author = 'Autora'
    b.plan.items = [{ kind: 'sudoku', count: 20, perPage: 1 }]
    b.plan.extraPages = ['title_page', 'copyright']
    b.plan.solutionsPerPage = 10
    b.pages = buildPages(b).map((p) => ({ ...p, status: 'confirmed' as const }))
    expect(b.pages.length).toBe(24)
    const c = preflight(b, FONTS)
    expect(c.filter((x) => x.level !== 'ok')).toEqual([])
  })

  it('flags fonts without commercial license', () => {
    const b = createBook('handwriting', 'T')
    b.pages = buildPages(b)
    b.pages[0].elements.push({ id: 'x', type: 'text', x: 0, y: 0, w: 10, h: 10, rotation: 0, locked: false, props: { fontId: 'casera', text: 'a' } })
    expect(fontsUsed(b)).toContain('casera')
    expect(preflight(b, FONTS).find((x) => x.id === 'fonts')!.level).toBe('error')
  })
})
