import { useEffect, useRef, useState } from 'react'
import { Wand2, Sparkles } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label, Slider, Spinner, Switch, RadioGroup, RadioGroupItem } from '@/components/ui/primitives'
import { backendPost } from '@/lib/backendClient'
import { bookAssetUrl } from '@/render/assets'
import { cn } from '@/lib/utils'

export interface CleanupParams {
  threshold: number
  blockSize: number
  denoise: number
  minLineWidth: number
  closeGaps: number
  vectorize: boolean
}

interface Preview {
  preview: string
  width: number
  height: number
  originalWidth: number
  originalHeight: number
  inkRatio: number
}

const SLIDERS: { key: keyof Omit<CleanupParams, 'vectorize'>; label: string; min: number; max: number; step: number; hint: string }[] = [
  { key: 'threshold', label: 'Umbral', min: 0, max: 40, step: 1, hint: 'Más alto = menos gris se vuelve negro.' },
  { key: 'blockSize', label: 'Zona del umbral', min: 11, max: 101, step: 2, hint: 'Tamaño de la zona usada para decidir qué es línea.' },
  { key: 'denoise', label: 'Eliminar manchas', min: 0, max: 400, step: 10, hint: 'Borra puntos sueltos más pequeños que este tamaño.' },
  { key: 'minLineWidth', label: 'Grosor mínimo de línea', min: 1, max: 9, step: 1, hint: 'Engrosa las líneas finas.' },
  { key: 'closeGaps', label: 'Cerrar huecos', min: 0, max: 10, step: 1, hint: 'Une líneas cortadas para que las zonas se puedan colorear (engrosa un poco).' }
]

export function CleanupDialog({
  open,
  onOpenChange,
  bookId,
  file,
  initial,
  initialAI,
  onApply
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  bookId: string
  file: string
  initial: CleanupParams
  initialAI: boolean | null
  onApply: (params: CleanupParams, aiGenerated: boolean) => void
}) {
  const [params, setParams] = useState<CleanupParams>(initial)
  const [ai, setAi] = useState<boolean | null>(initialAI)
  const [preview, setPreview] = useState<Preview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abs = useRef<string | null>(null)

  useEffect(() => {
    if (open) {
      setParams(initial)
      setAi(initialAI)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || !file) return
    let alive = true
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      setBusy(true)
      setError(null)
      try {
        abs.current = abs.current ?? (await window.api.library.absPath(bookId, file))
        const r = await backendPost<Preview>('/coloring/cleanup', { path: abs.current, params, vectorize: false, full: false }, ctrl.signal)
        if (alive) setPreview(r)
      } catch (e: any) {
        if (alive && e?.name !== 'AbortError') setError(e?.message ?? String(e))
      } finally {
        if (alive) setBusy(false)
      }
    }, 280)
    return () => {
      alive = false
      clearTimeout(t)
      ctrl.abort()
    }
  }, [open, file, bookId, params.threshold, params.blockSize, params.denoise, params.minLineWidth, params.closeGaps]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="h-5 w-5 text-coloring" /> Limpiar la imagen importada
          </DialogTitle>
          <DialogDescription>Se convierte en línea negra pura, sin manchas, con las zonas cerradas para colorear y, opcionalmente, vectorizada.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-[1fr_1fr_280px] gap-4">
          <figure className="space-y-1.5">
            <figcaption className="text-xs font-medium text-muted-foreground">Antes</figcaption>
            <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border bg-white">
              <img src={bookAssetUrl(bookId, file)} alt="Original" className="max-h-full max-w-full object-contain" />
            </div>
          </figure>
          <figure className="space-y-1.5">
            <figcaption className="flex items-center gap-2 text-xs font-medium text-muted-foreground">Después {busy && <Spinner className="h-3 w-3" />}</figcaption>
            <div className="relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border bg-white" data-testid="cleanup-after">
              {preview && <img src={`data:image/png;base64,${preview.preview}`} alt="Resultado" className={cn('max-h-full max-w-full object-contain transition-opacity', busy && 'opacity-60')} />}
              {error && <p className="p-4 text-center text-sm text-destructive">{error}</p>}
            </div>
            {preview && (
              <p className="text-[11px] text-muted-foreground">
                {preview.originalWidth} × {preview.originalHeight} px · tinta {Math.round(preview.inkRatio * 100)} %
              </p>
            )}
          </figure>
          <div className="space-y-4">
            {SLIDERS.map((s) => (
              <div key={s.key} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <Label className="text-xs">{s.label}</Label>
                  <span className="tabular-nums text-muted-foreground">{params[s.key]}</span>
                </div>
                <Slider min={s.min} max={s.max} step={s.step} value={[params[s.key]]} onValueChange={([v]) => setParams({ ...params, [s.key]: v })} aria-label={s.label} />
                <p className="text-[10px] leading-tight text-muted-foreground">{s.hint}</p>
              </div>
            ))}
            <label className="flex items-center justify-between text-sm">
              Vectorizar (SVG)
              <Switch checked={params.vectorize} onCheckedChange={(v) => setParams({ ...params, vectorize: v })} />
            </label>
            <p className="text-[10px] leading-tight text-muted-foreground">Recomendado: líneas nítidas a cualquier tamaño. Sin vectorizar se usa la imagen limpia (requiere ≥ 300 ppp).</p>
          </div>
        </div>
        <div className={cn('rounded-lg border p-3', ai === null ? 'border-warning/60 bg-warning/5' : 'bg-muted/40')}>
          <div className="mb-2 flex items-center gap-2 text-sm font-medium">
            <Sparkles className="h-4 w-4 text-coloring" /> ¿Esta imagen está generada con IA? <span className="text-xs font-normal text-muted-foreground">(obligatorio)</span>
          </div>
          <RadioGroup className="flex gap-6" value={ai === null ? '' : ai ? 'yes' : 'no'} onValueChange={(v) => setAi(v === 'yes')}>
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="yes" data-testid="ai-yes" /> Sí, está generada con IA
            </label>
            <label className="flex items-center gap-2 text-sm">
              <RadioGroupItem value="no" data-testid="ai-no" /> No (es mía o tengo licencia)
            </label>
          </RadioGroup>
          {ai && <p className="mt-2 text-xs text-warning">El libro quedará marcado como «contiene IA» y la ficha y la exportación te recordarán declararlo en KDP.</p>}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={ai === null} onClick={() => onApply(params, !!ai)} data-testid="cleanup-apply">
            <Wand2 /> Aplicar y {params.vectorize ? 'vectorizar' : 'usar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
