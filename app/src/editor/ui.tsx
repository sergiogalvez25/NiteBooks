import { useEffect, useState, type ReactNode } from 'react'
import { Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Label } from '@/components/ui/primitives'
import { useApp } from '@/store/app'
import { fromPt, toPt, unitStep } from '@/lib/units'

export function Panel({ title, description, children, className, actions }: { title: ReactNode; description?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn('rounded-xl border bg-card p-5 shadow-sm', className)}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold">{title}</h3>
          {description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  )
}

/** Integer/decimal input with +/- buttons. Commits on blur/enter, clamped. */
export function NumberField({
  value,
  onChange,
  min = -Infinity,
  max = Infinity,
  step = 1,
  className,
  ariaLabel,
  suffix,
  decimals = 0,
  testId
}: {
  value: number
  onChange: (v: number) => void
  min?: number
  max?: number
  step?: number
  className?: string
  ariaLabel?: string
  suffix?: string
  decimals?: number
  testId?: string
}) {
  const [text, setText] = useState(String(round(value, decimals)))
  useEffect(() => setText(String(round(value, decimals))), [value, decimals])
  const commit = (raw: string) => {
    const n = parseFloat(raw.replace(',', '.'))
    if (Number.isNaN(n)) return setText(String(round(value, decimals)))
    const c = Math.min(max, Math.max(min, n))
    setText(String(round(c, decimals)))
    if (c !== value) onChange(c)
  }
  return (
    <div className={cn('flex h-9 items-center rounded-md border border-input bg-background shadow-sm focus-within:ring-2 focus-within:ring-ring', className)}>
      <button type="button" tabIndex={-1} className="flex h-full w-8 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40" onClick={() => commit(String(value - step))} disabled={value <= min} aria-label="Disminuir">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <input
        className="h-full w-full min-w-0 bg-transparent text-center text-sm tabular-nums outline-none"
        value={text}
        aria-label={ariaLabel}
        data-testid={testId}
        inputMode="decimal"
        onChange={(e) => setText(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit((e.target as HTMLInputElement).value)
          if (e.key === 'ArrowUp') {
            e.preventDefault()
            commit(String(value + step))
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            commit(String(value - step))
          }
        }}
      />
      {suffix && <span className="pr-1 text-xs text-muted-foreground">{suffix}</span>}
      <button type="button" tabIndex={-1} className="flex h-full w-8 items-center justify-center text-muted-foreground hover:text-foreground disabled:opacity-40" onClick={() => commit(String(value + step))} disabled={value >= max} aria-label="Aumentar">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  )
}

function round(v: number, d: number): number {
  const f = Math.pow(10, d)
  return Math.round(v * f) / f
}

/** Length input shown in the user's units, stored in pt. */
export function LengthField({ valuePt, onChange, minPt = 0, maxPt = 10000, ariaLabel, testId }: { valuePt: number; onChange: (pt: number) => void; minPt?: number; maxPt?: number; ariaLabel?: string; testId?: string }) {
  const units = useApp((s) => s.settings?.units ?? 'mm')
  return (
    <NumberField
      value={fromPt(valuePt, units)}
      min={fromPt(minPt, units)}
      max={fromPt(maxPt, units)}
      step={unitStep(units)}
      decimals={units === 'mm' ? 1 : 3}
      suffix={units}
      ariaLabel={ariaLabel}
      testId={testId}
      onChange={(v) => onChange(Math.max(minPt, toPt(v, units)))}
    />
  )
}

export function FieldRow({ label, children, hint }: { label: ReactNode; children: ReactNode; hint?: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(110px,38%)_minmax(0,1fr)] items-center gap-3">
      <Label className="leading-snug">{label}</Label>
      <div className="min-w-0">
        {children}
        {hint && <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p>}
      </div>
    </div>
  )
}

export function Segmented<T extends string>({ value, onChange, options, className, testId }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string; testId?: string }) {
  return (
    <div className={cn('inline-flex w-full rounded-lg bg-muted p-1', className)} role="radiogroup" data-testid={testId}>
      {options.map((o) => (
        <button
          key={o.value}
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            'flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-all',
            value === o.value ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
