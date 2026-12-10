import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect } from './fixtures'

const SHOTS = process.env.NB_SHOTS

test('Publicaciones: tableros, pines con libro, subida de JSON con calendario y guardado', async ({ page, libraryDir }) => {
  test.setTimeout(180_000)
  // A library book to promote.
  await page.evaluate(() => window.api.library.create('puzzles', 'Sudokus de prueba'))
  await page.evaluate(() => (window.location.hash = '#/publications'))
  await expect(page.getByTestId('publications')).toBeVisible()
  await expect(page.getByText('Aún no hay tableros')).toBeVisible()

  // Board.
  await page.getByTestId('pub-new-board').click()
  await page.getByTestId('board-name').fill('Sudokus para adultos')
  await page.getByTestId('board-description').fill('Libros de sudoku de todos los niveles.')
  await page.getByTestId('board-save').click()
  await expect(page.getByTestId('board-card')).toHaveCount(1)

  // Pin linked to the book, inside the board.
  await page.getByTestId('board-card').click()
  await expect(page.getByTestId('board-detail')).toBeVisible()
  await page.getByTestId('board-new-pin').click()
  await page.getByTestId('pin-title').fill('200 sudokus de fácil a experto')
  await page.getByLabel('Libro del pin').click()
  await page.getByRole('option', { name: 'Sudokus de prueba' }).click()
  await expect(page.getByTestId('pin-images')).toBeVisible()
  await page.getByTestId('pin-link').fill('amazon.es/dp/123')
  await expect(page.getByTestId('pin-problems')).toContainText('https://')
  await page.getByTestId('pin-link').fill('https://www.amazon.es/dp/123')
  await expect(page.getByTestId('pin-problems')).toHaveCount(0)
  await page.getByTestId('pin-date').fill('2027-03-02')
  await page.getByTestId('pin-time').fill('19:30')
  await page.getByTestId('pin-save').click()
  await expect(page.locator('[data-testid="pin-card"][data-pin-title="200 sudokus de fácil a experto"]')).toBeVisible()

  // Upload a plan: one more board, pins dated by the schedule rule, one idea.
  const dir = mkdtempSync(join(tmpdir(), 'nb-pins-'))
  const file = join(dir, 'plan.json')
  const plan = {
    nitebooks: 'pinterest/1',
    boards: [{ id: 'regalos', name: 'Regalos para amantes de los pasatiempos', color: '#7c3aed' }],
    schedule: { start: '2027-03-01', everyDays: 1, times: ['10:00', '20:00'], weekdays: ['lunes', 'miércoles', 'viernes'] },
    pins: [
      { board: 'regalos', title: 'Un regalo para mentes inquietas', book: 'Sudokus de prueba', hashtags: '#regalos, sudoku' },
      { board: 'Sudokus para adultos', title: 'Sudoku experto: ¿te atreves?', book: 'Sudokus de prueba' },
      { board: 'regalos', title: 'Idea para más adelante', status: 'idea' },
      { board: 'regalos', title: 'Libro que no existe', book: 'Libro fantasma' }
    ]
  }
  writeFileSync(file, JSON.stringify(plan))
  await page.getByTestId('pub-upload-input').setInputFiles(file)
  await expect(page.getByTestId('pub-import-summary')).toContainText('4 pines · 1 tableros nuevos')
  await expect(page.getByTestId('pub-import-warnings')).toContainText('Libro fantasma')
  await page.getByTestId('pub-import-confirm').click()
  await expect(page.getByTestId('pub-stats')).toContainText('5 pines')

  // Calendar: March 2027 (the first date of the upload) with the scheduled pins.
  await page.getByTestId('pub-tab-calendar').click()
  await expect(page.getByTestId('cal-month')).toHaveText('marzo 2027')
  await expect(page.getByTestId('cal-day-2027-03-01').getByTestId('cal-post')).toHaveCount(2) // Monday: 10:00 and 20:00
  await expect(page.getByTestId('cal-day-2027-03-02').getByTestId('cal-post')).toHaveCount(1) // the manual pin
  await expect(page.getByTestId('cal-day-2027-03-03').getByTestId('cal-post')).toHaveCount(1) // Wednesday 10:00
  await expect(page.getByTestId('cal-unscheduled').getByTestId('cal-post')).toHaveCount(1)

  // Drag the idea onto a day: it gets that date.
  await page.getByTestId('cal-unscheduled').getByTestId('cal-post').dragTo(page.getByTestId('cal-day-2027-03-10'))
  await expect(page.getByTestId('cal-day-2027-03-10').getByTestId('cal-post')).toHaveCount(1)
  await expect(page.getByTestId('cal-unscheduled').getByTestId('cal-post')).toHaveCount(0)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/publications-calendar.png` })

  // Uploading the same file again adds nothing.
  await page.getByTestId('pub-upload-input').setInputFiles(file)
  await expect(page.getByTestId('pub-import-summary')).toContainText('0 pines · 0 tableros nuevos')
  await expect(page.getByTestId('pub-import-confirm')).toBeDisabled()
  await page.keyboard.press('Escape')

  // List view and saved file.
  await page.getByTestId('pub-tab-list').click()
  await expect(page.getByTestId('list-pin')).toHaveCount(5)
  const saved = JSON.parse(readFileSync(join(libraryDir, 'resources', 'publications.json'), 'utf-8'))
  expect(saved.boards).toHaveLength(2)
  expect(saved.pins).toHaveLength(5)
  const manual = saved.pins.find((p: any) => p.title === '200 sudokus de fácil a experto')
  expect(manual).toMatchObject({ date: '2027-03-02', time: '19:30', status: 'scheduled', link: 'https://www.amazon.es/dp/123' })
  expect(manual.bookId).toBeTruthy()
  expect(saved.pins.find((p: any) => p.title === 'Idea para más adelante')).toMatchObject({ date: '2027-03-10', status: 'scheduled' })

  // Board view with the pins of the uploaded board.
  await page.getByTestId('pub-tab-boards').click()
  await page.getByRole('button', { name: 'Volver a los tableros' }).click()
  await expect(page.getByTestId('board-card')).toHaveCount(2)
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/publications-boards.png` })
})
