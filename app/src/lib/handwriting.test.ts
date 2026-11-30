import { describe, it, expect } from 'vitest'
import { guideGeometry, layoutWorksheet, fadeOpacity, distribute, FREE_FRACTION, type LayoutInput } from './handwriting'
import { strokePath, type StrokePattern } from './strokes'

// Fake measure: every character is 0.5 em wide.
const measure = (t: string, size: number) => t.length * size * 0.5

const base: LayoutInput = {
  exercise: 'letters',
  entries: ['a', 'b', 'c'],
  strokes: [],
  width: 500,
  height: 640,
  rowH: 54,
  rowGap: 14,
  copies: 4,
  fade: true,
  freeSpace: true,
  guide: 'montessori',
  measure
}

describe('guides', () => {
  it('montessori splits the row in three equal bands and sizes the font to the x-height', () => {
    const g = guideGeometry('montessori', 60, { unitsPerEm: 1000, xHeight: 500, capHeight: 700, ascender: 900, descender: -200 })
    expect(g.lines.map((l) => l.y)).toEqual([0, 20, 40, 60])
    expect(g.baseline).toBe(40)
    expect(g.fontSize).toBe(40)
  })
  it('double, grid and single guides', () => {
    expect(guideGeometry('double', 50).lines).toHaveLength(2)
    const grid = guideGeometry('grid', 48)
    expect(grid.gridStep).toBe(12)
    expect(grid.baseline).toBe(36)
    expect(guideGeometry('single', 50).lines).toHaveLength(1)
  })
})

describe('layoutWorksheet', () => {
  it('fills the page with rows that fit', () => {
    const l = layoutWorksheet(base)
    const fitRows = Math.floor((640 + 14) / (54 + 14))
    expect(l.rows).toHaveLength(fitRows)
    for (const r of l.rows) {
      expect(r.y + r.height).toBeLessThanOrEqual(640 + 0.01)
      for (const it of r.items) expect(it.x + it.width).toBeLessThanOrEqual(500 * (1 - FREE_FRACTION) + 0.01)
    }
  })

  it('first row of each item: solid model, then copies that fade, then free space', () => {
    const l = layoutWorksheet(base)
    const first = l.rows[0]
    expect(first.items[0].role).toBe('model')
    expect(first.items[0].opacity).toBe(1)
    const traces = first.items.filter((i) => i.role === 'trace')
    expect(traces).toHaveLength(4)
    for (let i = 1; i < traces.length; i++) expect(traces[i].opacity).toBeLessThan(traces[i - 1].opacity)
    expect(first.free).not.toBeNull()
    expect(first.free!.x).toBeGreaterThan(traces[traces.length - 1].x)
  })

  it('without fade all copies keep the same tone; without free space rows use the full width', () => {
    const l = layoutWorksheet({ ...base, fade: false, freeSpace: false, copies: 50 })
    const ops = new Set(l.rows[0].items.filter((i) => i.role === 'trace').map((i) => i.opacity))
    expect(ops.size).toBe(1)
    expect(l.rows[0].free).toBeNull()
    const last = l.rows[0].items[l.rows[0].items.length - 1]
    expect(last.x + last.width).toBeLessThanOrEqual(500)
    expect(500 - (last.x + last.width)).toBeLessThan(measure('a', l.fontSize) + 40)
  })

  it('leaves an empty row to write alone when an item has 3+ rows', () => {
    const l = layoutWorksheet({ ...base, entries: ['m'] })
    expect(l.rows[l.rows.length - 1].items).toHaveLength(0)
    expect(l.rows[l.rows.length - 1].free).toEqual({ x: 0, width: 500 })
  })

  it('phrases: model row, copy rows and a free row', () => {
    const l = layoutWorksheet({ ...base, exercise: 'phrases', entries: ['Mi mamá me mima.'], copies: 2 })
    expect(l.rows.slice(0, 4).map((r) => (r.items[0]?.role ?? 'free'))).toEqual(['model', 'trace', 'trace', 'free'])
  })

  it('shrinks long phrases and warns', () => {
    const l = layoutWorksheet({ ...base, exercise: 'phrases', entries: ['Esta es una frase muy muy larga que no cabe en una sola fila de la ficha'], copies: 1 })
    expect(l.rows[0].items[0].scale).toBeLessThan(1)
    expect(l.rows[0].items[0].width).toBeLessThanOrEqual(500)
    expect(l.warnings.length).toBeGreaterThan(0)
  })

  it('reports overflow when there are more items than rows', () => {
    const l = layoutWorksheet({ ...base, entries: Array.from({ length: 30 }, (_, i) => String(i)) })
    expect(l.warnings.some((w) => w.includes('Solo caben'))).toBe(true)
  })

  it('pre-writing rows: model stroke then traced stroke', () => {
    const l = layoutWorksheet({ ...base, exercise: 'prewriting', strokes: ['waves', 'zigzag'] })
    expect(l.rows[0].strokes[0].role).toBe('model')
    expect(l.rows[0].strokes[1].role).toBe('trace')
    expect(l.rows.some((r) => r.strokes[0]?.pattern === 'zigzag')).toBe(true)
  })

  it('uses every row of the page', () => {
    const l = layoutWorksheet({ ...base, exercise: 'prewriting', strokes: ['waves', 'zigzag', 'loops', 'lines', 'arcs'] })
    expect(l.rows).toHaveLength(Math.floor((640 + 14) / (54 + 14)))
    expect(distribute(9, 5)).toEqual([2, 2, 2, 2, 1])
  })

  it('fade opacity goes from strong to faint', () => {
    expect(fadeOpacity(0, 5, true)).toBeGreaterThan(fadeOpacity(4, 5, true))
    expect(fadeOpacity(3, 5, false)).toBe(fadeOpacity(0, 5, false))
  })
})

describe('stroke patterns', () => {
  for (const p of ['lines', 'waves', 'loops', 'zigzag', 'spirals', 'arcs'] as StrokePattern[]) {
    it(`${p} stays inside its box`, () => {
      const d = strokePath(p, 10, 300, 20, 70)
      expect(d.length).toBeGreaterThan(10)
      const nums = [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])])
      for (const [x, y] of nums) {
        expect(x).toBeGreaterThanOrEqual(10 - 0.01)
        expect(x).toBeLessThanOrEqual(310 + 0.01)
        expect(y).toBeGreaterThanOrEqual(20 - 0.01)
        expect(y).toBeLessThanOrEqual(70 + 0.01)
      }
    })
  }
})
