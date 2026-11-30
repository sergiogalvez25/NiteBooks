import { test as base, _electron as electron, type ElectronApplication, type Page, expect } from '@playwright/test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

export interface AppFixture {
  app: ElectronApplication
  page: Page
  libraryDir: string
}

export async function launchApp(libraryDir?: string): Promise<AppFixture & { cleanup: () => Promise<void> }> {
  const root = mkdtempSync(join(tmpdir(), 'estudio-e2e-'))
  const lib = libraryDir ?? join(root, 'library')
  const app = await electron.launch({
    args: [resolve(__dirname, '..')],
    cwd: resolve(__dirname, '..'),
    env: {
      ...process.env,
      ESTUDIO_E2E: '1',
      ESTUDIO_USER_DATA: join(root, 'userdata'),
      ESTUDIO_LIBRARY_DIR: lib,
      ELECTRON_RENDERER_URL: ''
    }
  })
  const page = await app.firstWindow()
  await page.waitForLoadState('domcontentloaded')
  return {
    app,
    page,
    libraryDir: lib,
    cleanup: async () => {
      await app.close().catch(() => undefined)
      try {
        rmSync(root, { recursive: true, force: true })
      } catch {
        /* windows may keep handles briefly */
      }
    }
  }
}

export const test = base.extend<AppFixture>({
  app: async ({}, use) => {
    const f = await launchApp()
    await use(f.app)
    await f.cleanup()
  },
  page: async ({ app }, use) => {
    await use(await app.firstWindow())
  },
  libraryDir: async ({ app }, use) => {
    const dir = await app.evaluate(() => process.env.ESTUDIO_LIBRARY_DIR as string)
    await use(dir)
  }
})

export async function waitBackendReady(page: Page) {
  await expect(page.getByTestId('backend-status')).toHaveAttribute('data-state', 'ready', { timeout: 60_000 })
}

export { expect }
