import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen, readBook, waitSaved } from './helpers'

test('portada importada desde el ordenador como página extra', async ({ page }) => {
  await waitBackendReady(page)
  const id = await createAndOpen(page, 'handwriting', 'Libro con portada')
  await page.getByTestId('plan-extra-cover_image').click()
  // 24 + cover + blank verso
  await expect(page.getByTestId('page-total')).toHaveText('26')

  const abs = await page.evaluate(async (bookId) => {
    const c = document.createElement('canvas')
    c.width = 1300
    c.height = 1700
    const g = c.getContext('2d')!
    g.fillStyle = '#1d3557'
    g.fillRect(0, 0, 1300, 1700)
    g.fillStyle = '#f5a524'
    g.fillRect(200, 300, 900, 400)
    const rel = await window.api.library.writeAsset(bookId, 'portada-test.png', c.toDataURL('image/png').split(',')[1], 'base64')
    return window.api.library.absPath(bookId, rel)
  }, id)

  await page.getByTestId('step-4').click()
  await expect(page.getByTestId('inspector-title')).toHaveText('Portada')
  await expect(page.getByTestId('confirm-page')).toBeDisabled()
  await page.evaluate((p) => window.api.test.setNextOpenFile(p), abs)
  await page.getByTestId('cover-import').click()
  await expect(page.getByTestId('page-status')).toHaveText('Generada')
  await expect(page.getByTestId('confirm-page')).toBeDisabled() // AI question pending
  await page.getByTestId('cover-ai').getByRole('radio', { name: 'No' }).click()
  await page.getByTestId('confirm-page').click()
  await expect(page.getByTestId('inspector-title')).toHaveText('Página en blanco')

  await waitSaved(page)
  const book = await readBook(page, id)
  expect(book.pages[0].kind).toBe('cover_image')
  expect(book.pages[0].status).toBe('confirmed')
  expect(book.pages[0].params.naturalW).toBe(1300)
  expect(book.cover.file).toBe(book.pages[0].params.file)
  expect(book.containsAI).toBe(false)

  await page.getByTestId('step-6').click()
  await page.getByTestId('export-a4').click()
  await page.getByTestId('export-run').click()
  await page.getByRole('button', { name: 'Exportar igualmente' }).click()
  const result = page.getByTestId('export-result')
  await expect(result).toBeVisible({ timeout: 180_000 })
  await expect(result.locator('[data-target="a4"]')).toHaveAttribute('data-ok', 'true')
})
