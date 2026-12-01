import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen } from './helpers'

test('guardar sin exportar y exportar después desde el dashboard', async ({ page }) => {
  test.setTimeout(300_000)
  await waitBackendReady(page)
  const id = await createAndOpen(page, 'handwriting', 'Guardar y exportar luego')
  await page.getByTestId('step-3').click()
  await page.getByTestId('generate-all').click()
  await expect(page.getByTestId('generate-all')).toHaveCount(0, { timeout: 180_000 })
  await page.getByTestId('page-item').first().click()
  for (let i = 0; i < 22; i++) await page.getByTestId('confirm-page').click()
  await page.getByTestId('pages-next').click()
  await page.getByTestId('page-item').first().click()
  for (let i = 0; i < 2; i++) await page.getByTestId('confirm-page').click()
  await page.getByTestId('pages-next').click()
  await page.getByTestId('meta-author').fill('Autora')
  await page.getByTestId('meta-save').click()

  // Review step: save without exporting -> back to the dashboard.
  await page.getByTestId('save-no-export').click()
  const card = page.locator(`[data-testid="book-card"][data-book-id="${id}"]`)
  await expect(card).toBeVisible()
  await expect(card).toContainText('Completo')
  const saved = await page.evaluate((b) => window.api.library.get(b), id)
  expect(saved.status).toBe('complete')
  expect(saved.exports).toHaveLength(0)

  // Export from the dashboard card, without opening the editor.
  await card.getByTestId('book-export').click()
  const dialog = page.getByTestId('export-dialog')
  await expect(dialog).toBeVisible()
  await expect(page.getByTestId('export-dialog-checks')).toContainText('Todas las páginas confirmadas')
  await page.getByTestId('export-dialog-run').click()
  await expect(page.getByTestId('export-dialog-result').locator('[data-target="kdp"]')).toHaveAttribute('data-ok', 'true', { timeout: 180_000 })
  const after = await page.evaluate((b) => window.api.library.get(b), id)
  expect(after.status).toBe('exported')
  expect(after.exports.some((x: any) => x.target === 'kdp' && x.ok)).toBe(true)
})
