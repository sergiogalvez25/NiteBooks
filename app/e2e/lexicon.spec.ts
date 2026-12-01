import { test, expect, waitBackendReady } from './fixtures'
import { createAndOpen, readBook, setCount, waitSaved } from './helpers'

test('léxico: sopas del mismo tema sin repetir palabras y registro de uso', async ({ page }) => {
  test.setTimeout(300_000)
  await waitBackendReady(page)
  const themes = await page.evaluate(() => window.api.lexicon.index())
  expect(themes.themes.length).toBeGreaterThanOrEqual(25)
  expect(themes.themes.reduce((s, t) => s + t.words, 0)).toBeGreaterThan(2000)

  const id = await createAndOpen(page, 'puzzles', 'Sin repetir')
  await setCount(page, 'wordsearch', 3)
  await setCount(page, 'sudoku', 0)
  await setCount(page, 'arrowword', 1)
  await waitSaved(page)
  // All three word searches use the same theme (Animales)
  await page.evaluate(async (bookId) => {
    const b = await window.api.library.get(bookId)
    for (const p of b.pages) if (p.kind === 'wordsearch') p.params = { ...p.params, wordlistId: 'lex:animales', wordCount: 15 }
    await window.api.library.save(b)
  }, id)
  await page.evaluate((bookId) => (window.location.hash = `#/editor/${bookId}?step=3&r=2`), id)
  await page.reload()
  await expect(page.getByTestId('coverage')).toContainText('sin usar')
  await page.getByTestId('generate-all').click()
  await expect(page.getByTestId('generate-all')).toHaveCount(0, { timeout: 240_000 })
  await waitSaved(page)

  const book = await readBook(page, id)
  const sets = book.pages.filter((p: any) => p.kind === 'wordsearch').map((p: any) => new Set<string>(p.generated.items[0].words))
  expect(sets).toHaveLength(3)
  for (let i = 0; i < sets.length; i++)
    for (let j = i + 1; j < sets.length; j++) {
      const overlap = [...sets[i]].filter((w) => sets[j].has(w))
      expect(overlap, `repetidas entre sopa ${i + 1} y ${j + 1}`).toEqual([])
    }
  expect(book.pages.find((p: any) => p.kind === 'wordsearch').params.theme).toBe('Animales')
  const arrow = book.pages.find((p: any) => p.kind === 'arrowword')
  expect(arrow.generated.items[0].words.length).toBeGreaterThan(8)

  const counts = await page.evaluate(() => window.api.usage.counts())
  const used = Object.keys(counts.words)
  expect(used.length).toBeGreaterThanOrEqual(45)
  expect(Object.keys(counts.clues).length).toBeGreaterThan(8)
})
