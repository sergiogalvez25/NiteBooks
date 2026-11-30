// Installs Node dependencies for the app and creates the Python venv for the backend.
// Works on Windows (PowerShell / cmd) and POSIX shells.
import { execSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const isWin = process.platform === 'win32'
const run = (cmd, cwd = root) => {
  console.log(`\n> ${cmd}`)
  execSync(cmd, { cwd, stdio: 'inherit' })
}

run('npm install --no-audit --no-fund', join(root, 'app'))

const backend = join(root, 'backend')
const venvPython = isWin ? join(backend, '.venv', 'Scripts', 'python.exe') : join(backend, '.venv', 'bin', 'python')
if (!existsSync(venvPython)) {
  const sysPython = process.env.PYTHON || (isWin ? 'python' : 'python3')
  run(`${sysPython} -m venv .venv`, backend)
}
run(`"${venvPython}" -m pip install --upgrade pip`, backend)
run(`"${venvPython}" -m pip install -r requirements-dev.txt`, backend)
console.log('\nListo. Arranca la app con: npm run dev')
