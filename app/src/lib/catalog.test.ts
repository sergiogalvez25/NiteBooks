import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildFastBook, parseFastBook, type FastBookContext } from './fastbook'
import { createBook } from './model'

const RES = join(__dirname, '..', '..', '..', 'resources')
const read = (p: string) => readFileSync(join(RES, p), 'utf-8')
const lex = JSON.parse(read('lexicon/index.json'))
const ctx: FastBookContext = {
  templates: JSON.parse(read('templates.json')),
  themes: lex.themes.map((t: any) => t.id),
  themeWords: Object.fromEntries(lex.themes.map((t: any) => [t.id, t.words])),
  fonts: JSON.parse(read('fonts/fonts.json')).filter((f: any) => f.commercialUse).map((f: any) => f.id)
}
const index: { id: string; type: string; file: string; title: string }[] = JSON.parse(read('fastbooks/catalogo/index.json'))

describe('Fast Books sales catalogue', () => {
  it('has 10 books of each type with unique titles', () => {
    for (const t of ['puzzles', 'handwriting', 'coloring']) expect(index.filter((x) => x.type === t)).toHaveLength(10)
    expect(new Set(index.map((x) => x.title)).size).toBe(30)
  })

  for (const entry of index) {
    it(`${entry.id} is valid and ready to sell`, () => {
      const r = parseFastBook(read(`fastbooks/catalogo/${entry.file}`), ctx)
      expect(r.errors).toEqual([])
      // Only informative warnings (differences need SVG assets); never themes running out or < 24 pages.
      expect(r.warnings.filter((w) => /repetidas|24|no se reconoce|otro tipo/.test(w))).toEqual([])
      expect(r.summary!.totalPages).toBeGreaterThanOrEqual(24)
      expect(r.summary!.totalPages).toBeLessThanOrEqual(260)
      const b = buildFastBook(createBook(r.spec!.type, r.spec!.meta.title), r.spec!)
      expect(b.metadata.kdp.description.length).toBeGreaterThan(300)
      expect(b.metadata.kdp.keywords.filter(Boolean)).toHaveLength(7)
      expect(b.metadata.etsy.tags.filter(Boolean)).toHaveLength(13)
      expect(b.cover.generator?.enabled).toBe(true)
      expect(b.format.colorMode).toBe('bw')
      expect(b.pages.filter((p) => p.role === 'content').every((p) => p.params)).toBe(true)
    })
  }

  it('restarts the automatic alphabet in each handwriting section', () => {
    const r = parseFastBook(read('fastbooks/catalogo/caligrafia/h02-abecedario-montessori-4-5.json'), ctx)
    const b = buildFastBook(createBook('handwriting', 'x'), r.spec!)
    const letters = b.pages.filter((p) => p.kind === 'handwriting' && p.params.exercise === 'letters')
    expect(letters[0].params.autoIndex).toBe(1)
    expect(letters[26].params.autoIndex).toBe(27)
  })
})
