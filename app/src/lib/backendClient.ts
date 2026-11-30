import { useApp } from '@/store/app'

export class BackendError extends Error {
  constructor(
    message: string,
    public status?: number
  ) {
    super(message)
  }
}

async function waitForPort(timeoutMs = 30000): Promise<number> {
  const start = Date.now()
  while (Date.now() - start < timeoutMs) {
    const s = useApp.getState().backend
    if (s.state === 'ready' && s.port) return s.port
    if (s.state === 'error') throw new BackendError(s.message || 'El motor de generación no está disponible.')
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new BackendError('El motor de generación no responde.')
}

/** POST JSON to the local Python backend. */
export async function backendPost<T = any>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const port = await waitForPort()
  let res: Response
  try {
    res = await fetch(`http://127.0.0.1:${port}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal
    })
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e
    throw new BackendError('No se pudo contactar con el motor de generación.')
  }
  if (!res.ok) {
    let msg = `Error ${res.status}`
    try {
      const j = await res.json()
      msg = typeof j.detail === 'string' ? j.detail : Array.isArray(j.detail) ? j.detail.map((d: any) => d.msg).join('; ') : msg
    } catch {
      /* keep default */
    }
    throw new BackendError(msg, res.status)
  }
  return (await res.json()) as T
}

export async function backendGet<T = any>(path: string): Promise<T> {
  const port = await waitForPort()
  const res = await fetch(`http://127.0.0.1:${port}${path}`)
  if (!res.ok) throw new BackendError(`Error ${res.status}`, res.status)
  return (await res.json()) as T
}
