import { describe, it, expect } from 'vitest'
import { createBook, duplicateBook, toLibraryEntry, deriveStatus, SCHEMA_VERSION } from './model'
import { migrateBook, SchemaTooNewError, deepMerge } from './migrations'
import { buildPages } from './plan'

describe('model', () => {
  it('creates a book with defaults', () => {
    const b = createBook('puzzles', 'Mi libro')
    expect(b.schemaVersion).toBe(SCHEMA_VERSION)
    expect(b.metadata.kdp.title).toBe('Mi libro')
    expect(b.metadata.kdp.keywords).toHaveLength(7)
    expect(b.metadata.etsy.tags).toHaveLength(13)
    expect(b.status).toBe('draft')
    expect(b.containsAI).toBe(false)
    expect(b.format.colorMode).toBe('bw')
  })

  it('library entry reflects progress', () => {
    const b = createBook('handwriting', 'Caligrafía 1')
    b.pages = buildPages(b)
    b.pages[0].status = 'confirmed'
    const e = toLibraryEntry(b, { hasThumb: false })
    expect(e.total).toBe(b.pages.length)
    expect(e.confirmed).toBe(1)
    expect(e.title).toBe('Caligrafía 1')
  })

  it('derives status from pages', () => {
    const b = createBook('puzzles', 'x')
    expect(deriveStatus(b)).toBe('draft')
    b.pages = buildPages(b)
    expect(deriveStatus(b)).toBe('draft')
    b.pages.find((p) => p.role === 'content')!.status = 'generated'
    expect(deriveStatus(b)).toBe('in_progress')
    b.status = 'exported'
    expect(deriveStatus(b)).toBe('exported')
  })

  it('duplicates with fresh ids and remapped solution refs', () => {
    const b = createBook('puzzles', 'Original')
    b.pages = buildPages(b)
    const d = duplicateBook(b)
    expect(d.id).not.toBe(b.id)
    expect(d.metadata.kdp.title).toBe('Original (copia)')
    const ids = new Set(d.pages.map((p) => p.id))
    for (const p of b.pages) expect(ids.has(p.id)).toBe(false)
    for (const p of d.pages) for (const r of p.solutionRefs ?? []) expect(ids.has(r.pageId)).toBe(true)
    expect(d.exports).toEqual([])
  })
})

describe('migrations', () => {
  it('migrates a v0 document (no schemaVersion, top-level title)', () => {
    const v0 = { id: 'abc', type: 'coloring', title: 'Mandalas antiguos', pages: [{ id: 'p1', kind: 'coloring' }] }
    const b = migrateBook(v0)
    expect(b.schemaVersion).toBe(1)
    expect(b.metadata.kdp.title).toBe('Mandalas antiguos')
    expect((b as any).title).toBeUndefined()
    expect(b.plan.items[0].kind).toBe('coloring')
    expect(b.pages[0].index).toBe(1)
    expect(b.pages[0].status).toBe('pending')
    expect(b.pages[0].elements).toEqual([])
    expect(b.exports).toEqual([])
  })

  it('keeps v1 documents and fills new optional fields', () => {
    const b = createBook('puzzles', 'Libro')
    const raw: any = JSON.parse(JSON.stringify(b))
    delete raw.format.footer
    delete raw.wizardStep
    const m = migrateBook(raw)
    expect(m.format.footer).toBeDefined()
    expect(m.wizardStep).toBe(1)
    expect(m.metadata.kdp.title).toBe('Libro')
  })

  it('rejects newer schema versions', () => {
    expect(() => migrateBook({ schemaVersion: 99 })).toThrow(SchemaTooNewError)
  })

  it('deepMerge merges nested objects and replaces arrays', () => {
    expect(deepMerge({ a: { b: 1, c: 2 }, l: [1, 2] }, { a: { c: 3 }, l: [9] })).toEqual({ a: { b: 1, c: 3 }, l: [9] })
  })
})
