import { describe, expect, it } from 'vitest'
import { applyBookMarks, createBook, duplicateBook, groupBySeries, matchesPublishing, toLibraryEntry } from './model'

describe('book marks (KDP / Etsy / archived)', () => {
  it('sets and clears each mark, keeping the first date', () => {
    const b = createBook('puzzles', 'Prueba')
    const m1 = applyBookMarks(b, { kdp: true }, '2026-01-01T00:00:00.000Z')
    expect(m1.publishing).toEqual({ kdp: '2026-01-01T00:00:00.000Z', etsy: null })
    const m2 = applyBookMarks(m1, { kdp: true, etsy: true, archived: true }, '2026-02-01T00:00:00.000Z')
    expect(m2.publishing).toEqual({ kdp: '2026-01-01T00:00:00.000Z', etsy: '2026-02-01T00:00:00.000Z' })
    expect(m2.archivedAt).toBe('2026-02-01T00:00:00.000Z')
    const m3 = applyBookMarks(m2, { kdp: false, archived: false })
    expect(m3.publishing!.kdp).toBeNull()
    expect(m3.publishing!.etsy).toBe('2026-02-01T00:00:00.000Z')
    expect(m3.archivedAt).toBeNull()
    expect(m3.updatedAt).toBe(b.updatedAt)
  })

  it('goes to the library entry and is not copied by duplicate', () => {
    const b = applyBookMarks(createBook('coloring', 'Mandalas'), { etsy: true, archived: true })
    const e = toLibraryEntry(b, { hasThumb: false })
    expect(e.publishing?.etsy).toBeTruthy()
    expect(e.archivedAt).toBeTruthy()
    const copy = duplicateBook(b)
    expect(copy.publishing).toEqual({ kdp: null, etsy: null })
    expect(copy.archivedAt).toBeNull()
  })

  it('filters by store', () => {
    const none = { publishing: { kdp: null, etsy: null } }
    const kdp = { publishing: { kdp: 'x', etsy: null } }
    const old = {}
    expect(matchesPublishing(kdp, 'kdp')).toBe(true)
    expect(matchesPublishing(kdp, 'etsy')).toBe(false)
    expect(matchesPublishing(kdp, 'any')).toBe(true)
    expect(matchesPublishing(none, 'none')).toBe(true)
    expect(matchesPublishing(old, 'none')).toBe(true)
    expect(matchesPublishing(old, 'all')).toBe(true)
  })

  it('groups archived books by series, in volume order', () => {
    const e = (title: string, series = '', volume = '') => ({ title, series, volume })
    const g = groupBySeries([e('Suelto'), e('Mente Activa 2', 'Mente Activa', '2'), e('Hora 1', 'Hora del Sudoku', '1'), e('Mente Activa 10', 'Mente Activa', '10'), e('Mente Activa 1', 'Mente Activa', '1')])
    expect(g.map((x) => x.series)).toEqual(['Hora del Sudoku', 'Mente Activa', ''])
    expect(g[1].books.map((b) => b.title)).toEqual(['Mente Activa 1', 'Mente Activa 2', 'Mente Activa 10'])
    const entry = toLibraryEntry({ ...createBook('puzzles', 'X'), metadata: { ...createBook('puzzles', 'X').metadata, kdp: { ...createBook('puzzles', 'X').metadata.kdp, series: ' Serie ', volume: '3' } } }, { hasThumb: false })
    expect([entry.series, entry.volume]).toEqual(['Serie', '3'])
  })
})
