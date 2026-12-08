import { describe, it, expect } from 'vitest'
import { createBook } from './model'
import { buildPages } from './plan'
import { preflight } from './preflight'
import { crosswordRepeats, repeatsSummary } from './repeats'

const cw = (...words: string[]) => ({ across: words.map((w, i) => ({ num: i + 1, word: w, clue: 'x' })), down: [] })

function book(items: any[][]) {
  const b = createBook('puzzles', 'T')
  b.plan.items = [{ kind: 'crossword', count: items.length, perPage: 1 }]
  b.pages = buildPages(b)
  const content = b.pages.filter((p) => p.role === 'content' && p.kind === 'crossword')
  content.forEach((p, i) => (p.generated = { items: items[i] }))
  return { b, content }
}

describe('crossword repeats', () => {
  it('counts puzzles and pages per repeated word', () => {
    const { b, content } = book([[cw('CASA', 'SOL')], [cw('casa', 'MAR')], [cw('CASA'), cw('MAR', 'LUNA')]])
    const r = crosswordRepeats(b)
    expect(r.map((x) => [x.word, x.puzzles])).toEqual([
      ['CASA', 3],
      ['MAR', 2]
    ])
    expect(r[0].pages).toEqual(content.map((p) => p.index))
    expect(repeatsSummary(r, 1)).toBe('CASA ×3 y 1 más')
  })

  it('appears in the preflight only for books with crosswords', () => {
    const { b } = book([[cw('CASA')], [cw('CASA')]])
    const c = preflight(b, [])
    expect(c.find((x) => x.id === 'repeats')!.level).toBe('warning')
    const { b: ok } = book([[cw('CASA')], [cw('SOL')]])
    expect(preflight(ok, []).find((x) => x.id === 'repeats')!.level).toBe('ok')
    const s = createBook('puzzles', 'T')
    s.pages = buildPages(s)
    expect(preflight(s, []).find((x) => x.id === 'repeats')).toBeUndefined()
  })
})
