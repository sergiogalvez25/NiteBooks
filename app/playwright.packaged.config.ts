import { defineConfig } from '@playwright/test'

// Tests the packaged app in dist/win-unpacked (run after `npm run dist`).
export default defineConfig({
  testDir: './e2e-packaged',
  timeout: 240_000,
  workers: 1,
  reporter: [['list']]
})
