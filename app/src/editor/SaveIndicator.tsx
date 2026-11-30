import { Check, CloudOff, Loader2, Circle } from 'lucide-react'
import { useEditor } from '@/store/editor'
import { cn } from '@/lib/utils'

export function SaveIndicator() {
  const s = useEditor((st) => st.saveState)
  const map = {
    saved: { icon: Check, label: 'Guardado', cls: 'text-muted-foreground' },
    saving: { icon: Loader2, label: 'Guardando…', cls: 'text-muted-foreground' },
    dirty: { icon: Circle, label: 'Cambios sin guardar', cls: 'text-warning' },
    error: { icon: CloudOff, label: 'Error al guardar', cls: 'text-destructive' }
  }[s]
  return (
    <div className={cn('flex items-center gap-1.5 text-xs font-medium', map.cls)} data-testid="save-indicator" data-state={s} aria-live="polite">
      <map.icon className={cn('h-3.5 w-3.5', s === 'saving' && 'animate-spin', s === 'dirty' && 'h-2 w-2 fill-current')} />
      {map.label}
    </div>
  )
}
