import { join } from 'node:path'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { userDataDir, defaultLibraryDir } from './paths'
import { DEFAULT_SETTINGS, type AppSettings } from '../../src/shared/settings'

let cache: AppSettings | null = null

function file(): string {
  return join(userDataDir(), 'settings.json')
}

export function getSettings(): AppSettings {
  if (cache) return cache
  let stored: Partial<AppSettings> = {}
  try {
    if (existsSync(file())) stored = JSON.parse(readFileSync(file(), 'utf-8'))
  } catch {
    stored = {}
  }
  cache = { ...DEFAULT_SETTINGS, libraryDir: defaultLibraryDir(), ...stored }
  // Tests pin the library folder through the environment.
  if (process.env.ESTUDIO_LIBRARY_DIR) cache.libraryDir = process.env.ESTUDIO_LIBRARY_DIR
  return cache
}

export function updateSettings(patch: Partial<AppSettings>): AppSettings {
  const next = { ...getSettings(), ...patch, aiProvider: 'disabled' as const }
  mkdirSync(userDataDir(), { recursive: true })
  writeFileSync(file(), JSON.stringify(next, null, 2), 'utf-8')
  cache = next
  return next
}
