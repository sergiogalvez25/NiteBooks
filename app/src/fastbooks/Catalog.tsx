import { useMemo, useState } from 'react'
import { Loader2, ShoppingBag, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge, Checkbox, Progress } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'
import { BOOK_TYPE_LABEL, type BookType } from '@/lib/model'
import { parseFastBook, type FastBookContext } from '@/lib/fastbook'
import { runFastBook } from './runner'
import indexRaw from '../../../resources/fastbooks/catalogo/index.json?raw'

/** Every catalogue file, bundled as text (resources/fastbooks/catalogo/<tipo>/<id>.json). */
const FILES = import.meta.glob('../../../resources/fastbooks/catalogo/*/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

export interface CatalogEntry {
  id: string
  type: BookType
  file: string
  title: string
  subtitle: string
  age: string
  template: string
  nota: string
}

const INDEX: CatalogEntry[] = JSON.parse(indexRaw)

export function catalogText(e: CatalogEntry): string {
  const key = Object.keys(FILES).find((k) => k.endsWith(`/catalogo/${e.file}`))
  return key ? FILES[key] : ''
}

export function Catalog({ ctx, onLoad, onDone }: { ctx: FastBookContext | null; onLoad: (text: string, label: string) => void; onDone: () => void }) {
  const [type, setType] = useState<BookType>('puzzles')
  const [picked, setPicked] = useState<string[]>([])
  const [batch, setBatch] = useState<{ i: number; n: number; title: string; pct: number } | null>(null)
  const list = useMemo(() => INDEX.filter((e) => e.type === type), [type])
  const palette = (tpl: string) => ctx?.templates.find((t) => t.id === `tpl-${tpl}`)?.format.palette ?? []

  const generate = async () => {
    if (!ctx) return
    const items = INDEX.filter((e) => picked.includes(e.id))
    const failed: string[] = []
    for (const [i, e] of items.entries()) {
      const r = parseFastBook(catalogText(e), ctx)
      if (!r.ok || !r.spec) {
        failed.push(e.title)
        continue
      }
      setBatch({ i: i + 1, n: items.length, title: e.title, pct: 0 })
      try {
        await runFastBook(r.spec, (p) => setBatch({ i: i + 1, n: items.length, title: e.title, pct: p.total ? (p.done / p.total) * 100 : 0 }))
      } catch {
        failed.push(e.title)
      }
    }
    setBatch(null)
    setPicked([])
    onDone()
    if (failed.length) toast.warning(`No se pudieron generar: ${failed.join(', ')}`)
    else toast.success(`${items.length} libro(s) generados. Están en tu biblioteca para revisarlos.`)
  }

  return (
    <div className="space-y-4" data-testid="fast-catalog">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-5 w-5 text-primary" />
          <h2 className="text-base font-semibold">Catálogo listo para vender</h2>
        </div>
        <div className="flex gap-1 rounded-lg bg-muted p-1">
          {(['puzzles', 'handwriting', 'coloring'] as BookType[]).map((t) => (
            <button key={t} onClick={() => setType(t)} className={cn('rounded-md px-3 py-1 text-sm font-medium', type === t ? 'bg-background shadow-sm' : 'text-muted-foreground')} data-testid={`catalog-tab-${t}`}>
              {BOOK_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          {picked.length > 0 && <span className="text-sm text-muted-foreground">{picked.length} seleccionado(s)</span>}
          <Button disabled={!picked.length || !!batch || !ctx} onClick={generate} data-testid="catalog-generate">
            {batch ? <Loader2 className="animate-spin" /> : <Zap />} Generar seleccionados
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        30 libros pensados para el mercado de KDP (10 por tipo): nicho claro, una sola franja de edad, plantilla y ficha completa (descripción, 7 palabras clave, etiquetas de Etsy y portada). Solo falta tu nombre de autor en la ficha.
      </p>
      {batch && (
        <div className="space-y-1.5 rounded-lg border bg-card p-3" data-testid="catalog-progress">
          <div className="text-sm">
            Libro {batch.i} de {batch.n}: <span className="font-medium">{batch.title}</span>
          </div>
          <Progress value={((batch.i - 1 + batch.pct / 100) / batch.n) * 100} />
        </div>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(330px,1fr))] gap-3">
        {list.map((e) => (
          <div key={e.id} className={cn('flex flex-col gap-2 rounded-xl border bg-card p-4 transition-colors', picked.includes(e.id) && 'border-primary')} data-testid={`catalog-${e.id}`}>
            <div className="flex items-start gap-3">
              <Checkbox
                checked={picked.includes(e.id)}
                onCheckedChange={(v) => setPicked(v ? [...picked, e.id] : picked.filter((x) => x !== e.id))}
                aria-label={`Seleccionar ${e.title}`}
                className="mt-0.5"
              />
              <div className="min-w-0 flex-1">
                <div className="font-semibold leading-tight">{e.title}</div>
                <div className="mt-0.5 text-xs text-muted-foreground">{e.subtitle}</div>
              </div>
              <div className="flex shrink-0 overflow-hidden rounded">
                {palette(e.template).map((c: string, i: number) => (
                  <span key={i} className="h-5 w-2.5" style={{ background: c }} />
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary">{e.age}</Badge>
              <Badge variant="outline">{ctx?.templates.find((t) => t.id === `tpl-${e.template}`)?.name ?? e.template}</Badge>
            </div>
            <p className="flex-1 text-xs leading-relaxed text-muted-foreground">{e.nota}</p>
            <Button variant="outline" size="sm" onClick={() => onLoad(catalogText(e), e.title)} data-testid={`catalog-load-${e.id}`}>
              Cargar para revisar
            </Button>
          </div>
        ))}
      </div>
    </div>
  )
}
