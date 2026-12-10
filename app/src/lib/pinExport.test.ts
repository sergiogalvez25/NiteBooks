import { describe, expect, it } from 'vitest'
import { pinExportFolder, pinExportText, safeName, type Pin } from './publications'

const pin: Pin = {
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
  notes: 'Añade el enlace de Etsy del libro.',
  createdAt: '',
  updatedAt: ''
}

describe('pin export', () => {
  it('builds Windows-safe folder names sorted by date', () => {
    expect(pinExportFolder(pin)).toBe('2026-12-11 10.00 - Hora del Sudoku 1 160 sudokus de fácil a medio, 2 por página')
    expect(pinExportFolder({ ...pin, date: null, title: '¿Qué? <test>' })).toBe('Sin fecha - ¿Qué test')
    expect(safeName('a/b\\c:d*e?f"g<h>i|j. ')).toBe('a b c d e f g h i j')
    expect(safeName('   ')).toBe('Sin título')
    expect(safeName('x'.repeat(200)).length).toBe(80)
  })

  it('writes every field of the post, with hashtags ready to paste', () => {
    const t = pinExportText(pin, { name: 'Hora del Sudoku · Libros de sudokus' }, 'Hora del Sudoku 1', ['1 Imagen del pin - Pinterest 1 Portada.png'])
    expect(t).toContain('Tablero: Hora del Sudoku · Libros de sudokus')
    expect(t).toContain('Fecha de publicación: 2026-12-11 a las 10:00')
    expect(t).toContain('Libro: Hora del Sudoku 1')
    expect(t).toContain('#sudoku #pasatiempos')
    expect(t).toContain('160 sudokus clásicos 9 × 9 con soluciones.\n\n#sudoku #pasatiempos')
    expect(t).toContain('Portada del libro')
    expect(t).toContain('pendiente: añade el enlace')
    expect(t).toContain('NOTAS INTERNAS')
    expect(t).not.toContain('AVISOS')
    const long = pinExportText({ ...pin, description: 'x'.repeat(490) }, undefined, null, [])
    expect(long).toContain('AVISOS')
    expect(long).toContain('(sin tablero)')
  })
})
