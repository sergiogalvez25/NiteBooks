// Builds the Windows installer: freezes the Python backend with PyInstaller,
// then builds the Electron app and packages it with electron-builder.
import { execSync } from 'node:child_process'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const backend = join(root, 'backend')
const py = process.platform === 'win32' ? join(backend, '.venv', 'Scripts', 'python.exe') : join(backend, '.venv', 'bin', 'python')
const run = (cmd, cwd) => {
  console.log(`\n> ${cmd}`)
  execSync(cmd, { cwd, stdio: 'inherit' })
}

run(`"${py}" -m pip install "pyinstaller>=6,<7"`, backend)
run(`"${py}" freeze.py`, backend)
run('npm run dist', join(root, 'app'))
console.log('\nInstalador listo en app\\dist\\')
