import { existsSync, readFileSync } from 'node:fs'
import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen, readBook } from './helpers'

test('exportar un libro de prueba de 24 páginas y validar tamaños y número de páginas', async ({ page }) => {
  await waitBackendReady(page)
  const id = await createAndOpen(page, 'handwriting', 'Libro de exportación')
  // The default handwriting plan has 22 sheets + title + copyright = 24 pages.
  await expect(page.getByTestId('page-total')).toHaveText('24')

  // Confirm every page and fill the metadata through the API, then reopen.
  await page.evaluate(async (bookId) => {
    const b = await window.api.library.get(bookId)
    b.pages = b.pages.map((p) => ({ ...p, status: 'confirmed' as const }))
    b.metadata.kdp.author = 'Autor de prueba'
    await window.api.library.save(b)
  }, id)
  await page.evaluate((bookId) => (window.location.hash = `#/editor/${bookId}?step=6&r=1`), id)
  await page.reload()
  await expect(page.getByTestId('preflight')).toBeVisible()
  await expect(page.locator('[data-check="confirmed"]')).toHaveAttribute('data-level', 'ok')
  await expect(page.locator('[data-check="count"]')).toHaveAttribute('data-level', 'ok')

  await page.getByTestId('export-a4').click()
  await page.getByTestId('export-letter').click()
  await page.getByTestId('export-run').click()
  const result = page.getByTestId('export-result')
  await expect(result).toBeVisible({ timeout: 180_000 })
  for (const t of ['kdp', 'a4', 'letter']) await expect(result.locator(`[data-target="${t}"]`)).toHaveAttribute('data-ok', 'true')
  await expect(result.locator('[data-target="metadata"]')).toBeVisible()

  const book = await readBook(page, id)
  expect(book.status).toBe('exported')
  const kdp = book.exports.find((x: any) => x.target === 'kdp')
  expect(kdp.pages).toBe(24)
  expect(kdp.file).toMatch(/[\\/]Exportados[\\/]Libro de exportación[\\/]Libro de exportación - Interior KDP \(8\.5x11\)\.pdf$/)
  expect(existsSync(kdp.file)).toBe(true)

  // Independent check through the validator.
  const check = await page.evaluate(async (file) => {
    const s = await window.api.backend.status()
    const r = await fetch(`http://127.0.0.1:${s.port}/validate/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file, expectedPages: 24, expectedSizes: [{ widthPt: 612, heightPt: 792 }] })
    })
    return r.json()
  }, kdp.file)
  expect(check.ok).toBe(true)
  expect(check.pageCount).toBe(24)
  expect(check.fonts.length).toBeGreaterThan(0)
  expect(check.fonts.every((f: any) => f.embedded)).toBe(true)

  const a4 = book.exports.find((x: any) => x.target === 'a4')
  const a4check = await page.evaluate(async (file) => {
    const s = await window.api.backend.status()
    const r = await fetch(`http://127.0.0.1:${s.port}/validate/pdf`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: file, expectedSizes: [{ widthPt: 595.28, heightPt: 841.89 }] })
    })
    return r.json()
  }, a4.file)
  expect(a4check.ok).toBe(true)

  const meta = book.exports.find((x: any) => x.target === 'metadata')
  const txt = readFileSync(meta.file, 'utf-8')
  expect(txt).toContain('Título: Libro de exportación')
  expect(txt).toContain('Páginas: 24')
  expect(existsSync(meta.file.replace(/\.txt$/, '.json'))).toBe(true)
  await expect(page.getByTestId('export-history')).toBeVisible()
})
