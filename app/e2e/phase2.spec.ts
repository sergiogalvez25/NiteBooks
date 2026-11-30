import { test, expect } from './fixtures'
import { createAndOpen, readBook, setCount, waitSaved } from './helpers'

test('recorrer el wizard con páginas vacías', async ({ page }) => {
  const id = await createAndOpen(page, 'puzzles', 'Libro del wizard')

  // Paso 1: planificación
  await expect(page.getByTestId('page-total')).toBeVisible()
  await setCount(page, 'wordsearch', 2)
  await setCount(page, 'sudoku', 0)
  await page.getByTestId('plan-solutions').getByRole('radio', { name: 'Sin soluciones' }).click()
  // title + copyright + 2 content = 4 → below the KDP minimum
  await expect(page.getByTestId('page-total')).toHaveText('4')
  await expect(page.getByTestId('plan-warnings')).toContainText('al menos 24')
  await setCount(page, 'wordsearch', 20)
  await page.getByTestId('plan-solutions').getByRole('radio', { name: 'Al final' }).click()
  await expect(page.getByTestId('page-total')).toHaveText('28')
  await expect(page.getByTestId('plan-warnings')).toContainText('cumple los requisitos')
  await page.getByTestId('plan-next').click()

  // Paso 2: formato
  await expect(page.getByTestId('format-preview')).toBeVisible()
  await page.getByTestId('format-bleed').click()
  // The inside margin can't go below the KDP minimum (0.375in = 9.5mm)
  const inside = page.getByTestId('margin-insidePt')
  await inside.fill('1')
  await inside.press('Enter')
  await expect(inside).toHaveValue('9.5')
  await page.getByTestId('save-template').click()
  await page.getByTestId('template-name').fill('Mi plantilla')
  await page.getByTestId('template-save-confirm').click()
  await page.getByTestId('format-next').click()

  // Paso 3: páginas
  await expect(page.getByTestId('canvas')).toBeVisible()
  await expect(page.getByTestId('page-item')).toHaveCount(20)
  await expect(page.getByTestId('page-status')).toHaveText('Pendiente')
  await page.getByTestId('add-text').click()
  await expect(page.getByTestId('el-text')).toHaveValue('Escribe aquí')
  await page.getByTestId('undo').click()
  await expect(page.getByTestId('redo')).toBeEnabled()
  await page.getByTestId('redo').click()
  await page.getByTestId('skip-page').click()
  await expect(page.getByTestId('inspector-title')).toHaveText('Sopa de letras nº 2')
  await page.getByTestId('pages-next').click()

  // Paso 4: soluciones y extras
  await expect(page.getByTestId('inspector-title')).toHaveText('Portadilla')
  await page.getByTestId('confirm-page').click()
  await expect(page.getByTestId('inspector-title')).toHaveText('Copyright')
  await page.keyboard.press('Control+Enter')
  await expect(page.locator('[data-testid="page-item"][data-status="confirmed"]')).toHaveCount(2)
  await page.getByTestId('pages-next').click()

  // Paso 5: ficha
  await page.getByTestId('meta-author').fill('Ana Autora')
  await page.getByTestId('meta-description').fill('Un libro de prueba.')
  await page.getByTestId('meta-save').click()

  // Paso 6: revisión
  await expect(page.getByTestId('preflight')).toBeVisible()
  await expect(page.locator('[data-check="confirmed"]')).toHaveAttribute('data-level', 'error')
  await expect(page.locator('[data-check="count"]')).toHaveAttribute('data-level', 'ok')
  await expect(page.locator('[data-check="fonts"]')).toHaveAttribute('data-level', 'ok')
  await expect(page.getByTestId('overview-grid').locator('button')).toHaveCount(28)

  // Autoguardado en disco
  await waitSaved(page)
  const book = await readBook(page, id)
  expect(book.format.bleed).toBe(true)
  expect(book.metadata.kdp.author).toBe('Ana Autora')
  expect(book.status).toBe('complete')
  expect(book.pages).toHaveLength(28)
  expect(book.pages.find((p: any) => p.kind === 'title_page').status).toBe('confirmed')
  const ws1 = book.pages.find((p: any) => p.key === 'wordsearch#1')
  expect(ws1.elements.some((e: any) => e.type === 'text')).toBe(true)
  const templates = await page.evaluate(() => window.api.resources.readJson('templates.json'))
  expect((templates as any[]).some((t) => t.name === 'Mi plantilla')).toBe(true)
})
