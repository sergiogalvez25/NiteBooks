import { spawn, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { existsSync } from 'node:fs'
import { backendDir, defaultVenvPython, frozenBackendExe } from './paths'
import { getSettings } from './settings'
import type { BackendStatus } from '../../src/shared/settings'

type Listener = (s: BackendStatus) => void

const MAX_AUTO_RETRIES = 5

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer()
    srv.unref()
    srv.on('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address()
      const port = typeof addr === 'object' && addr ? addr.port : 0
      srv.close(() => resolve(port))
    })
  })
}

async function waitHealthy(port: number, timeoutMs: number, isAlive: () => boolean): Promise<boolean> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    if (!isAlive()) return false
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`)
      if (r.ok) return true
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  return false
}

export class BackendManager {
  private proc: ChildProcess | null = null
  private listeners = new Set<Listener>()
  private stopping = false
  private retryTimer: NodeJS.Timeout | null = null
  status: BackendStatus = { state: 'starting', port: null, attempts: 0 }
  lastStderr = ''

  onStatus(l: Listener): () => void {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  private emit(patch: Partial<BackendStatus>) {
    this.status = { ...this.status, ...patch }
    for (const l of this.listeners) l(this.status)
  }

  private command(): { cmd: string; args: string[]; cwd: string } | null {
    const frozen = frozenBackendExe()
    const custom = getSettings().pythonPath || process.env.ESTUDIO_PYTHON || ''
    if (custom) return { cmd: custom, args: ['-m', 'app'], cwd: backendDir() }
    if (frozen) return { cmd: frozen, args: [], cwd: backendDir() }
    const venv = defaultVenvPython()
    if (existsSync(venv)) return { cmd: venv, args: ['-m', 'app'], cwd: backendDir() }
    return null
  }

  async start(): Promise<void> {
    this.stopping = false
    if (this.retryTimer) clearTimeout(this.retryTimer)
    const c = this.command()
    if (!c) {
      this.emit({
        state: 'error',
        port: null,
        message: 'No se encontró Python. Ejecuta "npm run setup" o indica la ruta de Python en Ajustes.'
      })
      return
    }
    const port = await freePort()
    this.emit({ state: 'starting', port: null, message: undefined, attempts: this.status.attempts + 1 })
    this.lastStderr = ''
    const proc = spawn(c.cmd, [...c.args, '--port', String(port)], {
      cwd: c.cwd,
      windowsHide: true,
      env: { ...process.env, PYTHONUNBUFFERED: '1', PYTHONIOENCODING: 'utf-8' }
    })
    this.proc = proc
    proc.stderr?.on('data', (d) => {
      this.lastStderr = (this.lastStderr + d.toString()).slice(-4000)
    })
    proc.stdout?.on('data', () => {})
    let alive = true
    proc.on('error', (err) => {
      alive = false
      this.emit({ state: 'error', port: null, message: `No se pudo lanzar Python: ${err.message}` })
    })
    proc.on('exit', (code) => {
      alive = false
      if (this.proc !== proc) return
      this.proc = null
      if (this.stopping) return
      const retriable = this.status.attempts < MAX_AUTO_RETRIES
      this.emit({
        state: retriable ? 'down' : 'error',
        port: null,
        message: `El motor de generación se detuvo (código ${code}). ${retriable ? 'Reintentando…' : 'Pulsa "Reintentar".'}`
      })
      if (retriable) this.retryTimer = setTimeout(() => void this.start(), 1500)
    })
    const ok = await waitHealthy(port, 45000, () => alive)
    if (ok && this.proc === proc) {
      this.emit({ state: 'ready', port, message: undefined, attempts: 0 })
    } else if (alive && this.proc === proc) {
      this.emit({ state: 'error', port: null, message: 'El motor de generación no responde.' })
      proc.kill()
    }
  }

  async restart(): Promise<void> {
    this.stop()
    this.status.attempts = 0
    await this.start()
  }

  stop(): void {
    this.stopping = true
    if (this.retryTimer) clearTimeout(this.retryTimer)
    if (this.proc) {
      const p = this.proc
      this.proc = null
      try {
        if (process.platform === 'win32' && p.pid) {
          spawn('taskkill', ['/pid', String(p.pid), '/T', '/F'], { windowsHide: true })
        } else p.kill()
      } catch {
        /* ignore */
      }
    }
  }
}

export const backend = new BackendManager()
