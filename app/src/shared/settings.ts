export type ThemeMode = 'light' | 'dark' | 'system'
export type Units = 'mm' | 'in'

export interface AppSettings {
  libraryDir: string
  pythonPath: string
  theme: ThemeMode
  units: Units
  aiProvider: 'disabled'
}

export const DEFAULT_SETTINGS: Omit<AppSettings, 'libraryDir'> = {
  pythonPath: '',
  theme: 'system',
  units: 'mm',
  aiProvider: 'disabled'
}

export type BackendState = 'starting' | 'ready' | 'down' | 'error'

export interface BackendStatus {
  state: BackendState
  port: number | null
  message?: string
  attempts: number
}
