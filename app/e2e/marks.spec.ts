import { test, expect } from './fixtures'

test('marcar libros como subidos a KDP o Etsy y archivarlos', async ({ page }) => {
  const [a, b] = await page.evaluate(async () => [
    (await window.api.library.create('puzzles', 'Libro en tiendas')).id,
    (await window.api.library.create('coloring', 'Libro viejo')).id
  ])
  await page.reload()
  await page.evaluate(() => (window.location.hash = '#/'))
  const cards = page.getByTestId('book-card')
  await expect(cards).toHaveCount(2)
  const before = (await page.evaluate((id) => window.api.library.get(id), a)).updatedAt

  // KDP + Etsy on the first one
  const first = page.locator(`[data-book-id="${a}"]`)
  await first.getByTestId('book-actions').click()
  await page.getByTestId('mark-kdp').click()
  await expect(page.getByTestId('store-dialog')).toBeVisible()
  await page.getByTestId('store-save').click()
  await expect(first.getByTestId('book-marks')).toHaveText('KDP')
  await first.getByTestId('book-actions').click()
  await page.getByTestId('mark-etsy').click()
  await page.getByTestId('store-link').fill('no es un enlace')
  await expect(page.getByTestId('store-save')).toBeDisabled()
  await page.getByTestId('store-link').fill('https://www.etsy.com/listing/123/libro')
  await page.getByTestId('store-save').click()
  await expect(first.getByTestId('book-marks')).toHaveText('KDPEtsy')
  const saved = await page.evaluate((id) => window.api.library.get(id), a)
  expect(saved.publishing?.kdp).toBeTruthy()
  expect(saved.publishing?.etsy).toBeTruthy()
  expect(saved.publishing?.links).toEqual({ etsy: 'https://www.etsy.com/listing/123/libro' })
  expect(saved.updatedAt).toBe(before)
  const entry = (await page.evaluate(() => window.api.library.list())).find((e: any) => e.id === a)
  expect(entry?.publishing?.links?.etsy).toBe('https://www.etsy.com/listing/123/libro')

  // unmark from the dialog
  await first.getByTestId('book-actions').click()
  await page.getByTestId('mark-kdp').click()
  await page.getByTestId('store-unmark').click()
  await expect(first.getByTestId('book-marks')).toHaveText('Etsy')

  // store filter
  await page.getByRole('combobox', { name: 'Filtrar por tienda' }).click()
  await page.getByRole('option', { name: 'Subidos a Etsy' }).click()
  await expect(cards).toHaveCount(1)
  await page.getByRole('combobox', { name: 'Filtrar por tienda' }).click()
  await page.getByRole('option', { name: 'Sin subir' }).click()
  await expect(cards).toHaveCount(1)
  await expect(page.locator(`[data-book-id="${b}"]`)).toBeVisible()
  await page.getByRole('combobox', { name: 'Filtrar por tienda' }).click()
  await page.getByRole('option', { name: 'Todas las tiendas' }).click()

  // archive the second one
  const second = page.locator(`[data-book-id="${b}"]`)
  await second.getByTestId('book-actions').click()
  await page.getByTestId('mark-archive').click()
  await expect(cards).toHaveCount(1)
  await expect(page.getByTestId('toggle-archived')).toHaveText(/Archivados \(1\)/)
  await page.getByTestId('toggle-archived').click()
  await expect(cards).toHaveCount(1)
  await expect(second.getByTestId('book-marks')).toHaveCount(0)
  await expect(page.getByTestId('series-name')).toHaveText(['Sin serie'])

  // unarchive from the archived view
  await second.getByTestId('book-actions').click()
  await page.getByTestId('mark-archive').click()
  await expect(page.getByTestId('grid-empty')).toBeVisible()
  await page.getByTestId('toggle-archived').click()
  await expect(cards).toHaveCount(2)
  const idx = await page.evaluate(() => window.api.library.list())
  expect(idx.find((e: any) => e.id === b)?.archivedAt).toBeNull()
})
