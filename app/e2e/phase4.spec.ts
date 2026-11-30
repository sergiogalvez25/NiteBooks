import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen, readBook, setCount, waitSaved } from './helpers'

test('libro mixto de pasatiempos completo exportado', async ({ page }) => {
  test.setTimeout(400_000)
  await waitBackendReady(page)
  const id = await createAndOpen(page, 'puzzles', 'Pasatiempos mixtos')
  const counts: Record<string, number> = { wordsearch: 4, sudoku: 2, maze: 2, crossword: 1, kakuro: 1, arrowword: 1, differences: 1 }
  for (const [k, n] of Object.entries(counts)) await setCount(page, k, n)
  await page.getByTestId('plan-extra-instructions').click()
  await page.getByTestId('plan-extra-belongs_to').click()
  await expect(page.getByTestId('page-total')).toHaveText('24')
  await page.getByTestId('plan-next').click()
  await page.getByTestId('format-next').click()

  // Generate everything, then review and confirm page by page.
  await page.getByTestId('generate-all').click()
  await expect(page.getByTestId('generate-all')).toHaveCount(0, { timeout: 240_000 })
  const content = await readBookWhenSaved(page, id)
  expect(content.pages.filter((p: any) => p.role === 'content' && p.status === 'generated')).toHaveLength(12)
  await page.getByTestId('page-item').first().click()
  for (let i = 0; i < 12; i++) {
    await expect(page.getByTestId('confirm-page')).toBeEnabled()
    await page.getByTestId('confirm-page').click()
  }
  await expect(page.getByTestId('pages-progress')).toHaveText('12 de 12 confirmadas')
  await page.getByTestId('pages-next').click()

  // Solutions and extras: 4 extras + 7 solution pages + 1 blank.
  await expect(page.getByTestId('page-item')).toHaveCount(12)
  await page.getByTestId('page-item').first().click()
  for (let i = 0; i < 12; i++) await page.getByTestId('confirm-page').click()
  await expect(page.getByTestId('pages-progress')).toHaveText('12 de 12 confirmadas')
  await page.getByTestId('pages-next').click()

  await page.getByTestId('meta-author').fill('Equipo de pruebas')
  await page.getByTestId('meta-save').click()
  await expect(page.locator('[data-check="confirmed"]')).toHaveAttribute('data-level', 'ok')
  await expect(page.locator('[data-check="count"]')).toHaveAttribute('data-level', 'ok')
  await page.getByTestId('export-run').click()
  const result = page.getByTestId('export-result')
  await expect(result).toBeVisible({ timeout: 180_000 })
  await expect(result.locator('[data-target="kdp"]')).toHaveAttribute('data-ok', 'true')

  const book = await readBook(page, id)
  expect(book.status).toBe('exported')
  const kdp = book.exports.find((x: any) => x.target === 'kdp')
  expect(kdp.pages).toBe(24)
  // Every solution page references generated puzzles.
  for (const sp of book.pages.filter((p: any) => p.role === 'solution')) {
    for (const r of sp.solutionRefs) expect(book.pages.find((p: any) => p.id === r.pageId).generated).toBeTruthy()
  }
  // Each kind produced content.
  for (const k of Object.keys(counts)) expect(book.pages.find((p: any) => p.kind === k).generated.items.length).toBeGreaterThan(0)
})

async function readBookWhenSaved(page: any, id: string) {
  await waitSaved(page)
  return readBook(page, id)
}

test('gestor de listas de palabras y pistas', async ({ page }) => {
  await page.getByRole('link', { name: 'Recursos' }).click()
  await expect(page.getByTestId('res-list-wordlists')).toContainText('Animales')
  await page.getByTestId('res-new-wordlists').click()
  await expect(page.getByTestId('res-name')).toHaveValue('Nueva lista')
  await page.getByTestId('res-name').fill('Mis palabras')
  await page.getByTestId('res-body').fill('casa\nperro\ngato\nsol')
  await page.getByTestId('res-save').click()
  await expect(page.getByTestId('res-list-wordlists')).toContainText('Mis palabras')
  const lists = await page.evaluate(() => window.api.resources.listText('wordlists'))
  expect(lists.find((l) => l.name === 'Mis palabras')?.count).toBe(4)
  await page.getByTestId('tab-clues').click()
  await expect(page.getByTestId('res-list-clues')).toContainText('Diccionario general')
  await page.getByTestId('tab-fonts').click()
  await expect(page.getByTestId('fonts-table')).toContainText('Playwrite ES')
})
