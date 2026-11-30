import { useMemo, useState } from 'react'
import { ArrowRight, AlertTriangle, Info, XCircle, GripVertical, CheckCircle2 } from 'lucide-react'
import { DndContext, closestCenter, PointerSensor, KeyboardSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove, sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useEditor } from '@/store/editor'
import { useApp } from '@/store/app'
import { Button } from '@/components/ui/button'
import { Checkbox, Label, Switch } from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/ui/dialog'
import { Select } from '@/components/ui/select'
import { contentKindsFor, KINDS } from '@/lib/kinds'
import { droppedGeneratedPages, planWarnings, pageTitle } from '@/lib/plan'
import { EXTRA_OPTION_LABEL, type ContentKind, type ExtraPageOption, type Page, type Plan } from '@/lib/model'
import { gutterMinIn, inToPt } from '@/lib/kdpSpecs'
import { formatLength } from '@/lib/units'
import { cn } from '@/lib/utils'
import { NumberField, Panel, Segmented } from '../ui'

const PER_PAGE: Partial<Record<ContentKind, number[]>> = {
  sudoku: [1, 2, 4, 6],
  maze: [1, 2, 4],
  kakuro: [1, 2, 4],
  wordsearch: [1, 2]
}

function SortableRow({ page }: { page: Page }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: page.id })
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn('flex items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-sm', isDragging && 'z-10 shadow-lg')}
    >
      <button className="cursor-grab text-muted-foreground active:cursor-grabbing" {...attributes} {...listeners} aria-label={`Mover ${pageTitle(page)}`}>
        <GripVertical className="h-4 w-4" />
      </button>
      <span className="truncate">{pageTitle(page)}</span>
    </li>
  )
}

export function PlanStep({ onNext }: { onNext: () => void }) {
  const book = useEditor((s) => s.book)!
  const { applyPlan, setPages } = useEditor()
  const units = useApp((s) => s.settings?.units ?? 'mm')
  const [pendingPlan, setPendingPlan] = useState<Plan | null>(null)
  const plan = book.plan
  const kinds = contentKindsFor(book.type)
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }))

  const change = (patch: Partial<Plan>) => {
    const next = { ...plan, ...patch }
    if (droppedGeneratedPages(book, next).length > 0) setPendingPlan(next)
    else applyPlan(next)
  }

  const setCount = (kind: ContentKind, count: number, perPage?: number) => {
    const items = plan.items.filter((i) => i.kind !== kind)
    const old = plan.items.find((i) => i.kind === kind)
    const item = { kind, count, perPage: perPage ?? old?.perPage ?? 1 }
    // Keep the original order of kinds as listed in the plan.
    const ordered = kinds.map((k) => (k === kind ? item : items.find((i) => i.kind === k))).filter((i): i is NonNullable<typeof i> => !!i && i.count > 0)
    change({ items: ordered })
  }

  const toggleExtra = (x: ExtraPageOption, on: boolean) => change({ extraPages: on ? [...plan.extraPages, x] : plan.extraPages.filter((e) => e !== x) })

  const total = book.pages.length
  const breakdown = useMemo(
    () => ({
      content: book.pages.filter((p) => p.role === 'content').length,
      solution: book.pages.filter((p) => p.role === 'solution').length,
      extra: book.pages.filter((p) => p.role === 'extra').length
    }),
    [book.pages]
  )
  const warnings = planWarnings(total, book.type)
  const contentPages = book.pages.filter((p) => p.role === 'content')

  const onDragEnd = (e: DragEndEvent) => {
    if (!e.over || e.active.id === e.over.id) return
    const ids = contentPages.map((p) => p.id)
    const from = ids.indexOf(String(e.active.id))
    const to = ids.indexOf(String(e.over.id))
    const reordered = arrayMove(contentPages, from, to)
    let k = 0
    setPages(book.pages.map((p) => (p.role === 'content' ? reordered[k++] : p)))
    applyPlan({ ...useEditor.getState().book!.plan })
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto grid max-w-[1200px] grid-cols-[1fr_340px] gap-6 px-8 py-8">
        <div className="space-y-5">
          <Panel title="Contenido del libro" description="Cuántas páginas de cada tipo quieres. Puedes cambiarlo más adelante sin perder lo ya generado.">
            <div className="divide-y">
              {kinds.map((k) => {
                const item = plan.items.find((i) => i.kind === k)
                const perPageOpts = PER_PAGE[k]
                return (
                  <div key={k} className="flex items-center gap-4 py-2.5" data-testid={`plan-row-${k}`}>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium">{KINDS[k].plural}</div>
                      {book.type === 'puzzles' && <div className="text-xs text-muted-foreground">{item?.count ? `${Math.ceil(item.count / (item.perPage || 1))} páginas` : 'No incluido'}</div>}
                    </div>
                    {perPageOpts && (
                      <Select
                        className="w-36"
                        ariaLabel={`${KINDS[k].label} por página`}
                        value={String(item?.perPage ?? 1)}
                        onValueChange={(v) => setCount(k, item?.count ?? 0, Number(v))}
                        options={perPageOpts.map((n) => ({ value: String(n), label: n === 1 ? '1 por página' : `${n} por página` }))}
                        disabled={!item?.count}
                      />
                    )}
                    <NumberField className="w-32" value={item?.count ?? 0} min={0} max={600} onChange={(v) => setCount(k, v)} ariaLabel={`Número de ${KINDS[k].plural}`} testId={`plan-count-${k}`} />
                  </div>
                )
              })}
            </div>
          </Panel>

          {book.type === 'puzzles' && (
            <Panel title="Orden y soluciones">
              <div className="space-y-5">
                <div className="space-y-2">
                  <Label>Orden de las páginas</Label>
                  <Segmented
                    value={plan.orderMode}
                    onChange={(v) => change({ orderMode: v })}
                    options={[
                      { value: 'blocks', label: 'Por bloques' },
                      { value: 'interleaved', label: 'Intercalado' },
                      { value: 'manual', label: 'Manual' }
                    ]}
                    testId="plan-order"
                  />
                  {plan.orderMode === 'manual' && (
                    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                      <SortableContext items={contentPages.map((p) => p.id)} strategy={verticalListSortingStrategy}>
                        <ul className="mt-3 max-h-72 space-y-1 overflow-y-auto rounded-lg bg-muted/50 p-2">
                          {contentPages.map((p) => (
                            <SortableRow key={p.id} page={p} />
                          ))}
                        </ul>
                      </SortableContext>
                    </DndContext>
                  )}
                </div>
                <div className="space-y-2">
                  <Label>Soluciones</Label>
                  <Segmented
                    value={plan.solutionsMode}
                    onChange={(v) => change({ solutionsMode: v })}
                    options={[
                      { value: 'end', label: 'Al final' },
                      { value: 'after_each_block', label: 'Tras cada bloque' },
                      { value: 'none', label: 'Sin soluciones' }
                    ]}
                    testId="plan-solutions"
                  />
                </div>
                {plan.solutionsMode !== 'none' && (
                  <div className="flex items-center justify-between">
                    <Label>Soluciones por página</Label>
                    <NumberField className="w-32" value={plan.solutionsPerPage} min={1} max={12} onChange={(v) => change({ solutionsPerPage: v })} ariaLabel="Soluciones por página" />
                  </div>
                )}
              </div>
            </Panel>
          )}

          {book.type === 'coloring' && (
            <Panel title="Impresión" description="Imprimir a una cara evita que la tinta de un dibujo traspase al siguiente.">
              <div className="space-y-4">
                <label className="flex items-center justify-between">
                  <span className="text-sm font-medium">Imprimir a una cara (reverso en blanco tras cada dibujo)</span>
                  <Switch checked={plan.singleSided} onCheckedChange={(v) => change({ singleSided: v })} data-testid="plan-single-sided" />
                </label>
                {plan.singleSided && (
                  <Segmented
                    value={plan.backStyle}
                    onChange={(v) => change({ backStyle: v })}
                    options={[
                      { value: 'blank', label: 'Reverso en blanco' },
                      { value: 'soft_pattern', label: 'Patrón suave' }
                    ]}
                  />
                )}
              </div>
            </Panel>
          )}

          <Panel title="Páginas extra" description="Se añaden y maquetan automáticamente; podrás editarlas en el paso 4.">
            <div className="grid grid-cols-2 gap-3">
              {(Object.keys(EXTRA_OPTION_LABEL) as ExtraPageOption[]).map((x) => (
                <label key={x} className="flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors hover:bg-accent/50">
                  <Checkbox checked={plan.extraPages.includes(x)} onCheckedChange={(v) => toggleExtra(x, v === true)} data-testid={`plan-extra-${x}`} />
                  {EXTRA_OPTION_LABEL[x]}
                </label>
              ))}
            </div>
          </Panel>
        </div>

        <aside className="space-y-4">
          <div className="sticky top-8 space-y-4">
            <div className="rounded-xl border bg-card p-5 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Total de páginas</div>
              <div className="mt-1 text-5xl font-semibold tabular-nums tracking-tight" data-testid="page-total">
                {total}
              </div>
              <dl className="mt-4 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Contenido</dt>
                  <dd className="tabular-nums">{breakdown.content}</dd>
                </div>
                {book.type === 'puzzles' && (
                  <div className="flex justify-between">
                    <dt className="text-muted-foreground">Soluciones</dt>
                    <dd className="tabular-nums">{breakdown.solution}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Extras{book.type === 'coloring' && plan.singleSided ? ' y reversos' : ''}</dt>
                  <dd className="tabular-nums">{breakdown.extra}</dd>
                </div>
                <div className="flex justify-between border-t pt-2">
                  <dt className="text-muted-foreground">Medianil mínimo</dt>
                  <dd className="tabular-nums">{formatLength(inToPt(gutterMinIn(total)), units)}</dd>
                </div>
              </dl>
            </div>
            <ul className="space-y-2" data-testid="plan-warnings">
              {warnings.map((w) => (
                <li
                  key={w.message}
                  className={cn(
                    'flex gap-2.5 rounded-lg px-3 py-2.5 text-xs leading-relaxed',
                    w.level === 'error' && 'bg-destructive/10 text-destructive',
                    w.level === 'warning' && 'bg-warning/10 text-warning',
                    w.level === 'info' && 'bg-muted text-muted-foreground'
                  )}
                >
                  {w.level === 'error' ? <XCircle className="h-4 w-4 shrink-0" /> : w.level === 'warning' ? <AlertTriangle className="h-4 w-4 shrink-0" /> : <Info className="h-4 w-4 shrink-0" />}
                  {w.message}
                </li>
              ))}
              {!warnings.some((w) => w.level !== 'info') && (
                <li className="flex gap-2.5 rounded-lg bg-success/10 px-3 py-2.5 text-xs text-success">
                  <CheckCircle2 className="h-4 w-4 shrink-0" /> El número de páginas cumple los requisitos de KDP.
                </li>
              )}
            </ul>
            <Button className="w-full" size="lg" onClick={onNext} data-testid="plan-next">
              Continuar con el formato <ArrowRight />
            </Button>
          </div>
        </aside>
      </div>
      <ConfirmDialog
        open={!!pendingPlan}
        onOpenChange={(o) => !o && setPendingPlan(null)}
        title="Se perderán páginas generadas"
        description={pendingPlan ? `Este cambio elimina ${droppedGeneratedPages(book, pendingPlan).length} página(s) que ya tenían contenido generado.` : ''}
        confirmLabel="Aplicar de todos modos"
        destructive
        onConfirm={() => {
          if (pendingPlan) applyPlan(pendingPlan)
          setPendingPlan(null)
        }}
      />
    </div>
  )
}
