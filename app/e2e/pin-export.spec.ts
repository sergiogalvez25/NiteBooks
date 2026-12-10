import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect } from './fixtures'

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('Publicaciones: exportar un pin y un tablero (imágenes y Publicación.txt)', async ({ page, libraryDir }) => {
  const id = await page.evaluate(async () => (await window.api.library.create('puzzles', 'Sudokus de prueba')).id)
  // sales images of the book, as an export leaves them
  const imgDir = join(libraryDir, 'Exportados', 'Sudokus de prueba', 'Imágenes')
  mkdirSync(imgDir, { recursive: true })
  writeFileSync(join(libraryDir, 'Exportados', 'Sudokus de prueba', '.nitebooks-libro.json'), JSON.stringify({ bookId: id }))
  for (const f of ['Pinterest 1 Portada.png', 'Pinterest 2 Interior.png', 'Pinterest 3 Qué incluye.png', 'Portada.png']) writeFileSync(join(imgDir, f), PNG)

  const dir = mkdtempSync(join(tmpdir(), 'nb-pins-'))
  const file = join(dir, 'plan.json')
  writeFileSync(
    file,
    JSON.stringify({
      nitebooks: 'pinterest/1',
      boards: [{ id: 's', name: 'Sudokus: libros para adultos' }],
      pins: [
        { board: 's', title: 'Sudokus de prueba: 100 retos', description: 'Cien sudokus con soluciones.', book: 'Sudokus de prueba', image: 'Pinterest 2 Interior.png', hashtags: ['sudoku', 'pasatiempos'], altText: 'Páginas del libro', date: '2027-01-05', time: '10:00' },
        { board: 's', title: 'Otro pin sin fecha', book: 'Sudokus de prueba', status: 'idea' }
      ]
    })
  )
  await page.reload()
  await page.evaluate(() => (window.location.hash = '#/publications'))
  await page.getByTestId('pub-upload-input').setInputFiles(file)
  await page.getByTestId('pub-import-confirm').click()

  await page.getByTestId('board-card').click()
  await page.locator('[data-testid="pin-card"][data-pin-title="Sudokus de prueba: 100 retos"]').click()
  await page.getByTestId('pin-export').click()
  await expect(page.getByText('Publicación exportada')).toBeVisible()

  const pinDir = join(libraryDir, 'Exportados', 'Pinterest', 'Sudokus libros para adultos', '2027-01-05 10.00 - Sudokus de prueba 100 retos')
  expect(readdirSync(pinDir).sort()).toEqual([
    '1 Imagen del pin - Pinterest 2 Interior.png',
    'Otra imagen - Pinterest 1 Portada.png',
    'Otra imagen - Pinterest 3 Qué incluye.png',
    'Publicación.txt'
  ])
  const txt = readFileSync(join(pinDir, 'Publicación.txt'), 'utf-8')
  expect(txt).toContain('Tablero: Sudokus: libros para adultos')
  expect(txt).toContain('Cien sudokus con soluciones.\n\n#sudoku #pasatiempos')
  expect(txt).toContain('Páginas del libro')

  // whole board
  await page.keyboard.press('Escape')
  await page.getByTestId('board-export').click()
  await expect(page.getByText('2 publicaciones exportadas')).toBeVisible()
  expect(existsSync(join(libraryDir, 'Exportados', 'Pinterest', 'Sudokus libros para adultos', 'Sin fecha - Otro pin sin fecha', 'Publicación.txt'))).toBe(true)
})
