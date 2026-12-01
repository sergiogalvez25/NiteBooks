import { useEffect, useMemo, useState } from 'react'
import { Archive, ArchiveRestore, Loader2, ShoppingBag, Trash2, Zap } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge, Checkbox, Progress, Switch, Tooltip } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'
import { BOOK_TYPE_LABEL, type BookType } from '@/lib/model'
import { parseFastBook, type FastBookContext } from '@/lib/fastbook'
import type { CatalogItem } from '@/lib/fastbookCatalog'
import { runFastBook } from './runner'
import { useFastCatalog } from './catalogStore'
import indexRaw from '../../../resources/fastbooks/catalogo/index.json?raw'

/** Every bundled catalogue file, as text (resources/fastbooks/catalogo/<tipo>/<id>.json). */
const FILES = import.meta.glob('../../../resources/fastbooks/catalogo/*/*.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const BUILTIN: CatalogItem[] = (JSON.parse(indexRaw) as any[]).map((e) => ({
  id: e.id,
  type: e.type,
  title: e.title,
  subtitle: e.subtitle,
  age: e.age,
  template: e.template,
  nota: e.nota,
  text: FILES[Object.keys(FILES).find((k) => k.endsWith(`/catalogo/${e.file}`)) ?? ''] ?? ''
}))

export function Catalog({ ctx, onLoad, onDone }: { ctx: FastBookContext | null; onLoad: (text: string, label: string, id: string) => void; onDone: () => void }) {
  const store = useFastCatalog()
  const [type, setType] = useState<BookType>('puzzles')
  const [showArchived, setShowArchived] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [batch, setBatch] = useState<{ i: number; n: number; title: string; pct: number } | null>(null)

  useEffect(() => {
    if (!store.loaded) void store.load()
  }, [store])

  const all = useMemo(() => [...store.books, ...BUILTIN], [store.books])
  const archived = useMemo(() => new Set(store.archived), [store.archived])
  const ofType = all.filter((e) => e.type === type)
  const list = ofType.filter((e) => archived.has(e.id) === showArchived)
  const visibleCount = (t: BookType) => all.filter((e) => e.type === t && !archived.has(e.id)).length
  const palette = (tpl: string) => ctx?.templates.find((t) => t.id === `tpl-${tpl}`)?.format.palette ?? []

  const generate = async () => {
    if (!ctx) return
    const items = all.filter((e) => picked.includes(e.id))
    const failed: string[] = []
    const ok: string[] = []
    for (const [i, e] of items.entries()) {
      const r = parseFastBook(e.text, ctx)
      if (!r.ok || !r.spec) {
        failed.push(e.title)
        continue
      }
      setBatch({ i: i + 1, n: items.length, title: e.title, pct: 0 })
      try {
        await runFastBook(r.spec, (p) => setBatch({ i: i + 1, n: items.length, title: e.title, pct: p.total ? (p.done / p.total) * 100 : 0 }))
        ok.push(e.id)
      } catch {
        failed.push(e.title)
      }
    }
    // Generated books leave the catalogue (they can be restored from "Mostrar archivados").
    if (ok.length) await store.archive(ok)
    setBatch(null)
    setPicked([])
    onDone()
    if (failed.length) toast.warning(`No se pudieron generar: ${failed.join(', ')}`)
    else toast.success(`${ok.length} libro(s) generados y archivados del catálogo. Están en tu biblioteca para revisarlos.`)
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
            <button
              key={t}
              onClick={() => {
                setType(t)
                setPicked([])
              }}
              className={cn('rounded-md px-3 py-1 text-sm font-medium', type === t ? 'bg-background shadow-sm' : 'text-muted-foreground')}
              data-testid={`catalog-tab-${t}`}
            >
              {BOOK_TYPE_LABEL[t]} <span className="tabular-nums text-muted-foreground">({visibleCount(t)})</span>
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <Switch
            checked={showArchived}
            onCheckedChange={(v) => {
              setShowArchived(v)
              setPicked([])
            }}
            data-testid="catalog-show-archived"
          />
          Mostrar archivados ({ofType.filter((e) => archived.has(e.id)).length})
        </label>
        <div className="ml-auto flex items-center gap-2">
          {picked.length > 0 && <span className="text-sm text-muted-foreground">{picked.length} seleccionado(s)</span>}
          {!showArchived && (
            <Button variant="outline" disabled={!list.length || !!batch} onClick={() => setPicked(picked.length === list.length ? [] : list.map((e) => e.id))}>
              {picked.length === list.length && list.length ? 'Quitar selección' : 'Seleccionar todos'}
            </Button>
          )}
          {picked.length > 0 && !batch && (
            <Button
              variant="outline"
              onClick={async () => {
                await store.archive(picked)
                toast.success(`${picked.length} libro(s) archivados`)
                setPicked([])
              }}
              data-testid="catalog-archive-selected"
            >
              <Archive /> Archivar
            </Button>
          )}
          <Button disabled={!picked.length || !!batch || !ctx || showArchived} onClick={generate} data-testid="catalog-generate">
            {batch ? <Loader2 className="animate-spin" /> : <Zap />} Generar seleccionados
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Libros pensados para el mercado de KDP con su ficha completa. Al generarlos se archivan solos para que no vuelvan a salir; los encuentras en «Mostrar archivados». Con «Subir JSON» añades tus propios Fast Books al catálogo.
      </p>
      {batch && (
        <div className="space-y-1.5 rounded-lg border bg-card p-3" data-testid="catalog-progress">
          <div className="text-sm">
            Libro {batch.i} de {batch.n}: <span className="font-medium">{batch.title}</span>
          </div>
          <Progress value={((batch.i - 1 + batch.pct / 100) / batch.n) * 100} />
        </div>
      )}
      {list.length === 0 && (
        <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground" data-testid="catalog-empty">
          {showArchived ? 'No hay libros archivados de este tipo.' : 'No quedan libros de este tipo en el catálogo. Sube un JSON o mira los archivados.'}
        </p>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(330px,1fr))] gap-3">
        {list.map((e) => (
          <div key={e.id} className={cn('flex flex-col gap-2 rounded-xl border bg-card p-4 transition-colors', picked.includes(e.id) && 'border-primary', showArchived && 'opacity-80')} data-testid={`catalog-${e.id}`}>
            <div className="flex items-start gap-3">
              {!showArchived && (
                <Checkbox checked={picked.includes(e.id)} onCheckedChange={(v) => setPicked(v ? [...picked, e.id] : picked.filter((x) => x !== e.id))} aria-label={`Seleccionar ${e.title}`} className="mt-0.5" />
              )}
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
              {e.own && <Badge variant="success">Tuyo</Badge>}
              <Badge variant="secondary">{e.age}</Badge>
              {e.template && <Badge variant="outline">{ctx?.templates.find((t) => t.id === `tpl-${e.template}`)?.name ?? e.template}</Badge>}
            </div>
            <p className="flex-1 text-xs leading-relaxed text-muted-foreground">{e.nota}</p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="flex-1" onClick={() => onLoad(e.text, e.title, e.id)} data-testid={`catalog-load-${e.id}`}>
                Cargar para revisar
              </Button>
              {showArchived ? (
                <Tooltip content="Volver a mostrarlo en el catálogo">
                  <Button variant="outline" size="sm" onClick={() => void store.restore(e.id)} data-testid={`catalog-restore-${e.id}`}>
                    <ArchiveRestore /> Restaurar
                  </Button>
                </Tooltip>
              ) : (
                <Tooltip content="Archivar: deja de salir en el catálogo">
                  <Button variant="outline" size="icon-sm" onClick={() => void store.archive([e.id])} aria-label={`Archivar ${e.title}`} data-testid={`catalog-archive-${e.id}`}>
                    <Archive />
                  </Button>
                </Tooltip>
              )}
              {e.own && (
                <Tooltip content="Eliminar del catálogo (no borra libros ya generados)">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Eliminar ${e.title}`}
                    onClick={async () => {
                      await store.removeBook(e.id)
                      toast.success(`«${e.title}» eliminado del catálogo`)
                    }}
                  >
                    <Trash2 className="text-destructive" />
                  </Button>
                </Tooltip>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
