import { describe, expect, it } from 'vitest'
import {
  EMPTY_PUBLICATIONS,
  addDays,
  applyImport,
  monthGrid,
  normalizeHashtags,
  normalizePublications,
  parsePinPlan,
  pinProblems,
  pinsByDate,
  scheduleSlots,
  toPinterestCsv,
  toPlanJson,
  weekday,
  type PublicationsState
} from './publications'

const books = [
  { id: 'b1', title: 'Mente Activa 1' },
  { id: 'b2', title: 'Mente Activa 2' }
]
const NOW = '2026-12-08T10:00:00.000Z'

function plan(extra: Record<string, unknown> = {}) {
  return {
    nitebooks: 'pinterest/1',
    boards: [{ id: 'ma', name: 'Mente Activa', description: 'Pasatiempos variados', color: '#52796f' }],
    pins: [
      { board: 'ma', title: 'Pin uno', book: 'Mente Activa 1', date: '2026-12-10', time: '9:30', hashtags: '#sudoku, crucigramas' },
      { board: 'Mente Activa', title: 'Pin dos', book: 'b2' }
    ],
    ...extra
  }
}

describe('dates and calendar', () => {
  it('adds days across months and years and knows the weekday', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02')
    expect(weekday('2026-12-07')).toBe(1) // Monday
    expect(weekday('2026-12-13')).toBe(7) // Sunday
  })

  it('builds a Monday-first six-week month grid', () => {
    const g = monthGrid(2026, 12)
    expect(g).toHaveLength(6)
    expect(g[0][0]).toBe('2026-11-30')
    expect(g.flat()).toContain('2026-12-31')
    expect(g.every((w) => weekday(w[0]) === 1)).toBe(true)
  })

  it('schedules free slots by rule, skipping taken slots and other weekdays', () => {
    const slots = scheduleSlots({ start: '2026-12-07', everyDays: 1, times: ['10:00', '19:00'], weekdays: [1, 3, 5] }, 4, new Set(['2026-12-07 10:00']))
    expect(slots).toEqual([
      { date: '2026-12-07', time: '19:00' },
      { date: '2026-12-09', time: '10:00' },
      { date: '2026-12-09', time: '19:00' },
      { date: '2026-12-11', time: '10:00' }
    ])
  })
})

describe('normalize', () => {
  it('cleans hashtags', () => {
    expect(normalizeHashtags('#Sudoku, sudoku crucigramas ##pasatiempos')).toEqual(['Sudoku', 'crucigramas', 'pasatiempos'])
  })

  it('keeps only valid boards and pins of existing boards', () => {
    const s = normalizePublications({
      boards: [{ id: 'x', name: 'Tablero' }, { name: 'sin id' }],
      pins: [
        { id: 'p1', boardId: 'x', title: 'Hola', date: '2026-02-30', time: '25:00', status: 'raro' },
        { id: 'p2', boardId: 'nope', title: 'Huérfano' }
      ]
    })
    expect(s.boards).toHaveLength(1)
    expect(s.pins).toHaveLength(1)
    expect(s.pins[0]).toMatchObject({ date: null, time: '10:00', status: 'idea', image: null, bookId: null })
    expect(normalizePublications(null)).toEqual(EMPTY_PUBLICATIONS)
    expect(normalizePublications([])).toEqual(EMPTY_PUBLICATIONS)
  })

  it('reports Pinterest limits', () => {
    expect(pinProblems({ title: 'x'.repeat(101), description: '', altText: '', link: 'amazon.es' })).toHaveLength(2)
    expect(pinProblems({ title: 'Bien', description: '', altText: '', link: 'https://amazon.es/dp/1' })).toEqual([])
  })
})

describe('pinterest/1 import', () => {
  it('rejects invalid documents with Spanish errors', () => {
    expect(parsePinPlan('{nope', EMPTY_PUBLICATIONS, books).errors[0]).toMatch(/JSON válido/)
    expect(parsePinPlan({ boards: [] }, EMPTY_PUBLICATIONS, books).errors[0]).toMatch(/pinterest\/1/)
    const r = parsePinPlan({ nitebooks: 'pinterest/1', pins: [{ title: 'Sin tablero' }, { board: 'x' }] }, EMPTY_PUBLICATIONS, books)
    expect(r.ok).toBe(false)
    expect(r.errors.join(' ')).toMatch(/"board"/)
    expect(r.errors.join(' ')).toMatch(/"title"/)
    expect(r.pins).toEqual([])
  })

  it('creates boards, links books by title or id and normalizes fields', () => {
    const r = parsePinPlan(plan(), EMPTY_PUBLICATIONS, books, NOW)
    expect(r.ok).toBe(true)
    expect(r.boards).toHaveLength(1)
    expect(r.pins).toHaveLength(2)
    const [a, b] = r.pins
    expect(a).toMatchObject({ boardId: r.boards[0].id, bookId: 'b1', date: '2026-12-10', time: '09:30', status: 'scheduled', hashtags: ['sudoku', 'crucigramas'] })
    expect(b).toMatchObject({ boardId: r.boards[0].id, bookId: 'b2', date: null, status: 'idea' })
  })

  it('dates undated pins with the schedule rule and keeps explicit ideas', () => {
    const doc = plan({
      schedule: { start: '2026-12-10', everyDays: 2, times: ['10:00'] },
      pins: [
        { board: 'ma', title: 'Fijo', date: '2026-12-10', time: '10:00' },
        { board: 'ma', title: 'Auto 1' },
        { board: 'ma', title: 'Auto 2' },
        { board: 'ma', title: 'Solo idea', status: 'idea' }
      ]
    })
    const r = parsePinPlan(doc, EMPTY_PUBLICATIONS, books, NOW)
    const by = Object.fromEntries(r.pins.map((p) => [p.title, p]))
    expect(by['Auto 1']).toMatchObject({ date: '2026-12-12', time: '10:00', status: 'scheduled' })
    expect(by['Auto 2']).toMatchObject({ date: '2026-12-14', status: 'scheduled' })
    expect(by['Solo idea']).toMatchObject({ date: null, status: 'idea' })
  })

  it('warns about unknown books and boards, and does not repeat pins on a second upload', () => {
    const doc = plan({ pins: [{ board: 'Nuevo tablero', title: 'X', book: 'No existe', date: '2026-12-11' }] })
    const r = parsePinPlan(doc, EMPTY_PUBLICATIONS, books, NOW)
    expect(r.ok).toBe(true)
    expect(r.warnings.join(' ')).toMatch(/No existe/)
    expect(r.warnings.join(' ')).toMatch(/se crea/)
    expect(r.boards.map((b) => b.name).sort()).toEqual(['Mente Activa', 'Nuevo tablero'])
    const state = applyImport(EMPTY_PUBLICATIONS, r)
    const again = parsePinPlan(doc, state, books, NOW)
    expect(again.pins).toHaveLength(0)
    expect(again.boards).toHaveLength(0)
    expect(again.skipped).toBe(1)
  })
})

describe('export', () => {
  const state: PublicationsState = applyImport(EMPTY_PUBLICATIONS, parsePinPlan(plan(), EMPTY_PUBLICATIONS, books, NOW))

  it('round-trips through pinterest/1', () => {
    const doc = toPlanJson(state, books)
    const back = parsePinPlan(doc, EMPTY_PUBLICATIONS, books, NOW)
    expect(back.ok).toBe(true)
    expect(back.pins.map((p) => [p.title, p.bookId, p.date, p.time])).toEqual(state.pins.map((p) => [p.title, p.bookId, p.date, p.time]))
  })

  it('writes the Pinterest bulk CSV with quoted cells and ISO dates', () => {
    const csv = toPinterestCsv(state)
    const lines = csv.trim().split('\r\n')
    expect(lines[0]).toBe('Title,Media URL,Pinterest board,Thumbnail,Description,Link,Publish date,Keywords')
    expect(lines[1]).toContain('2026-12-10T09:30:00')
    expect(lines[1]).toContain('"sudoku, crucigramas"')
  })

  it('groups pins by day in time order', () => {
    const m = pinsByDate(state.pins)
    expect([...m.keys()]).toEqual(['2026-12-10'])
  })
})
