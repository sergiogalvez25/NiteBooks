import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen, readBook, waitSaved } from './helpers'

const SHOTS = process.env.NB_SHOTS // optional folder for visual review screenshots

test('plantillas de diseño: galería, aplicar y exportar', async ({ page }) => {
  test.setTimeout(300_000)
  await waitBackendReady(page)
  const all = await page.evaluate(() => window.api.resources.readJson<any[]>('templates.json'))
  expect(all.filter((t: any) => t.builtin).length).toBeGreaterThanOrEqual(30)

  const id = await createAndOpen(page, 'puzzles', 'Libro con plantilla')
  await waitSaved(page)
  await page.getByTestId('step-2').click()
  await page.getByTestId('open-templates').click()
  const gallery = page.getByTestId('template-gallery')
  await expect(gallery).toBeVisible()
  // Only templates for puzzle books by default; real generated sample in the previews.
  await expect(gallery.locator('[data-testid^="template-tpl-"]').first()).toBeVisible()
  const shown = await gallery.locator('[data-testid^="template-tpl-"]').count()
  expect(shown).toBeGreaterThanOrEqual(15)
  await page.getByTestId('template-color').getByRole('radio', { name: 'Color' }).click()
  await expect(gallery.locator('[data-header-style="banner"]').first()).toBeVisible({ timeout: 30_000 })
  if (SHOTS) await gallery.screenshot({ path: `${SHOTS}/gallery-puzzles.png` })
  await page.getByTestId('template-tpl-sopa-de-colores').click()
  await expect(gallery).toHaveCount(0)
  await expect(page.getByTestId('current-template')).toHaveText('Sopa de colores')
  await waitSaved(page)

  let book = await readBook(page, id)
  expect(book.format.design).toMatchObject({ header: 'banner', ornament: 'stars', templateId: 'tpl-sopa-de-colores' })
  expect(book.format.fonts.title).toBe('baloo2')
  expect(book.format.colorMode).toBe('color')
  expect(book.format.trimId).toBe('8.5x11')

  // Generate and export: the template fonts are embedded and the PDF validates.
  await page.getByTestId('format-next').click()
  await page.getByTestId('generate-all').click()
  await expect(page.getByTestId('generate-all')).toHaveCount(0, { timeout: 240_000 })
  if (SHOTS) await page.getByTestId('canvas').screenshot({ path: `${SHOTS}/page-puzzles.png` })
  await page.getByTestId('page-item').first().click()
  const contentPages = book.pages.filter((p: any) => p.role === 'content').length
  for (let i = 0; i < contentPages; i++) await page.getByTestId('confirm-page').click()
  await page.getByTestId('pages-next').click()
  await page.getByTestId('page-item').first().click()
  const others = book.pages.length - contentPages
  for (let i = 0; i < others; i++) {
    const btn = page.getByTestId('confirm-page')
    if (await btn.isEnabled().catch(() => false)) await btn.click()
  }
  await page.getByTestId('pages-next').click()
  await page.getByTestId('meta-author').fill('Autora')
  await page.getByTestId('meta-save').click()
  await page.getByTestId('export-run').click()
  const result = page.getByTestId('export-result')
  await expect(result).toBeVisible({ timeout: 180_000 })
  await expect(result.locator('[data-target="kdp"]')).toHaveAttribute('data-ok', 'true')

  book = await readBook(page, id)
  const kdp = book.exports.find((x: any) => x.target === 'kdp')
  const report = await page.evaluate(async (file) => {
    const s = await window.api.backend.status()
    const r = await fetch(`http://127.0.0.1:${s.port}/validate/pdf`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ path: file }) })
    return r.json()
  }, kdp.file)
  expect(report.fonts.some((f: any) => /baloo/i.test(f.name))).toBe(true)
  expect(report.fonts.every((f: any) => f.embedded)).toBe(true)
})

test('plantillas de caligrafía y colorear en la galería', async ({ page }) => {
  test.setTimeout(180_000)
  await waitBackendReady(page)
  for (const type of ['handwriting', 'coloring'] as const) {
    await createAndOpen(page, type, `Galería ${type}`)
    await page.getByTestId('step-2').click()
    await page.getByTestId('open-templates').click()
    const gallery = page.getByTestId('template-gallery')
    await expect(gallery.locator('[data-testid^="template-tpl-"]').first()).toBeVisible()
    expect(await gallery.locator('[data-testid^="template-tpl-"]').count()).toBeGreaterThanOrEqual(15)
    await page.getByTestId('template-color').getByRole('radio', { name: 'Color' }).click()
    await page.waitForTimeout(1500)
    if (SHOTS) await gallery.screenshot({ path: `${SHOTS}/gallery-${type}.png` })
    await page.keyboard.press('Escape')
  }
})
