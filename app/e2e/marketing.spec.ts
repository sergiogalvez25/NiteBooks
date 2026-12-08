import { copyFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test, expect, waitBackendReady } from './fixtures'

const SHOTS = process.env.NB_SHOTS

test('imágenes de muestra y pack para Etsy desde el dashboard', async ({ page }) => {
  test.setTimeout(400_000)
  await waitBackendReady(page)
  await page.evaluate(() => (window.location.hash = '#/fast'))
  await page.getByTestId('fast-example-puzzles').click()
  await page.getByTestId('fast-generate').click()
  await expect(page.getByTestId('fast-done')).toBeVisible({ timeout: 240_000 })
  const id: string = await page.evaluate(async () => (await window.api.library.list())[0].id)

  await page.evaluate(() => (window.location.hash = '#/'))
  const card = page.locator(`[data-testid="book-card"][data-book-id="${id}"]`)
  await card.getByTestId('book-actions').click()
  await page.getByRole('menuitem', { name: 'Exportar' }).click()
  await expect(page.getByTestId('export-dialog')).toBeVisible()
  await page.getByTestId('export-dialog-images').click()
  await page.getByTestId('export-dialog-etsy').click()
  await page.getByTestId('export-dialog-run').click()
  const result = page.getByTestId('export-dialog-result')
  await expect(result.locator('[data-target="etsy"]')).toBeVisible({ timeout: 300_000 })
  await expect(result.locator('[data-target="images"]')).toHaveAttribute('data-count', '11')

  const book = await page.evaluate((b) => window.api.library.get(b), id)
  const base = dirname(book.exports.find((x: any) => x.target === 'kdp')!.file)
  const imgs = readdirSync(join(base, 'Imágenes'))
  expect(imgs).toEqual(expect.arrayContaining(['Portada.png', 'Montaje del libro.png', 'Interior.png', 'Qué incluye.png', 'A+ Amazon 970x600.png', 'Pinterest 1 Portada.png', 'Pinterest 2 Interior.png', 'Pinterest 3 Qué incluye.png']))
  const etsy = readdirSync(join(base, 'Etsy'))
  expect(etsy.filter((f) => f.endsWith('.pdf'))).toHaveLength(2)
  expect(etsy).toContain('Ficha Etsy.txt')
  expect(etsy.filter((f) => f.endsWith('.png'))).toHaveLength(6)
  for (const f of etsy.filter((x) => x.endsWith('.png'))) expect(statSync(join(base, 'Etsy', f)).size).toBeGreaterThan(50_000)
  // Printable A4 with cover sheet first and thank-you sheet last (validated page count includes both).
  await expect(result.locator('[data-target="a4"]')).toHaveAttribute('data-ok', 'true')
  const a4 = book.exports.find((x: any) => x.target === 'a4')!
  const kdp = book.exports.find((x: any) => x.target === 'kdp')!
  expect(a4.pages).toBe(kdp.pages + 2)
  if (SHOTS && existsSync(SHOTS)) {
    await page.evaluate((b) => (window.location.hash = `#/print?book=${b}&target=a4&pcover=1&pthanks=1&solutions=1&single=0`), id)
    await page.locator('[data-sheet="thanks"]').screenshot({ path: join(SHOTS, 'a4-thanks.png') })
    await page.locator('[data-sheet="cover"]').screenshot({ path: join(SHOTS, 'a4-cover.png') })
    for (const f of imgs) copyFileSync(join(base, 'Imágenes', f), join(SHOTS, `mk-${f}`))
    copyFileSync(join(base, 'Etsy', '01 Portada.png'), join(SHOTS, 'mk-etsy-01.png'))
    copyFileSync(join(base, 'Etsy', '03 Qué incluye.png'), join(SHOTS, 'mk-etsy-03.png'))
  }
})
