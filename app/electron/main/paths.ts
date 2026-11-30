import { app } from 'electron'
import { join } from 'node:path'
import { existsSync } from 'node:fs'

/** Root of the repository in development (contains app/, backend/, resources/). */
export function repoRoot(): string {
  return join(app.getAppPath(), '..')
}

/** Directory with the default resources bundled with the app. */
export function bundledResourcesDir(): string {
  if (app.isPackaged) return join(process.resourcesPath, 'resources')
  return join(repoRoot(), 'resources')
}

/** Directory of the Python backend sources (dev) or the frozen backend (packaged). */
export function backendDir(): string {
  if (app.isPackaged) return join(process.resourcesPath, 'backend')
  return join(repoRoot(), 'backend')
}

export function frozenBackendExe(): string | null {
  const exe = join(backendDir(), 'estudio-backend', 'estudio-backend.exe')
  return existsSync(exe) ? exe : null
}

export function defaultVenvPython(): string {
  const dir = backendDir()
  return process.platform === 'win32' ? join(dir, '.venv', 'Scripts', 'python.exe') : join(dir, '.venv', 'bin', 'python')
}

/** Folder for settings.json. Overridable for tests. */
export function userDataDir(): string {
  return process.env.ESTUDIO_USER_DATA || app.getPath('userData')
}

export function defaultLibraryDir(): string {
  return process.env.ESTUDIO_LIBRARY_DIR || join(app.getPath('documents'), 'EstudioLibros')
}
