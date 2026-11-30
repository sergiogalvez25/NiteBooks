import { spawnSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const backend = join(root, 'backend')
const py = process.platform === 'win32' ? join(backend, '.venv', 'Scripts', 'python.exe') : join(backend, '.venv', 'bin', 'python')
const r = spawnSync(py, ['-m', 'pytest', '-q', ...process.argv.slice(2)], { cwd: backend, stdio: 'inherit' })
process.exit(r.status ?? 1)
