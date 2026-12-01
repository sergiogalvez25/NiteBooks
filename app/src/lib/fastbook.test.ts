import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildFastBook, parseFastBook, resolveValue, type FastBookContext } from './fastbook'
import { createBook } from './model'
import { autoBackPoints, autoTagline, coverGeometry, coverTexts } from './cover'
import { inToPt } from './kdpSpecs'

const RES = join(__dirname, '..', '..', '..', 'resources')
const read = (p: string) => readFileSync(join(RES, p), 'utf-8')
const ctx: FastBookContext = {
  templates: JSON.parse(read('templates.json')),
  themes: JSON.parse(read('lexicon/index.json')).themes.map((t: any) => t.id),
  themeWords: Object.fromEntries(JSON.parse(read('lexicon/index.json')).themes.map((t: any) => [t.id, t.words])),
  fonts: JSON.parse(read('fonts/fonts.json')).filter((f: any) => f.commercialUse).map((f: any) => f.id)
}
const example = (name: string) => read(`fastbooks/ejemplos/${name}.json`)

function build(text: string) {
  const r = parseFastBook(text, ctx)
  expect(r.errors).toEqual([])
  return { r, book: buildFastBook(createBook(r.spec!.type, r.spec!.meta.title), r.spec!) }
}

describe('Fast Books', () => {
  it('resolves cycles, progressions and nested values per page', () => {
    expect([0, 1, 2, 3].map((i) => resolveValue({ cycle: ['a', 'b', 'c'] }, i, 4))).toEqual(['a', 'b', 'c', 'a'])
    expect([0, 1, 2, 3, 4, 5].map((i) => resolveValue({ progression: [1, 2, 3] }, i, 6))).toEqual([1, 1, 2, 2, 3, 3])
    expect(resolveValue({ axes: { cycle: [8, 10] }, motifs: ['petal'] }, 1, 4)).toEqual({ axes: 10, motifs: ['petal'] })
  })

  it('builds the puzzles example: template, plan, per-page params, extras and cover', () => {
    const { r, book } = build(example('pasatiempos-animales'))
    expect(r.summary!.totalPages).toBeGreaterThanOrEqual(24)
    expect(book.format.design.templateId).toBe('tpl-sopa-de-colores')
    expect(book.format.colorMode).toBe('bw')
    expect(book.metadata.kdp.keywords).toHaveLength(7)
    expect(book.plan.items.map((i) => [i.kind, i.count])).toEqual([
      ['wordsearch', 12],
      ['sudoku', 6],
      ['maze', 4]
    ])
    const ws = book.pages.filter((p) => p.kind === 'wordsearch')
    expect(ws.slice(0, 4).map((p) => p.params.wordlistId)).toEqual(['lex:animales', 'lex:animales', 'lex:animales', 'lex:animales'])
    expect([ws[0].params.level, ws[11].params.level]).toEqual([1, 3])
    const su = book.pages.filter((p) => p.kind === 'sudoku').map((p) => p.params.difficulty)
    expect(su).toEqual(['easy', 'easy', 'medium', 'medium', 'hard', 'hard'])
    const mz = book.pages.filter((p) => p.kind === 'maze')
    expect(mz.map((p) => p.params.shape)).toEqual(['rect', 'circular', 'rect', 'circular'])
    expect(mz[0].params.rows).toBe(18)
    expect(book.pages.find((p) => p.kind === 'instructions')!.params.title).toBe('Cómo se juega')
    expect(book.pages.find((p) => p.kind === 'title_page')!.params.title).toBe('Pasatiempos de animales')
    expect(book.cover.generator).toMatchObject({ enabled: true, layout: 'band', tagline: '22 pasatiempos de animales' })
    expect(book.pages.some((p) => p.role === 'solution')).toBe(true)
  })

  it('is deterministic with a seed', () => {
    const a = build(example('pasatiempos-animales')).book.pages.filter((p) => p.role === 'content').map((p) => p.seed)
    const b = build(example('pasatiempos-animales')).book.pages.filter((p) => p.role === 'content').map((p) => p.seed)
    expect(a).toEqual(b)
  })

  it('chains handwriting sections of the same kind in order', () => {
    const { book } = build(example('caligrafia-primeras-letras'))
    const ex = book.pages.filter((p) => p.kind === 'handwriting').map((p) => p.params.exercise)
    expect(ex).toEqual([...Array(2).fill('prewriting'), ...Array(10).fill('letters'), ...Array(5).fill('syllables'), ...Array(5).fill('words'), ...Array(4).fill('phrases')])
    expect(book.pages.some((p) => p.kind === 'belongs_to')).toBe(true)
    expect(book.cover.generator?.layout).toBe('band')
  })

  it('resolves nested coloring parameters and keeps the template by name', () => {
    const { book } = build(example('mandalas-zen'))
    const col = book.pages.filter((p) => p.kind === 'coloring')
    expect(col.slice(0, 4).map((p) => p.params.mandala.axes)).toEqual([8, 10, 12, 16])
    expect(col[0].params.mandala.motifs).toHaveLength(5)
    expect(col[10].params.source).toBe('pattern')
    expect(col[10].params.pattern.tiling).toBe('hexagon')
    expect(book.format.design.templateId).toBe('tpl-mandala-zen')
    expect(book.cover.generator).toMatchObject({ layout: 'centered', background: 'dark' })
    expect(book.pages.filter((p) => p.kind === 'coloring_back')).toHaveLength(12)
  })

  it('reports clear errors', () => {
    const bad = (o: any) => parseFastBook(JSON.stringify(o), ctx)
    expect(parseFastBook('{ nope', ctx).errors[0]).toMatch(/JSON/)
    expect(bad({ type: 'novel' }).errors[0]).toMatch(/"type"/)
    const base = { nitebooks: 'fastbook/1', type: 'puzzles', book: { title: 'X' }, sections: [{ kind: 'sudoku', count: 30 }] }
    expect(bad(base).ok).toBe(true)
    expect(bad({ ...base, format: { template: 'no-existe' } }).errors.join()).toMatch(/plantilla/)
    expect(bad({ ...base, format: { trim: '9x12' } }).errors.join()).toMatch(/trim/)
    expect(bad({ ...base, sections: [{ kind: 'coloring', count: 3 }] }).errors.join()).toMatch(/no vale/)
    expect(bad({ ...base, sections: [{ kind: 'wordsearch', count: 3, params: { source: 'dinosaurios' } }] }).errors.join()).toMatch(/tema/)
    expect(bad({ ...base, sections: [{ kind: 'sudoku', count: 3, params: { difficulty: { progression: ['easy', 'imposible'] } } }] }).errors.join()).toMatch(/imposible/)
    expect(
      bad({
        ...base,
        sections: [
          { kind: 'sudoku', count: 4, perPage: 2 },
          { kind: 'sudoku', count: 4, perPage: 1 }
        ]
      }).errors.join()
    ).toMatch(/perPage/)
    expect(bad({ ...base, book: {} }).errors.join()).toMatch(/title/)
    expect(bad({ ...base, sections: [{ kind: 'sudoku', count: 5 }] }).warnings.join()).toMatch(/24/)
    // A small theme asked for too many words: warned (it would repeat).
    const many = bad({ ...base, sections: [{ kind: 'wordsearch', count: 6, params: { source: 'mar', wordCount: 15 } }] })
    expect(many.ok).toBe(true)
    expect(many.warnings.join()).toMatch(/«mar».*repetidas/)
    // A fenced block pasted from a chat is accepted.
    expect(parseFastBook('```json\n' + JSON.stringify(base) + '\n```', ctx).ok).toBe(true)
  })
})

describe('generated cover', () => {
  it('computes the wraparound and the automatic texts', () => {
    const { book } = build(example('pasatiempos-animales'))
    const g = coverGeometry(book, 120)
    expect(g.width).toBeCloseTo(inToPt(0.125 * 2 + 8.5 * 2 + 120 * 0.002252), 3)
    expect(g.height).toBeCloseTo(inToPt(11.25), 3)
    expect(g.front.x).toBeCloseTo(g.back.x + g.back.w + g.spine, 6)
    expect(g.spineText).toBe(true)
    expect(coverGeometry(book, 60).spineText).toBe(false)
    expect(g.barcode.x + g.barcode.w).toBeLessThanOrEqual(g.back.x + g.back.w)
    expect(autoTagline(book)).toBe('22 pasatiempos')
    // «Show the author on the cover» off: the cover texts carry no author.
    const named = { ...book, metadata: { ...book.metadata, kdp: { ...book.metadata.kdp, author: 'Nite Books' } } }
    expect(coverTexts(named).author).toBe('Nite Books')
    expect(coverTexts(named, { ...named.cover.generator!, showAuthor: false }).author).toBe('')
    expect(autoBackPoints(book)).toContain('Soluciones incluidas')
  })
})
