import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test, expect } from './fixtures'

test('crear, duplicar y eliminar un libro', async ({ page, libraryDir }) => {
  await expect(page.getByTestId('empty-state')).toBeVisible()

  // Crear
  await page.getByTestId('new-book').click()
  await page.getByTestId('new-book-type-puzzles').click()
  await page.getByTestId('new-book-title').fill('Sopas de prueba')
  await page.getByTestId('new-book-create').click()
  await expect(page).toHaveURL(/#\/editor\//)
  const bookId = page.url().split('/editor/')[1].split(/[?#]/)[0]
  expect(existsSync(join(libraryDir, 'books', bookId, 'book.json'))).toBe(true)
  const book = JSON.parse(readFileSync(join(libraryDir, 'books', bookId, 'book.json'), 'utf-8'))
  expect(book.type).toBe('puzzles')
  expect(book.metadata.kdp.title).toBe('Sopas de prueba')

  await page.evaluate(() => (window.location.hash = '#/'))
  const cards = page.getByTestId('book-card')
  await expect(cards).toHaveCount(1)
  await expect(cards.first().getByTestId('book-title')).toHaveText('Sopas de prueba')

  // Duplicar
  await cards.first().getByTestId('book-actions').click()
  await page.getByRole('menuitem', { name: 'Duplicar' }).click()
  await expect(cards).toHaveCount(2)
  await expect(page.getByTestId('book-title').filter({ hasText: 'Sopas de prueba (copia)' })).toBeVisible()

  // Buscar
  await page.getByTestId('book-search').fill('copia')
  await expect(cards).toHaveCount(1)
  await page.getByTestId('book-search').fill('')

  // Eliminar (a la papelera)
  const original = page.locator(`[data-book-id="${bookId}"]`)
  await original.getByTestId('book-actions').click()
  await page.getByRole('menuitem', { name: 'Eliminar' }).click()
  await page.getByRole('button', { name: 'Mover a la papelera' }).click()
  await expect(cards).toHaveCount(1)
  expect(existsSync(join(libraryDir, 'trash', bookId, 'book.json'))).toBe(true)
  expect(existsSync(join(libraryDir, 'books', bookId))).toBe(false)

  // Restaurar desde la papelera
  await page.getByTestId('open-trash').click()
  await page.getByTestId('trash-list').getByRole('button', { name: 'Restaurar' }).click()
  await page.keyboard.press('Escape')
  await expect(cards).toHaveCount(2)

  // El índice refleja los dos libros
  const index = JSON.parse(readFileSync(join(libraryDir, 'library.json'), 'utf-8'))
  expect(index.books.filter((b: any) => !b.trashedAt)).toHaveLength(2)
})

test('secciones y ajustes', async ({ page }) => {
  await page.getByRole('link', { name: 'Caligrafía' }).click()
  await expect(page.getByRole('heading', { name: 'Caligrafía', level: 1 })).toBeVisible()
  await expect(page.getByTestId('section-start')).toBeVisible()
  await page.getByRole('link', { name: 'Ajustes' }).click()
  await page.getByRole('radio', { name: 'Oscuro' }).click()
  await expect(page.locator('html')).toHaveClass(/dark/)
  await page.getByRole('radio', { name: 'Pulgadas (in)' }).click()
  const s = await page.evaluate(() => window.api.settings.get())
  expect(s.theme).toBe('dark')
  expect(s.units).toBe('in')
})
