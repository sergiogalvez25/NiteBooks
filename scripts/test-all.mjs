// Runs the whole test battery: pytest, Vitest and Playwright (e2e).
import { spawnSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const steps = [
  ['Python (pytest)', 'node', ['scripts/run-pytest.mjs'], root],
  ['TypeScript (vitest)', 'npm', ['run', 'test:unit'], join(root, 'app')],
  ['E2E (playwright)', 'npm', ['run', 'test:e2e'], join(root, 'app')]
]
const results = []
for (const [name, cmd, args, cwd] of steps) {
  console.log(`\n===== ${name} =====`)
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' })
  results.push([name, r.status === 0])
}
console.log('\n===== Resumen =====')
for (const [name, ok] of results) console.log(`${ok ? 'OK   ' : 'FALLO'}  ${name}`)
process.exit(results.every(([, ok]) => ok) ? 0 : 1)
