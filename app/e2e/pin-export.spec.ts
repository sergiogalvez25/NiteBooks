import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect } from './fixtures'

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('Publicaciones: exportar tableros enteros, marcarlos publicados y liberar su carpeta', async ({ page, libraryDir }) => {
  const id = await page.evaluate(async () => (await window.api.library.create('puzzles', 'Sudokus de prueba')).id)
  // sales images of the book, as an export leaves them
  const imgDir = join(libraryDir, 'Exportados', 'Sudokus de prueba', 'Imágenes')
  mkdirSync(imgDir, { recursive: true })
  writeFileSync(join(libraryDir, 'Exportados', 'Sudokus de prueba', '.nitebooks-libro.json'), JSON.stringify({ bookId: id }))
  for (const f of ['Pinterest 1 Portada.png', 'Pinterest 2 Interior.png', 'Pinterest 3 Qué incluye.png', 'Portada.png']) writeFileSync(join(imgDir, f), PNG)
  // an export of the previous version (one folder per pin), to free
  mkdirSync(join(libraryDir, 'Exportados', 'Pinterest', 'Viejo'), { recursive: true })
  writeFileSync(join(libraryDir, 'Exportados', 'Pinterest', 'Viejo', 'Publicación.txt'), 'x')

  const dir = mkdtempSync(join(tmpdir(), 'nb-pins-'))
  const file = join(dir, 'plan.json')
  writeFileSync(
    file,
    JSON.stringify({
      nitebooks: 'pinterest/1',
      boards: [{ id: 's', name: 'Sudokus: libros para adultos' }],
      pins: [
        { board: 's', title: 'Sudokus de prueba: 100 retos', description: 'Cien sudokus con soluciones.', book: 'Sudokus de prueba', image: 'Pinterest 2 Interior.png', hashtags: ['sudoku', 'pasatiempos'], altText: 'Páginas del libro', date: '2027-01-05', time: '10:00' },
        { board: 's', title: 'Segundo pin', book: 'Sudokus de prueba', date: '2027-01-05', time: '20:00' },
        { board: 's', title: 'Otro pin sin fecha', book: 'Sudokus de prueba', status: 'idea' }
      ]
    })
  )
  await page.reload()
  await page.evaluate(() => (window.location.hash = '#/publications'))
  await expect(page.getByTestId('disk-meter')).toBeVisible()
  await page.getByTestId('pub-upload-input').setInputFiles(file)
  await page.getByTestId('pub-import-confirm').click()

  // whole board: one folder per day, numbered images and a single text
  await page.getByTestId('board-card').click()
  await page.getByTestId('board-export').click()
  await expect(page.getByText('2 publicaciones exportadas')).toBeVisible()
  const postDir = join(libraryDir, 'Pinterest', '2027-01-05 - Sudokus libros para adultos')
  expect(readdirSync(postDir).sort()).toEqual(['01 - Sudokus de prueba 100 retos.png', '02 - Segundo pin.png', 'Publicaciones.txt'])
  expect(existsSync(join(libraryDir, 'Pinterest', 'Sin fecha - Sudokus libros para adultos', 'Publicaciones.txt'))).toBe(true)
  const txt = readFileSync(join(postDir, 'Publicaciones.txt'), 'utf-8')
  expect(txt).toContain('PUBLICACIÓN DE PINTEREST: Sudokus: libros para adultos')
  expect(txt).toContain('PIN 1 DE 2')
  expect(txt).toContain('Cien sudokus con soluciones.\r\n\r\n#sudoku #pasatiempos')
  expect(txt).toContain('Imagen: 02 - Segundo pin.png')
  expect(txt.indexOf('100 retos')).toBeLessThan(txt.indexOf('Segundo pin'))

  // calendar: one chip per board and day
  await page.getByTestId('pub-tab-calendar').click()
  const month = page.getByTestId('cal-month')
  for (let i = 0; i < 12 && !/enero 2027/i.test((await month.textContent()) ?? ''); i++) await page.getByRole('button', { name: 'Mes siguiente' }).click()
  const chip = page.getByTestId('cal-day-2027-01-05').getByTestId('cal-post')
  await expect(chip).toHaveCount(1)
  await expect(chip).toContainText('2 pines')
  await chip.getByRole('button').first().click()
  const dlg = page.getByTestId('post-dialog')
  await expect(dlg.getByTestId('post-pin')).toHaveCount(2)
  await dlg.getByTestId('post-published-toggle').click()
  await expect(dlg.getByTestId('post-free-hint')).toBeVisible()
  await dlg.getByTestId('post-free-hint-button').click()
  await expect(page.getByText(/Espacio liberado/)).toBeVisible()
  expect(existsSync(postDir)).toBe(false)
  await page.keyboard.press('Escape')
  await expect(chip).toHaveAttribute('data-status', 'published')

  // free what is already published (here, the old per-pin export)
  await page.getByRole('button', { name: 'Exportar', exact: true }).click()
  await page.getByTestId('pub-free-published').click()
  await expect(page.getByText(/Espacio liberado/).first()).toBeVisible()
  expect(existsSync(join(libraryDir, 'Exportados', 'Pinterest'))).toBe(false)
  expect(existsSync(join(libraryDir, 'Pinterest', 'Sin fecha - Sudokus libros para adultos'))).toBe(true)

  // move the whole publication to another day
  await chip.dragTo(page.getByTestId('cal-day-2027-01-08'))
  await expect(page.getByTestId('cal-day-2027-01-08').getByTestId('cal-post')).toHaveCount(1)
  const pins = await page.evaluate(() => window.api.resources.readJson<any>('publications.json'))
  expect(pins.pins.filter((p: any) => p.date === '2027-01-08')).toHaveLength(2)
})
