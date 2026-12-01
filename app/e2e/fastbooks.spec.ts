import { test, expect, waitBackendReady } from './fixtures'
import { readBook } from './helpers'

const SHOTS = process.env.NB_SHOTS

async function generateExample(page: any, example: 'puzzles' | 'handwriting' | 'coloring') {
  await page.evaluate(() => (window.location.hash = '#/fast'))
  await expect(page.getByTestId('fast-books')).toBeVisible()
  await page.getByTestId(`fast-example-${example}`).click()
  await expect(page.getByTestId('fast-summary')).toBeVisible()
  await expect(page.getByTestId('fast-errors')).toHaveCount(0)
  await page.getByTestId('fast-generate').click()
  await expect(page.getByTestId('fast-done')).toBeVisible({ timeout: 280_000 })
  const ids: string[] = await page.evaluate(async () => (await window.api.library.list()).map((b: any) => b.id))
  return ids
}

test('Fast Books: genera un libro de pasatiempos completo, con portada, y lo exporta', async ({ page }) => {
  test.setTimeout(420_000)
  await waitBackendReady(page)
  await page.evaluate(() => (window.location.hash = '#/fast'))
  await page.getByTestId('fast-example-puzzles').click()
  await expect(page.getByTestId('fast-title')).toHaveText('Pasatiempos de animales')
  const pagesText = await page.getByTestId('fast-pages').textContent()
  expect(Number(pagesText!.match(/\d+/)![0])).toBeGreaterThanOrEqual(24)

  // Invalid documents are explained and cannot be generated.
  await page.getByTestId('fast-text').fill('{ "nitebooks": "fastbook/1", "type": "puzzles", "book": {}, "sections": [] }')
  await expect(page.getByTestId('fast-errors')).toContainText('book.title')
  await expect(page.getByTestId('fast-generate')).toBeDisabled()

  await page.getByTestId('fast-example-puzzles').click()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/fast-page.png` })
  await page.getByTestId('fast-generate').click()
  await expect(page.getByTestId('fast-done')).toBeVisible({ timeout: 280_000 })
  await page.getByTestId('fast-open').click()
  await expect(page.getByTestId('editor')).toBeVisible()
  const id = await page.evaluate(() => window.location.hash.match(/editor\/([^?]+)/)![1])

  const book = await readBook(page, id)
  const content = book.pages.filter((p: any) => p.role === 'content')
  expect(content).toHaveLength(22)
  expect(content.every((p: any) => p.status === 'generated' && p.generated)).toBe(true)
  expect(book.pages.filter((p: any) => p.role === 'solution').every((p: any) => p.status === 'generated')).toBe(true)
  const ws = content.filter((p: any) => p.kind === 'wordsearch')
  expect(ws[0].params.theme).toBe('Animales')
  const sets = ws.map((p: any) => new Set<string>(p.generated.items[0].words))
  const all = ws.flatMap((p: any) => p.generated.items[0].words)
  expect(new Set(all).size, 'sin palabras repetidas en el libro').toBe(all.length)
  expect(sets.length).toBe(12)
  expect(book.format.design.templateId).toBe('tpl-sopa-de-colores')
  expect(book.cover.generator.enabled).toBe(true)

  // Cover designer shows the wraparound.
  await page.getByTestId('step-5').click()
  await page.getByRole('tab', { name: 'Portada' }).click()
  await expect(page.getByTestId('cover-designer')).toBeVisible()
  await expect(page.getByTestId('cover-preview').locator('[data-cover-layout="band"]')).toBeVisible()
  if (SHOTS) await page.getByTestId('cover-preview').screenshot({ path: `${SHOTS}/cover-puzzles.png` })

  // Export interior + cover; the cover PDF has the full wraparound size.
  const r = await page.evaluate((bookId) => window.api.exporter.run(bookId, { targets: ['kdp', 'cover'], includeSolutions: true, singleSided: false, metadata: false }), id)
  const cover = r.files.find((f: any) => f.target === 'cover')!
  const interior = r.files.find((f: any) => f.target === 'kdp')!
  expect(cover.validation?.ok, JSON.stringify(cover.validation)).toBe(true)
  expect(interior.validation?.ok).toBe(true)
  expect(cover.pageCount).toBe(1)
  const n = interior.pageCount
  const expectedW = (0.125 * 2 + 8.5 * 2 + n * 0.002252) * 72
  // Exact (Chromium rounds the paper to 1/100 in; the exporter crops back to the exact size).
  expect(Math.abs(cover.validation!.pages[0].widthPt - expectedW)).toBeLessThan(0.06)
  expect(Math.abs(cover.validation!.pages[0].heightPt - 11.25 * 72)).toBeLessThan(0.06)
})

test('Fast Books: caligrafía y colorear', async ({ page }) => {
  test.setTimeout(600_000)
  await waitBackendReady(page)
  for (const ex of ['handwriting', 'coloring'] as const) {
    const before = await page.evaluate(async () => (await window.api.library.list()).map((b: any) => b.id))
    await generateExample(page, ex)
    const after: string[] = await page.evaluate(async () => (await window.api.library.list()).map((b: any) => b.id))
    const id = after.find((x) => !before.includes(x))!
    const book = await readBook(page, id)
    const content = book.pages.filter((p: any) => p.role === 'content')
    expect(content.every((p: any) => p.generated), `${ex}: todas generadas`).toBe(true)
    if (ex === 'handwriting') {
      const kinds = content.map((p: any) => p.generated.items[0].exercise)
      expect(kinds.slice(0, 3)).toEqual(['prewriting', 'prewriting', 'letters'])
      expect(content.filter((p: any) => p.params.exercise === 'phrases').every((p: any) => p.generated.items[0].entries.length === 2)).toBe(true)
    } else {
      expect(content).toHaveLength(12)
      expect(book.pages.filter((p: any) => p.kind === 'coloring_back')).toHaveLength(12)
    }
    if (SHOTS) {
      await page.getByTestId('fast-open').click()
      await page.getByTestId('step-5').click()
      await page.getByRole('tab', { name: 'Portada' }).click()
      await expect(page.getByTestId('cover-preview')).toBeVisible()
      await page.waitForTimeout(500)
      await page.getByTestId('cover-preview').screenshot({ path: `${SHOTS}/cover-${ex}.png` })
    }
  }
})
