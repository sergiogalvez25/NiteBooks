import { writeFileSync } from 'node:fs'
import { test, expect, waitBackendReady } from './fixtures'

/**
 * Generates and exports the whole sales catalogue (30 books). Slow: only runs with NB_CATALOG=1.
 * Writes a report to NB_CATALOG_REPORT (JSON) and, with NB_SHOTS, a cover screenshot per book.
 */
const RUN = !!process.env.NB_CATALOG
const SHOTS = process.env.NB_SHOTS

test('catálogo completo: generar y exportar los 30 libros', async ({ page }) => {
  test.skip(!RUN, 'Solo con NB_CATALOG=1')
  test.setTimeout(4 * 60 * 60 * 1000)
  await waitBackendReady(page)
  const report: any[] = []
  await page.evaluate(() => (window.location.hash = '#/fast'))
  const ids = ['puzzles', 'handwriting', 'coloring']
  for (const type of ids) {
    await page.evaluate(() => (window.location.hash = '#/fast'))
    await page.getByTestId(`catalog-tab-${type}`).click()
    const cards = page.locator('[data-testid^="catalog-load-"]')
    const n = await cards.count()
    for (let i = 0; i < n; i++) {
      await page.evaluate(() => (window.location.hash = '#/fast'))
      await page.getByTestId(`catalog-tab-${type}`).click()
      // Generated books are archived and leave the list: always take the first remaining one.
      const btn = page.locator('[data-testid^="catalog-load-"]').first()
      const id = (await btn.getAttribute('data-testid'))!.replace('catalog-load-', '')
      const before: string[] = await page.evaluate(async () => (await window.api.library.list()).map((b: any) => b.id))
      const t0 = Date.now()
      await btn.click()
      await expect(page.getByTestId('fast-errors')).toHaveCount(0)
      await page.getByTestId('fast-generate').click()
      await expect(page.getByTestId('fast-done')).toBeVisible({ timeout: 60 * 60 * 1000 })
      const genSec = Math.round((Date.now() - t0) / 1000)
      const after: string[] = await page.evaluate(async () => (await window.api.library.list()).map((b: any) => b.id))
      const bookId = after.find((x) => !before.includes(x))!
      const book = await page.evaluate((b) => window.api.library.get(b), bookId)
      const content = book.pages.filter((p: any) => p.role === 'content')
      const missing = content.filter((p: any) => !p.generated).map((p: any) => p.index)
      const words = content.flatMap((p: any) => (p.kind === 'wordsearch' ? p.generated?.items?.[0]?.words ?? [] : []))
      const t1 = Date.now()
      const r = await page.evaluate((b) => window.api.exporter.run(b, { targets: ['kdp', 'cover'], includeSolutions: true, singleSided: false, metadata: true }), bookId)
      const kdp = r.files.find((f: any) => f.target === 'kdp')
      const cover = r.files.find((f: any) => f.target === 'cover')
      const row = {
        id,
        title: book.metadata.kdp.title,
        pages: book.pages.length,
        missing,
        repeatedWords: words.length - new Set(words).size,
        genSec,
        exportSec: Math.round((Date.now() - t1) / 1000),
        kdpOk: kdp?.validation?.ok ?? null,
        coverOk: cover?.validation?.ok ?? null,
        problems: [...(kdp?.validation?.errors ?? []), ...(cover?.validation?.errors ?? [])],
        warnings: [...(kdp?.validation?.warnings ?? []), ...(cover?.validation?.warnings ?? [])].slice(0, 5)
      }
      report.push(row)
      if (process.env.NB_CATALOG_REPORT) writeFileSync(process.env.NB_CATALOG_REPORT, JSON.stringify(report, null, 2))
      if (SHOTS) {
        await page.evaluate((b) => (window.location.hash = `#/editor/${b}?step=5`), bookId)
        await page.getByRole('tab', { name: 'Portada' }).click()
        await expect(page.getByTestId('cover-preview')).toBeVisible()
        await page.waitForTimeout(600)
        await page.getByTestId('cover-preview').screenshot({ path: `${SHOTS}/catalog-${id}.png` })
      }
    }
  }
  expect(report).toHaveLength(30)
  expect(report.filter((r) => r.missing.length || r.kdpOk === false || r.coverOk === false)).toEqual([])
})
