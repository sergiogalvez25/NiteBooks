import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen, readBook, waitSaved } from './helpers'

test('frases automáticas de caligrafía sin repetir y con atribución', async ({ page }) => {
  test.setTimeout(300_000)
  await waitBackendReady(page)
  const bank = await page.evaluate(() => window.api.lexicon.phrases())
  expect(bank.phrases.length).toBeGreaterThan(2000)

  const id = await createAndOpen(page, 'handwriting', 'Frases sin repetir')
  await waitSaved(page)
  // Three worksheets with automatic phrases (empty content), same length level.
  await page.evaluate(async (bookId) => {
    const b = await window.api.library.get(bookId)
    const hw = b.pages.filter((p: any) => p.kind === 'handwriting').slice(0, 3)
    for (const p of hw) p.params = { ...p.params, exercise: 'phrases', content: '', phraseCount: 2, phraseLevel: 1 }
    await window.api.library.save(b)
  }, id)
  await page.evaluate((bookId) => (window.location.hash = `#/editor/${bookId}?step=3&r=2`), id)
  await page.reload()
  await expect(page.getByTestId('hw-auto-phrases')).toBeVisible()
  await page.getByTestId('generate-all').click()
  await expect(page.getByTestId('generate-all')).toHaveCount(0, { timeout: 240_000 })
  await waitSaved(page)

  const book = await readBook(page, id)
  const items = book.pages.filter((p: any) => p.kind === 'handwriting' && p.params.exercise === 'phrases').map((p: any) => p.generated.items[0])
  expect(items).toHaveLength(3)
  const all = items.flatMap((it: any) => it.entries)
  expect(all).toHaveLength(6)
  expect(new Set(all).size).toBe(6)
  expect(items.every((it: any) => it.source === 'tatoeba')).toBe(true)
  const counts = await page.evaluate(() => window.api.usage.counts())
  for (const t of all) expect(counts.clues[t]).toBe(1)

  // The copyright page credits Tatoeba automatically.
  const copyright = book.pages.find((p: any) => p.kind === 'copyright')
  await page.evaluate(([bookId, pageId]) => (window.location.hash = `#/editor/${bookId}?step=4&page=${pageId}&r=3`), [id, copyright.id])
  await page.reload()
  await page.getByTestId('page-item').filter({ hasText: /copyright/i }).first().click()
  await expect(page.getByTestId('canvas')).toContainText('Tatoeba')
})
