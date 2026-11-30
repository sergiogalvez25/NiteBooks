import { readFileSync } from 'node:fs'
import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen, readBook } from './helpers'

test('libro de colorear exportado (mandalas, patrón e imagen importada con IA)', async ({ page }) => {
  test.setTimeout(400_000)
  await waitBackendReady(page)
  const id = await createAndOpen(page, 'coloring', 'Colorea y relájate')
  // 11 drawings + 11 blank backs (single-sided) + title + copyright
  await expect(page.getByTestId('page-total')).toHaveText('24')
  await page.getByTestId('step-3').click()
  await expect(page.getByTestId('canvas')).toBeVisible()

  // Page 1: geometric pattern
  await page.getByTestId('coloring-source').getByRole('radio', { name: 'Patrón' }).click()
  await page.getByTestId('generate').click()
  await expect(page.getByTestId('regenerate')).toBeVisible({ timeout: 60_000 })
  await page.getByTestId('confirm-page').click()

  // Page 2: imported drawing (made on a canvas), cleaned and vectorized, marked as AI
  const abs = await page.evaluate(async (bookId) => {
    const c = document.createElement('canvas')
    c.width = 600
    c.height = 800
    const g = c.getContext('2d')!
    g.fillStyle = '#e9e4d8'
    g.fillRect(0, 0, 600, 800)
    g.strokeStyle = '#222'
    g.lineWidth = 5
    g.beginPath()
    g.arc(300, 400, 220, 0, Math.PI * 2)
    g.stroke()
    g.beginPath()
    g.moveTo(120, 400)
    g.quadraticCurveTo(300, 150, 480, 400)
    g.stroke()
    g.fillStyle = '#444'
    for (let i = 0; i < 40; i++) g.fillRect((i * 97) % 600, (i * 53) % 800, 2, 2)
    const b64 = c.toDataURL('image/png').split(',')[1]
    const rel = await window.api.library.writeAsset(bookId, 'test-dibujo.png', b64, 'base64')
    return window.api.library.absPath(bookId, rel)
  }, id)
  await page.evaluate((p) => window.api.test.setNextOpenFile(p), abs)
  await page.getByTestId('coloring-source').getByRole('radio', { name: 'Importar' }).click()
  await page.getByTestId('coloring-import').click()
  await expect(page.getByTestId('cleanup-after').locator('img')).toBeVisible({ timeout: 30_000 })
  await expect(page.getByTestId('cleanup-apply')).toBeDisabled() // the AI question is mandatory
  await page.getByTestId('ai-yes').click()
  await page.getByTestId('cleanup-apply').click()
  await expect(page.getByTestId('regenerate')).toBeVisible({ timeout: 120_000 })
  await expect(page.getByTestId('page-status')).toHaveText('Generada')
  await page.getByTestId('confirm-page').click()

  // The rest: mandalas
  await page.getByTestId('generate-all').click()
  await expect(page.getByTestId('generate-all')).toHaveCount(0, { timeout: 180_000 })
  await page.getByTestId('page-item').first().click()
  for (let i = 0; i < 11; i++) await page.getByTestId('confirm-page').click()
  await expect(page.getByTestId('pages-progress')).toHaveText('11 de 11 confirmadas')
  await page.getByTestId('pages-next').click()
  await expect(page.getByTestId('page-item')).toHaveCount(13)
  await page.getByTestId('page-item').first().click()
  for (let i = 0; i < 13; i++) await page.getByTestId('confirm-page').click()
  await page.getByTestId('pages-next').click()

  // Metadata reminds the AI declaration
  await expect(page.getByTestId('ai-reminder')).toBeVisible()
  await expect(page.getByTestId('meta-ai')).toHaveValue(/Sí/)
  await page.getByTestId('meta-author').fill('Ilustradora')
  await page.getByTestId('meta-save').click()
  await expect(page.locator('[data-check="ai"]')).toBeVisible()

  await page.getByTestId('export-run').click()
  const result = page.getByTestId('export-result')
  await expect(result).toBeVisible({ timeout: 180_000 })
  await expect(result.locator('[data-target="kdp"]')).toHaveAttribute('data-ok', 'true')

  const book = await readBook(page, id)
  expect(book.containsAI).toBe(true)
  expect(book.pages.filter((p: any) => p.kind === 'coloring_back')).toHaveLength(11)
  const imported = book.pages.find((p: any) => p.params.source === 'import')
  expect(imported.generated.items[0].svgFile).toMatch(/\.svg$/)
  expect(book.pages.find((p: any) => p.params.source === 'pattern').generated.items[0].paths.length).toBeGreaterThan(10)
  expect(book.pages.filter((p: any) => p.generated?.items?.[0]?.source === 'mandala')).toHaveLength(9)
  const meta = book.exports.find((x: any) => x.target === 'metadata')
  const json = JSON.parse(readFileSync(meta.file.replace(/\.txt$/, '.json'), 'utf-8'))
  expect(json.kdp.containsAI).toBe(true)
  expect(readFileSync(meta.file, 'utf-8')).toContain('decláralo en KDP')
})
