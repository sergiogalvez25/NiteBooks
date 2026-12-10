import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': resolve(__dirname, 'src') } },
  // bundled resources (e.g. resources/mandalas/estilos.json?raw) live outside app/
  server: { fs: { allow: [resolve(__dirname, '..')] } },
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node'
  }
})
