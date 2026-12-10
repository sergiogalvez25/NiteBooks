import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect } from './fixtures'

// 1×1 PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

test('Publicaciones: sugerencias de pines para libros subidos y marcar pines como publicados', async ({ page, libraryDir }) => {
  const [a, b] = await page.evaluate(async () => {
    const a = (await window.api.library.create('puzzles', 'Sudokus en Etsy')).id
    const b = (await window.api.library.create('coloring', 'Mandalas sin subir')).id
    await window.api.library.setMarks(a, { etsy: true, links: { etsy: 'https://www.etsy.com/listing/42/sudokus' } })
    return [a, b]
  })
  const imgDir = join(libraryDir, 'Exportados', 'Sudokus en Etsy', 'Imágenes')
  mkdirSync(imgDir, { recursive: true })
  writeFileSync(join(libraryDir, 'Exportados', 'Sudokus en Etsy', '.nitebooks-libro.json'), JSON.stringify({ bookId: a }))
  for (const f of ['Pinterest 1 Portada.png', 'Pinterest 2 Interior.png', 'Pinterest 3 Qué incluye.png']) writeFileSync(join(imgDir, f), PNG)

  await page.reload()
  await page.evaluate(() => (window.location.hash = '#/publications'))
  await page.getByTestId('pub-suggest').click()
  const dlg = page.getByTestId('suggest-dialog')
  // only books on sale by default
  await expect(dlg.getByTestId('suggest-book')).toHaveCount(1)
  await dlg.getByTestId('suggest-only-onsale').click()
  await expect(dlg.getByTestId('suggest-book')).toHaveCount(2)
  await dlg.getByTestId('suggest-only-onsale').click()
  await dlg.locator('[data-testid="suggest-book"][data-title="Sudokus en Etsy"]').getByRole('checkbox').click()
  await dlg.getByTestId('suggest-generate').click()

  const pins = dlg.getByTestId('suggest-pin')
  await expect(pins).toHaveCount(3)
  await expect(dlg.getByTestId('suggest-board').first()).toBeVisible()
  // leave one out
  await pins.nth(2).getByTestId('suggest-pin-check').click()
  await dlg.getByTestId('suggest-start').fill('2027-03-01')
  await dlg.getByTestId('suggest-add').click()
  await expect(dlg).toBeHidden()

  await page.getByTestId('pub-tab-list').click()
  const rows = page.getByTestId('list-pin')
  await expect(rows).toHaveCount(2)
  await expect(rows.first()).toContainText('1 mar')

  // the pin follows the book link; mark it as published and back
  await rows.first().getByTestId('pin-published-toggle').click()
  await expect(rows.first()).toContainText('Publicada')
  await rows.first().getByTestId('pin-published-toggle').click()
  await expect(rows.first()).toContainText('Programada')
  await rows.first().getByTestId('pin-published-toggle').click()
  await expect(page.getByTestId('pub-stats')).toContainText('1 publicados')

  // the calendar shows the published pin
  await page.getByTestId('pub-tab-calendar').click()
  const month = page.getByTestId('cal-month')
  for (let i = 0; i < 12 && !/marzo.*2027/i.test((await month.textContent()) ?? ''); i++) await page.getByRole('button', { name: 'Mes siguiente' }).click()
  // a board is published whole: the one with the published pin is «partial» until all its pins are
  const partial = page.locator('[data-testid="cal-post"][data-status="partial"]')
  const single = page.locator('[data-testid="cal-post"][data-status="published"]')
  await expect(partial.or(single)).toHaveCount(1)
  if (await partial.count()) await partial.getByTestId('post-published-toggle').click()
  await expect(single).toHaveCount(1)
  expect(b).toBeTruthy()
})
