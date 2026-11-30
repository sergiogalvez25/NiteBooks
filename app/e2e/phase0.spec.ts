import { test, expect, waitBackendReady } from './fixtures'

test('la app abre y el backend responde', async ({ app, page }) => {
  await expect(page).toHaveTitle(/Estudio de Libros/)
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible()
  await waitBackendReady(page)
  const health = await page.evaluate(async () => {
    const s = await window.api.backend.status()
    const r = await fetch(`http://127.0.0.1:${s.port}/health`)
    return (await r.json()) as { status: string }
  })
  expect(health.status).toBe('ok')
  const size = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].getMinimumSize())
  expect(size).toEqual([1280, 800])
})
