import type { Page } from '@playwright/test'
import { expect } from './fixtures'

/** Create a book through the API and open it in the editor. */
export async function createAndOpen(page: Page, type: 'puzzles' | 'handwriting' | 'coloring', title: string): Promise<string> {
  const id = await page.evaluate(async ([t, ti]) => (await window.api.library.create(t as any, ti)).id, [type, title] as const)
  await page.evaluate((bookId) => (window.location.hash = `#/editor/${bookId}?step=1`), id)
  await expect(page.getByTestId('editor')).toBeVisible()
  return id
}

export async function waitSaved(page: Page) {
  await expect(page.getByTestId('save-indicator')).toHaveAttribute('data-state', 'saved', { timeout: 15_000 })
}

export async function readBook(page: Page, id: string): Promise<any> {
  return page.evaluate((bookId) => window.api.library.get(bookId), id)
}

export async function setCount(page: Page, kind: string, n: number) {
  const input = page.getByTestId(`plan-count-${kind}`)
  await input.fill(String(n))
  await input.press('Enter')
}
