import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useEditor } from '@/store/editor'

export const STEPS = [
  { n: 1, label: 'Planificación', short: 'Plan' },
  { n: 2, label: 'Formato común', short: 'Formato' },
  { n: 3, label: 'Páginas', short: 'Páginas' },
  { n: 4, label: 'Soluciones y páginas extra', short: 'Extras' },
  { n: 5, label: 'Ficha del libro', short: 'Ficha' },
  { n: 6, label: 'Revisión y exportación', short: 'Exportar' }
]

export function Stepper({ step, onStep }: { step: number; onStep: (n: number) => void }) {
  const book = useEditor((s) => s.book)
  const done = (n: number) => {
    if (!book) return false
    if (n === 3) return book.pages.filter((p) => p.role === 'content').every((p) => p.status === 'confirmed') && book.pages.some((p) => p.role === 'content')
    if (n === 4) return book.pages.filter((p) => p.role !== 'content').every((p) => p.status === 'confirmed')
    if (n === 5) return book.status === 'complete' || book.status === 'exported'
    if (n === 6) return book.status === 'exported'
    return n < step || book.wizardStep > n
  }
  return (
    <nav aria-label="Pasos del editor" className="flex items-center gap-1">
      {STEPS.map((s, i) => {
        const active = s.n === step
        const isDone = !active && done(s.n)
        return (
          <div key={s.n} className="flex items-center">
            {i > 0 && <div className={cn('mx-1 h-px w-5', s.n <= step ? 'bg-primary/50' : 'bg-border')} />}
            <button
              onClick={() => onStep(s.n)}
              aria-current={active ? 'step' : undefined}
              aria-label={`Paso ${s.n}: ${s.label}`}
              title={s.label}
              data-testid={`step-${s.n}`}
              className={cn(
                'flex items-center gap-2 whitespace-nowrap rounded-full py-1 pl-1 pr-3 text-[13px] font-medium transition-colors',
                active ? 'bg-primary/10 text-primary' : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold transition-colors',
                  active ? 'bg-primary text-primary-foreground' : isDone ? 'bg-success/15 text-success' : 'bg-muted text-muted-foreground'
                )}
              >
                {isDone ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : s.n}
              </span>
              <span>{s.short}</span>
            </button>
          </div>
        )
      })}
    </nav>
  )
}
