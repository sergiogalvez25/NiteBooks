import { test, expect, _electron as electron } from '@playwright/test'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const exe = resolve(__dirname, '..', 'dist', 'win-unpacked', 'Estudio de Libros.exe')

test('la app empaquetada arranca, lanza el backend congelado y genera una página', async () => {
  test.skip(!existsSync(exe), 'Primero ejecuta npm run dist')
  const root = mkdtempSync(join(tmpdir(), 'estudio-pkg-'))
  const app = await electron.launch({
    executablePath: exe,
    env: { ...process.env, ESTUDIO_E2E: '1', ESTUDIO_USER_DATA: join(root, 'u'), ESTUDIO_LIBRARY_DIR: join(root, 'lib'), ELECTRON_RENDERER_URL: '' }
  })
  try {
    const page = await app.firstWindow()
    await expect(page.getByTestId('backend-status')).toHaveAttribute('data-state', 'ready', { timeout: 90_000 })
    const packaged = await app.evaluate(({ app: a }) => a.isPackaged)
    expect(packaged).toBe(true)
    const id = await page.evaluate(async () => (await window.api.library.create('puzzles', 'Empaquetado')).id)
    await page.evaluate((bookId) => (window.location.hash = `#/editor/${bookId}?step=3`), id)
    await page.getByTestId('generate').click()
    await expect(page.getByTestId('regenerate')).toBeVisible({ timeout: 60_000 })
    // bundled resources were seeded into the library
    const lists = await page.evaluate(() => window.api.resources.listText('wordlists'))
    expect(lists.length).toBeGreaterThan(10)
  } finally {
    await app.close()
  }
})
