import { describe, expect, it } from 'vitest'
import { applyBookMarks, bookStoreLink, createBook } from './model'
import { parsePinPlan, type Pin, type PinBoard } from './publications'
import { boardPostText, boardPosts } from './boardPosts'
import { suggestPins, suggestionsToPlan, type SuggestBook } from './pinSuggestions'

const book = (over: Partial<SuggestBook>): SuggestBook => ({
  id: 'b1',
  title: 'Hora del Sudoku 1',
  subtitle: '160 sudokus de fácil a difícil',
  series: 'Hora del Sudoku',
  volume: '1',
  type: 'puzzles',
  ageRange: '',
  keywords: ['sudoku adultos', 'pasatiempos'],
  contents: [{ kind: 'sudoku', count: 160 }],
  coloring: null,
  trim: 'letter',
  link: 'https://www.etsy.com/listing/1',
  store: 'etsy',
  images: ['Pinterest 1 Portada.png', 'Pinterest 2 Interior.png', 'Pinterest 3 Qué incluye.png', 'Montaje del libro.png'],
  ...over
})

describe('store links of a book', () => {
  it('are saved with the mark and removed when emptied', () => {
    const b = applyBookMarks(createBook('puzzles', 'X'), { etsy: true, links: { etsy: ' https://etsy.com/listing/9 ' } })
    expect(b.publishing!.links).toEqual({ etsy: 'https://etsy.com/listing/9' })
    expect(bookStoreLink(b)).toBe('https://etsy.com/listing/9')
    const k = applyBookMarks(b, { kdp: true, links: { kdp: 'https://amazon.es/dp/1' } })
    expect(bookStoreLink(k)).toBe('https://etsy.com/listing/9')
    const noEtsy = applyBookMarks(k, { etsy: false })
    expect(bookStoreLink(noEtsy)).toBe('https://amazon.es/dp/1')
    expect(applyBookMarks(k, { links: { etsy: '' } }).publishing!.links).toEqual({ kdp: 'https://amazon.es/dp/1' })
  })

  it('fill the link of a pin export when the pin has none', () => {
    const pin = { id: 'p', boardId: 'b', title: 'T', description: 'D', hashtags: [], link: '', altText: '', date: null, time: null, status: 'ready', bookId: 'x', image: null } as unknown as Pin
    const text = (p: Pin) => boardPostText(boardPosts([p])[0], undefined, () => ({ title: 'X', link: 'https://etsy.com/l/2' }), [null])
    expect(text(pin)).toContain('https://etsy.com/l/2')
    expect(text({ ...pin, link: 'https://otra.com' })).not.toContain('etsy.com/l/2')
  })
})

describe('pin suggestions', () => {
  it('suggest boards and pins with their images, links and short hashtags', () => {
    const s = suggestPins([book({})], { boards: [], pins: [] })
    expect(s.boards.length).toBeGreaterThan(0)
    expect(s.pins.map((p) => p.angle)).toEqual(expect.arrayContaining(['cover', 'inside', 'includes', 'mockup']))
    for (const p of s.pins) {
      expect(p.title.length).toBeLessThanOrEqual(100)
      expect(p.description.length).toBeLessThanOrEqual(500)
      expect(p.hashtags.length).toBeLessThanOrEqual(6)
      expect(p.hashtags.every((h) => h.length <= 24)).toBe(true)
      expect(p.link).toBe('https://www.etsy.com/listing/1')
      expect(s.boards.some((b) => b.key === p.boardKey)).toBe(true)
    }
    expect(s.pins.find((p) => p.angle === 'cover')!.image).toBe('Pinterest 1 Portada.png')
  })

  it('add a series pin for several volumes and mark duplicates of existing pins', () => {
    const existingBoard = { id: 'eb', name: 'Hora del Sudoku · Libros de sudokus' } as unknown as PinBoard
    const existingPin = { id: 'ep', bookId: 'b1', image: 'Pinterest 1 Portada.png', boardId: 'eb' } as unknown as Pin
    const s = suggestPins([book({}), book({ id: 'b2', title: 'Hora del Sudoku 2', volume: '2' })], { boards: [existingBoard], pins: [existingPin] })
    expect(s.pins.filter((p) => p.angle === 'series')).toHaveLength(1)
    expect(s.pins.find((p) => p.bookId === 'b1' && p.angle === 'cover')!.duplicate).toBe(true)
    expect(s.pins.find((p) => p.bookId === 'b2' && p.angle === 'cover')!.duplicate).toBe(false)
  })

  it('turn the chosen ones into a plan the importer schedules', () => {
    const s = suggestPins([book({}), book({ id: 'b2', title: 'Hora del Sudoku 2', volume: '2' })], { boards: [], pins: [] })
    const chosen = new Set(s.pins.filter((p) => p.angle !== 'mockup').map((p) => p.key))
    const plan = suggestionsToPlan(s, chosen, { start: '2027-01-03', everyDays: 1, time: '10:00', busy: new Set(['2027-01-04']) })
    const r = parsePinPlan(plan, { version: 1, boards: [], pins: [] }, [
      { id: 'b1', title: 'Hora del Sudoku 1' },
      { id: 'b2', title: 'Hora del Sudoku 2' }
    ])
    expect(r.ok).toBe(true)
    expect(r.pins).toHaveLength(chosen.size)
    // one day per board, skipping the busy day
    const days = new Map<string, Set<string>>()
    for (const p of r.pins) days.set(p.boardId, (days.get(p.boardId) ?? new Set()).add(p.date!))
    expect([...days.values()].every((d) => d.size === 1)).toBe(true)
    const all = [...new Set(r.pins.map((p) => p.date))].sort()
    expect(all.length).toBe(days.size)
    expect(all[0]).toBe('2027-01-03')
    expect(all).not.toContain('2027-01-04')
    const ideas = parsePinPlan(suggestionsToPlan(s, chosen, { start: null, everyDays: 1, time: '10:00' }), { version: 1, boards: [], pins: [] }, [{ id: 'b1', title: 'Hora del Sudoku 1' }, { id: 'b2', title: 'Hora del Sudoku 2' }])
    expect(ideas.pins.every((p) => !p.date && p.status === 'idea')).toBe(true)
  })
})
