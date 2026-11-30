import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Circle, CircleDot, LayoutGrid, List, Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { generatePage, needsGeneration } from './actions'
import { useEditor } from '@/store/editor'
import { cn } from '@/lib/utils'
import { pageTitle } from '@/lib/plan'
import { PAGE_STATUS_LABEL, type Page } from '@/lib/model'
import { Progress, Tooltip } from '@/components/ui/primitives'
import { PageThumb } from './PageThumb'

function StatusIcon({ page, busy }: { page: Page; busy?: boolean }) {
  if (busy) return <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
  if (page.status === 'confirmed') return <CheckCircle2 className="h-3.5 w-3.5 text-success" />
  if (page.status === 'generated') return <CircleDot className="h-3.5 w-3.5 text-primary" />
  return <Circle className="h-3.5 w-3.5 text-muted-foreground/60" />
}

export function PageList({ pages }: { pages: Page[] }) {
  const book = useEditor((s) => s.book)!
  const pageId = useEditor((s) => s.pageId)
  const busy = useEditor((s) => s.busy)
  const setPage = useEditor((s) => s.setPage)
  const [view, setView] = useState<'thumbs' | 'list'>('thumbs')
  const activeRef = useRef<HTMLButtonElement>(null)
  const cancelRef = useRef(false)
  const [bulk, setBulk] = useState<{ done: number; total: number } | null>(null)
  const confirmed = pages.filter((p) => p.status === 'confirmed').length
  const pendingGen = pages.filter((p) => needsGeneration(p) && !p.generated)

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' })
  }, [pageId])

  return (
    <div className="flex h-full flex-col border-r bg-muted/20">
      <div className="space-y-2 border-b p-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Páginas</span>
          <div className="flex gap-0.5">
            <Tooltip content="Miniaturas">
              <button className={cn('rounded p-1', view === 'thumbs' ? 'bg-accent' : 'text-muted-foreground')} onClick={() => setView('thumbs')} aria-label="Ver miniaturas">
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
            <Tooltip content="Lista">
              <button className={cn('rounded p-1', view === 'list' ? 'bg-accent' : 'text-muted-foreground')} onClick={() => setView('list')} aria-label="Ver lista">
                <List className="h-3.5 w-3.5" />
              </button>
            </Tooltip>
          </div>
        </div>
        <Progress value={pages.length ? (confirmed / pages.length) * 100 : 0} barClassName="bg-success" />
        <div className="text-[11px] tabular-nums text-muted-foreground" data-testid="pages-progress">
          {confirmed} de {pages.length} confirmadas
        </div>
        {pendingGen.length > 0 && (
          <Button
            size="sm"
            variant={bulk ? 'outline' : 'secondary'}
            className="w-full"
            data-testid="generate-all"
            onClick={async () => {
              if (bulk) {
                cancelRef.current = true
                return
              }
              cancelRef.current = false
              const ids = pendingGen.map((p) => p.id)
              setBulk({ done: 0, total: ids.length })
              for (let i = 0; i < ids.length; i++) {
                if (cancelRef.current) break
                setPage(ids[i])
                await generatePage(ids[i])
                setBulk({ done: i + 1, total: ids.length })
              }
              setBulk(null)
            }}
          >
            {bulk ? (
              <>
                <Loader2 className="animate-spin" /> {bulk.done}/{bulk.total} · Detener
              </>
            ) : (
              <>
                <Sparkles /> Generar pendientes ({pendingGen.length})
              </>
            )}
          </Button>
        )}
      </div>
      <div className={cn('min-h-0 flex-1 overflow-y-auto p-2', view === 'thumbs' ? 'grid grid-cols-2 content-start gap-2' : 'space-y-0.5')} role="listbox" aria-label="Lista de páginas">
        {pages.length === 0 && <p className="col-span-2 p-4 text-center text-xs text-muted-foreground">No hay páginas en este paso.</p>}
        {pages.map((p) => {
          const active = p.id === pageId
          return (
            <button
              key={p.id}
              ref={active ? activeRef : undefined}
              role="option"
              aria-selected={active}
              data-testid="page-item"
              data-status={p.status}
              onClick={() => setPage(p.id)}
              style={{ contentVisibility: 'auto', containIntrinsicSize: view === 'thumbs' ? '120px 170px' : '36px' }}
              className={cn(
                'group w-full rounded-lg text-left transition-colors',
                view === 'thumbs' ? 'p-1.5' : 'flex items-center gap-2 px-2 py-1.5',
                active ? 'bg-primary/10 ring-2 ring-primary' : 'hover:bg-accent'
              )}
            >
              {view === 'thumbs' ? (
                <>
                  <div className="overflow-hidden rounded border bg-white shadow-sm">
                    <PageThumb book={book} page={p} width={104} total={book.pages.length} format={book.format} />
                  </div>
                  <div className="mt-1 flex items-center gap-1 px-0.5">
                    <StatusIcon page={p} busy={!!busy[p.id]} />
                    <span className="text-[10px] tabular-nums text-muted-foreground">{p.index}</span>
                    <span className="truncate text-[10px] font-medium" title={pageTitle(p, book.type)}>
                      {pageTitle(p, book.type) || 'Dibujo'}
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <StatusIcon page={p} busy={!!busy[p.id]} />
                  <span className="w-6 text-[11px] tabular-nums text-muted-foreground">{p.index}</span>
                  <span className="flex-1 truncate text-xs font-medium">{pageTitle(p, book.type) || 'Dibujo'}</span>
                  <span className="text-[10px] text-muted-foreground">{PAGE_STATUS_LABEL[p.status]}</span>
                </>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
