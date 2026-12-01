import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { normalizeCatalogState, parseCatalogUpload } from './fastbookCatalog'
import type { FastBookContext } from './fastbook'

const RES = join(__dirname, '..', '..', '..', 'resources')
const read = (p: string) => readFileSync(join(RES, p), 'utf-8')
const ctx: FastBookContext = {
  templates: JSON.parse(read('templates.json')),
  themes: JSON.parse(read('lexicon/index.json')).themes.map((t: any) => t.id),
  fonts: JSON.parse(read('fonts/fonts.json')).filter((f: any) => f.commercialUse).map((f: any) => f.id)
}
const book = (title: string, extra: any = {}) => ({ nitebooks: 'fastbook/1', type: 'puzzles', book: { title, ageRange: 'Adultos' }, format: { template: 'detective' }, sections: [{ kind: 'sudoku', count: 30 }], ...extra })

describe('catalogue upload', () => {
  it('accepts one book, a list or { books: [...] }', () => {
    expect(parseCatalogUpload(JSON.stringify(book('Uno')), ctx).added).toHaveLength(1)
    expect(parseCatalogUpload(JSON.stringify([book('Uno'), book('Dos')]), ctx).added).toHaveLength(2)
    const r = parseCatalogUpload(JSON.stringify({ books: [book('Tres', { nota: 'Para probar' })] }), ctx)
    expect(r.added[0]).toMatchObject({ id: 'mi-tres', type: 'puzzles', title: 'Tres', age: 'Adultos', template: 'detective', nota: 'Para probar', own: true })
    expect(JSON.parse(r.added[0].text).book.title).toBe('Tres')
  })

  it('skips invalid books with a clear message and keeps the valid ones', () => {
    const r = parseCatalogUpload(JSON.stringify([book('Bueno'), { ...book('Malo'), format: { template: 'no-existe' } }, { hola: 1 }]), ctx)
    expect(r.added.map((x) => x.title)).toEqual(['Bueno'])
    expect(r.errors).toHaveLength(2)
    expect(r.errors[0]).toMatch(/«Malo».*plantilla/)
    expect(parseCatalogUpload('{ roto', ctx).errors[0]).toMatch(/JSON/)
  })

  it('gives unique ids', () => {
    const r = parseCatalogUpload(JSON.stringify([book('Igual'), book('Igual')]), ctx, ['mi-igual'])
    expect(r.added.map((x) => x.id)).toEqual(['mi-igual-2', 'mi-igual-3'])
  })

  it('normalizes the stored state', () => {
    expect(normalizeCatalogState([])).toEqual({ archived: [], books: [] })
    expect(normalizeCatalogState({ archived: ['a', 3], books: [{ id: 'x', text: '{}' }, { id: 1 }] })).toEqual({ archived: ['a'], books: [{ id: 'x', text: '{}' }] })
  })
})
