import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, expect, waitBackendReady } from './fixtures'

test('catálogo: archivar, restaurar y subir un JSON con libros', async ({ page }) => {
  test.setTimeout(240_000)
  await waitBackendReady(page)
  await page.evaluate(() => (window.location.hash = '#/fast'))
  await expect(page.getByTestId('fast-catalog')).toBeVisible()
  await expect(page.getByTestId('catalog-tab-puzzles')).toContainText('(10)')

  // Archive one: it disappears, shows in archived, and can be restored.
  await page.getByTestId('catalog-archive-p04-autodefinidos').click()
  await expect(page.getByTestId('catalog-p04-autodefinidos')).toHaveCount(0)
  await expect(page.getByTestId('catalog-tab-puzzles')).toContainText('(9)')
  await page.getByTestId('catalog-show-archived').click()
  await expect(page.getByTestId('catalog-p04-autodefinidos')).toBeVisible()
  await page.getByTestId('catalog-restore-p04-autodefinidos').click()
  await expect(page.getByTestId('catalog-p04-autodefinidos')).toHaveCount(0)
  await page.getByTestId('catalog-show-archived').click()
  await expect(page.getByTestId('catalog-p04-autodefinidos')).toBeVisible()

  // Upload: two valid books and an invalid one.
  const dir = mkdtempSync(join(tmpdir(), 'nb-cat-'))
  const file = join(dir, 'mis-libros.json')
  const mk = (title: string, template = 'marino') => ({ nitebooks: 'fastbook/1', type: 'puzzles', book: { title, ageRange: '8-12 años' }, format: { template }, plan: { extras: ['title_page', 'blank_to_even'] }, sections: [{ kind: 'maze', count: 24, params: { difficulty: 'easy' } }] })
  writeFileSync(file, JSON.stringify({ books: [mk('Laberintos del mar'), mk('Laberintos del bosque'), mk('Roto', 'no-existe')] }))
  await page.getByTestId('catalog-upload-input').setInputFiles(file)
  await expect(page.getByTestId('catalog-upload-errors')).toContainText('Roto')
  await expect(page.getByTestId('catalog-mi-laberintos-del-mar')).toBeVisible()
  await expect(page.getByTestId('catalog-mi-laberintos-del-mar')).toContainText('Tuyo')
  await expect(page.getByTestId('catalog-tab-puzzles')).toContainText('(12)')

  // Persisted in the library.
  const saved = await page.evaluate(() => window.api.resources.readJson<any>('fastbooks.json'))
  expect(saved.books.map((b: any) => b.title)).toEqual(['Laberintos del mar', 'Laberintos del bosque'])

  // Generating an uploaded book from the catalogue archives it automatically.
  await page.getByRole('checkbox', { name: 'Seleccionar Laberintos del mar' }).click()
  await page.getByTestId('catalog-generate').click()
  await expect(page.getByTestId('catalog-mi-laberintos-del-mar')).toHaveCount(0, { timeout: 120_000 })
  const books = await page.evaluate(async () => (await window.api.library.list()).map((b: any) => b.title))
  expect(books).toContain('Laberintos del mar')
  const after = await page.evaluate(() => window.api.resources.readJson<any>('fastbooks.json'))
  expect(after.archived).toContain('mi-laberintos-del-mar')

  // Loading a catalogue book and generating it from the main panel archives it too.
  await page.getByTestId('catalog-load-mi-laberintos-del-bosque').click()
  await page.getByTestId('fast-generate').click()
  await expect(page.getByTestId('fast-done')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('catalog-mi-laberintos-del-bosque')).toHaveCount(0)
})
