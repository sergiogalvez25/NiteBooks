import { AlertTriangle, RotateCw } from 'lucide-react'
import { useApp } from '@/store/app'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import { Spinner } from './ui/primitives'

const LABEL = {
  starting: 'Iniciando motor…',
  ready: 'Motor de generación listo',
  down: 'Motor reiniciándose…',
  error: 'Motor no disponible'
} as const

export function BackendDot() {
  const s = useApp((st) => st.backend)
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground" data-testid="backend-status" data-state={s.state}>
      <span
        className={cn(
          'h-2 w-2 rounded-full',
          s.state === 'ready' && 'bg-success',
          (s.state === 'starting' || s.state === 'down') && 'animate-pulse bg-warning',
          s.state === 'error' && 'bg-destructive'
        )}
      />
      {LABEL[s.state]}
    </div>
  )
}

export function BackendBanner() {
  const s = useApp((st) => st.backend)
  if (s.state === 'ready' || s.state === 'starting') return null
  return (
    <div
      role="alert"
      className={cn(
        'flex items-center gap-3 border-b px-6 py-2.5 text-sm animate-fade-in',
        s.state === 'error' ? 'bg-destructive/10 text-destructive' : 'bg-warning/10 text-warning'
      )}
    >
      {s.state === 'down' ? <Spinner /> : <AlertTriangle className="h-4 w-4" />}
      <span className="flex-1">{s.message ?? LABEL[s.state]}</span>
      {s.state === 'error' && (
        <Button size="sm" variant="outline" onClick={() => window.api.backend.restart()}>
          <RotateCw /> Reintentar
        </Button>
      )}
    </div>
  )
}
