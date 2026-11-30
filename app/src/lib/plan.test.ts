import { describe, it, expect } from 'vitest'
import { createBook, type Book } from './model'
import { buildPages, planWarnings, pageTitle, droppedGeneratedPages } from './plan'

function book(): Book {
  const b = createBook('puzzles', 'Plan')
  b.plan.items = [
    { kind: 'wordsearch', count: 3, perPage: 1 },
    { kind: 'sudoku', count: 2, perPage: 1 }
  ]
  b.plan.extraPages = ['title_page', 'copyright']
  b.plan.solutionsMode = 'end'
  b.plan.solutionsPerPage = 4
  return b
}

describe('buildPages', () => {
  it('builds blocks + solutions at the end', () => {
    const b = book()
    const pages = buildPages(b)
    expect(pages.map((p) => p.kind)).toEqual(['title_page', 'copyright', 'wordsearch', 'wordsearch', 'wordsearch', 'sudoku', 'sudoku', 'solutions', 'solutions'])
    expect(pages.map((p) => p.index)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    const sol = pages.filter((p) => p.role === 'solution')
    expect(sol[0].solutionRefs).toHaveLength(3)
    expect(sol[1].solutionRefs).toHaveLength(2)
  })

  it('interleaves', () => {
    const b = book()
    b.plan.orderMode = 'interleaved'
    b.plan.extraPages = []
    b.plan.solutionsMode = 'none'
    expect(buildPages(b).map((p) => p.kind)).toEqual(['wordsearch', 'sudoku', 'wordsearch', 'sudoku', 'wordsearch'])
  })

  it('places solutions after each block', () => {
    const b = book()
    b.plan.extraPages = []
    b.plan.solutionsMode = 'after_each_block'
    expect(buildPages(b).map((p) => p.kind)).toEqual(['wordsearch', 'wordsearch', 'wordsearch', 'solutions', 'sudoku', 'sudoku', 'solutions'])
  })

  it('pads to even with a blank page', () => {
    const b = book()
    b.plan.extraPages = ['title_page', 'copyright', 'blank_to_even']
    const pages = buildPages(b)
    expect(pages.length % 2).toBe(0)
    expect(pages[pages.length - 1].kind).toBe('blank')
  })

  it('preserves existing pages and generated content when the plan changes', () => {
    const b = book()
    b.pages = buildPages(b)
    const ws1 = b.pages.find((p) => p.key === 'wordsearch#1')!
    ws1.generated = { grid: [] }
    ws1.status = 'confirmed'
    b.plan.items[0].count = 5
    const next = buildPages(b)
    const again = next.find((p) => p.key === 'wordsearch#1')!
    expect(again.id).toBe(ws1.id)
    expect(again.status).toBe('confirmed')
    expect(next.filter((p) => p.kind === 'wordsearch')).toHaveLength(5)
  })

  it('reports generated pages that would be dropped', () => {
    const b = book()
    b.pages = buildPages(b)
    b.pages.find((p) => p.key === 'wordsearch#3')!.generated = { x: 1 }
    const plan = { ...b.plan, items: [{ kind: 'wordsearch' as const, count: 2, perPage: 1 }] }
    expect(droppedGeneratedPages(b, plan).map((p) => p.key)).toEqual(['wordsearch#3'])
  })

  it('keeps manual order and appends new pages', () => {
    const b = book()
    b.plan.orderMode = 'manual'
    b.plan.extraPages = []
    b.plan.solutionsMode = 'none'
    b.pages = buildPages(b)
    // user moves the last sudoku to the front
    const sud = b.pages.pop()!
    b.pages.unshift(sud)
    b.plan.items[0].count = 4
    const keys = buildPages(b).map((p) => p.key)
    expect(keys).toEqual(['sudoku#2', 'wordsearch#1', 'wordsearch#2', 'wordsearch#3', 'sudoku#1', 'wordsearch#4'])
  })

  it('supports several puzzles per page', () => {
    const b = book()
    b.plan.items = [{ kind: 'sudoku', count: 5, perPage: 2 }]
    b.plan.extraPages = []
    const pages = buildPages(b)
    const content = pages.filter((p) => p.role === 'content')
    expect(content).toHaveLength(3)
    expect(content.map((p) => p.params.puzzleCount)).toEqual([2, 2, 1])
    expect(content.map((p) => p.number)).toEqual([1, 3, 5])
    expect(pageTitle(content[0])).toBe('Sudokus nº 1–2')
    expect(pageTitle(content[2])).toBe('Sudoku nº 5')
    const refs = pages.filter((p) => p.role === 'solution').flatMap((p) => p.solutionRefs!)
    expect(refs).toHaveLength(5)
  })

  it('puts the cover image first, followed by a blank verso', () => {
    const b = book()
    b.plan.extraPages = ['cover_image', 'title_page']
    const pages = buildPages(b)
    expect(pages.slice(0, 3).map((p) => p.kind)).toEqual(['cover_image', 'blank', 'title_page'])
    expect(pages[0].status).toBe('pending')
    expect(pages[1].status).toBe('generated')
  })

  it('coloring single-sided inserts back pages', () => {
    const b = createBook('coloring', 'Colorear')
    b.plan.items = [{ kind: 'coloring', count: 3, perPage: 1 }]
    b.plan.extraPages = []
    b.plan.singleSided = true
    expect(buildPages(b).map((p) => p.kind)).toEqual(['coloring', 'coloring_back', 'coloring', 'coloring_back', 'coloring', 'coloring_back'])
  })
})

describe('planWarnings', () => {
  it('warns below 24 pages and on odd totals', () => {
    const w = planWarnings(23, 'puzzles')
    expect(w.some((x) => x.level === 'error' && x.message.includes('24'))).toBe(true)
    expect(w.some((x) => x.level === 'warning' && x.message.includes('impar'))).toBe(true)
    expect(planWarnings(24, 'puzzles').filter((x) => x.level !== 'info')).toHaveLength(0)
  })
})
