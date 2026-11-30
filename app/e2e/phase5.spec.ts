import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen, readBook } from './helpers'

test('libro de caligrafía exportado', async ({ page }) => {
  test.setTimeout(300_000)
  await waitBackendReady(page)
  const id = await createAndOpen(page, 'handwriting', 'Mi primer cuaderno')
  await expect(page.getByTestId('page-total')).toHaveText('24')
  await page.getByTestId('step-3').click()
  await expect(page.getByTestId('canvas')).toBeVisible()

  // Customise the first worksheet: phrases with grey copies.
  await page.getByLabel('Tipo de ejercicio').click()
  await page.getByRole('option', { name: 'Frases' }).click()
  await page.getByTestId('hw-content').fill('Mi mamá me mima.\nEl sol sale.')
  await page.getByRole('radio', { name: 'Gris' }).click()

  await page.getByTestId('generate-all').click()
  await expect(page.getByTestId('generate-all')).toHaveCount(0, { timeout: 180_000 })
  await page.getByTestId('page-item').first().click()
  for (let i = 0; i < 22; i++) await page.getByTestId('confirm-page').click()
  await expect(page.getByTestId('pages-progress')).toHaveText('22 de 22 confirmadas')
  await page.getByTestId('pages-next').click()
  await page.getByTestId('page-item').first().click()
  for (let i = 0; i < 2; i++) await page.getByTestId('confirm-page').click()
  await page.getByTestId('pages-next').click()
  await page.getByTestId('meta-author').fill('Autora')
  await page.getByTestId('meta-save').click()

  await page.getByTestId('export-run').click()
  const result = page.getByTestId('export-result')
  await expect(result).toBeVisible({ timeout: 180_000 })
  await expect(result.locator('[data-target="kdp"]')).toHaveAttribute('data-ok', 'true')
  await expect(result.locator('[data-target="kdp"]')).toContainText('24 páginas')

  const book = await readBook(page, id)
  const first = book.pages.find((p: any) => p.role === 'content')
  expect(first.generated.items[0].entries).toEqual(['Mi mamá me mima.', 'El sol sale.'])
  expect(first.params.traceStyle).toBe('gray')
  // Letter worksheets follow the alphabet automatically.
  const letters = book.pages.filter((p: any) => p.kind === 'handwriting').slice(1, 4).map((p: any) => p.generated.items[0].entries[0])
  expect(letters).toEqual(['b', 'c', 'd'])

  // The handwriting font is embedded in the PDF.
  const kdp = book.exports.find((x: any) => x.target === 'kdp')
  const report = await page.evaluate(async (file) => {
    const s = await window.api.backend.status()
    const r = await fetch(`http://127.0.0.1:${s.port}/validate/pdf`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: file }) })
    return r.json()
  }, kdp.file)
  expect(report.fonts.some((f: any) => /playwrite/i.test(f.name))).toBe(true)
  expect(report.fonts.every((f: any) => f.embedded)).toBe(true)
  // Static instances are embedded as named TrueType subsets (dashed trace text may add Type 3 glyphs).
  expect(report.fonts.filter((f: any) => /\+/.test(f.name)).length).toBeGreaterThanOrEqual(2)
})
