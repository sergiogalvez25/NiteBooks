import { describe, expect, it } from 'vitest'
import { safeName, type Pin } from './publications'
import { boardPosts, boardPostText, freeDays, postFolderName, postImageName, regroupByBoard } from './boardPosts'

const base: Pin = {
  id: 'pin-1',
  boardId: 'b1',
  title: 'Hora del Sudoku 1: 160 sudokus de fácil a medio, 2 por página',
  description: '160 sudokus clásicos 9 × 9 con soluciones.',
  link: '',
  altText: 'Portada del libro',
  hashtags: ['sudoku', 'pasatiempos'],
  bookId: 'book-1',
  image: 'Pinterest 1 Portada.png',
  date: '2026-12-11',
  time: '10:00',
  status: 'scheduled',
  notes: 'Revisar el precio.',
  createdAt: '',
  updatedAt: ''
}
const pin = (id: string, over: Partial<Pin>): Pin => ({ ...base, id, ...over })

describe('board publications', () => {
  it('group the pins of a board by day, in time and plan order', () => {
    const pins = [
      pin('a', { boardId: 'b1', time: '20:00' }),
      pin('b', { boardId: 'b2' }),
      pin('c', { boardId: 'b1', time: '10:00' }),
      pin('d', { boardId: 'b1', time: '10:00', status: 'published' }),
      pin('e', { boardId: 'b1', date: null, status: 'idea' })
    ]
    const posts = boardPosts(pins)
    expect(posts.map((p) => [p.boardId, p.date, p.pins.map((x) => x.id).join('')])).toEqual([
      ['b1', '2026-12-11', 'cda'],
      ['b2', '2026-12-11', 'b'],
      ['b1', null, 'e']
    ])
    expect(posts[0]).toMatchObject({ time: '10:00', published: false, partial: true })
  })

  it('build Windows-safe folder and image names', () => {
    expect(postFolderName({ date: '2026-12-11' }, 'Hora del Sudoku · Libros: <sudokus>')).toBe('2026-12-11 - Hora del Sudoku · Libros sudokus')
    expect(postFolderName({ date: null }, 'Mandalas')).toBe('Sin fecha - Mandalas')
    expect(postImageName(0, base)).toBe('01 - Hora del Sudoku 1 160 sudokus de fácil a medio, 2 por página.png')
    expect(safeName('a/b\\c:d*e?f"g<h>i|j. ')).toBe('a b c d e f g h i j')
    expect(safeName('   ')).toBe('Sin título')
  })

  it('write one text with every pin in order, using the book link when the pin has none', () => {
    const post = boardPosts([pin('a', {}), pin('b', { title: 'Segundo pin', link: 'https://otra.com', description: 'x'.repeat(490) })])[0]
    const t = boardPostText(post, { name: 'Hora del Sudoku', description: 'Libros de sudokus' }, () => ({ title: 'Hora del Sudoku 1', link: 'https://etsy.com/l/1' }), ['01 - a.png', null])
    expect(t).toContain('PUBLICACIÓN DE PINTEREST: Hora del Sudoku')
    expect(t).toContain('Fecha: 2026-12-11 a las 10:00')
    expect(t).toContain('Pines: 2')
    expect(t.indexOf('PIN 1 DE 2')).toBeLessThan(t.indexOf('PIN 2 DE 2'))
    expect(t).toContain('Imagen: 01 - a.png')
    expect(t).toContain('160 sudokus clásicos 9 × 9 con soluciones.\r\n\r\n#sudoku #pasatiempos')
    expect(t).toContain('https://etsy.com/l/1')
    expect(t).toContain('https://otra.com')
    expect(t).toContain('NOTAS INTERNAS')
    expect(t).toContain('AVISOS')
    expect(t).toContain('(ninguna: elige una imagen en el pin)')
  })

  it('re-plan pending pins as one board per day, keeping published ones', () => {
    const pins = [
      pin('p', { boardId: 'b1', date: '2026-12-12', status: 'published' }),
      pin('a', { boardId: 'b1', date: '2026-12-14' }),
      pin('b', { boardId: 'b2', date: '2026-12-12' }),
      pin('c', { boardId: 'b1', date: '2026-12-20', time: '20:00' }),
      pin('d', { boardId: 'b2', date: '2026-12-25' }),
      pin('i', { boardId: 'b2', date: null, status: 'idea' })
    ]
    const out = regroupByBoard(pins, { start: '2026-12-11', everyDays: 1, time: '10:00' })
    const by = (id: string) => out.find((p) => p.id === id)!
    expect(by('p').date).toBe('2026-12-12')
    // b2 first (its first pending pin is earlier); 12-12 holds a published post
    expect([by('b').date, by('d').date]).toEqual(['2026-12-11', '2026-12-11'])
    expect([by('a').date, by('c').date]).toEqual(['2026-12-13', '2026-12-13'])
    expect(by('c').time).toBe('10:00')
    expect(by('i').date).toBeNull()
    expect(boardPosts(out).filter((p) => !p.published && p.date)).toHaveLength(2)
    expect(freeDays('2026-12-30', 2, 3, new Set(['2027-01-01']))).toEqual(['2026-12-30', '2027-01-02', '2027-01-04'])
  })
})
