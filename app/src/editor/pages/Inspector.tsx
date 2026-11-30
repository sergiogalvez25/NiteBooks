import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, CheckCircle2, Sparkles, RefreshCw, AlertTriangle, ChevronDown, RotateCcw } from 'lucide-react'
import { useEditor } from '@/store/editor'
import type { Book, Page } from '@/lib/model'
import { PAGE_STATUS_LABEL } from '@/lib/model'
import type { PageGeometry } from '@/lib/geometry'
import { pageWarnings } from '@/lib/quality'
import { pageTitle } from '@/lib/plan'
import { Button } from '@/components/ui/button'
import { Badge, Input, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown'
import { kindEditors } from '../kinds/registry'
import { canConfirm, confirmCurrent, generatePage, needsGeneration } from './actions'
import { ElementPanel } from './ElementPanel'
import { FieldRow } from '../ui'
import { cn } from '@/lib/utils'

function OverridesPanel({ page }: { page: Page }) {
  const updatePage = useEditor((s) => s.updatePage)
  const o = page.overrides ?? {}
  const set = (k: keyof typeof o, patch: Record<string, any>) => updatePage(page.id, (p) => ({ ...p, overrides: { ...p.overrides, [k]: { ...(p.overrides as any)?.[k], ...patch } } }))
  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">Excepciones al formato común solo para esta página.</p>
      <FieldRow label="Ocultar cabecera">
        <Switch checked={!!o.header?.hidden} onCheckedChange={(v) => set('header', { hidden: v })} />
      </FieldRow>
      {!o.header?.hidden && (
        <>
          <FieldRow label="Título de cabecera">
            <Input value={o.header?.text ?? ''} placeholder={pageTitle({ ...page, overrides: {} })} onChange={(e) => set('header', { text: e.target.value || undefined })} />
          </FieldRow>
          <FieldRow label="Tema">
            <Input value={o.header?.theme ?? ''} placeholder={page.params?.theme ?? ''} onChange={(e) => set('header', { theme: e.target.value || undefined })} />
          </FieldRow>
        </>
      )}
      <FieldRow label="Ocultar número de página">
        <Switch checked={!!o.pageNumber?.hidden} onCheckedChange={(v) => set('pageNumber', { hidden: v })} />
      </FieldRow>
      <FieldRow label="Ocultar pie">
        <Switch checked={!!o.footer?.hidden} onCheckedChange={(v) => set('footer', { hidden: v })} />
      </FieldRow>
      <FieldRow label="Ocultar marco">
        <Switch checked={!!o.frame?.hidden} onCheckedChange={(v) => set('frame', { hidden: v })} />
      </FieldRow>
    </div>
  )
}

export function Inspector({ book, page, geom, pages }: { book: Book; page: Page; geom: PageGeometry; pages: Page[] }) {
  const { updatePage, setPage } = useEditor()
  const busy = useEditor((s) => s.busy[page.id])
  const selectedId = useEditor((s) => s.selectedId)
  const [tab, setTab] = useState('params')
  const ed = kindEditors[page.kind]
  const gen = needsGeneration(page)
  const warnings = pageWarnings(book, page, geom)
  const idx = pages.findIndex((p) => p.id === page.id)
  const confirmProblem = canConfirm(page)
  const setParams = (patch: Record<string, any>) =>
    updatePage(page.id, (p) => ({ ...p, params: { ...p.params, ...patch } }))

  useEffect(() => {
    if (selectedId) setTab('element')
  }, [selectedId])
  const activeTab = tab

  return (
    <div className="flex h-full min-h-0 flex-col border-l bg-background">
      <div className="space-y-3 border-b p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Página {page.index}</div>
            <h2 className="truncate text-[15px] font-semibold" data-testid="inspector-title">
              {pageTitle(page, book.type) || 'Dibujo para colorear'}
            </h2>
          </div>
          <Badge variant={page.status === 'confirmed' ? 'success' : page.status === 'generated' ? 'default' : 'secondary'} data-testid="page-status">
            {PAGE_STATUS_LABEL[page.status]}
          </Badge>
        </div>

        {gen && (
          <div className="flex gap-1.5">
            {page.generated ? (
              <>
                <Button className="flex-1" variant="outline" disabled={!!busy} onClick={() => generatePage(page.id, { newSeed: true })} data-testid="regenerate">
                  <RefreshCw /> Regenerar
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" size="icon" disabled={!!busy} aria-label="Más opciones de generación">
                      <ChevronDown />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => generatePage(page.id, { newSeed: true })}>
                      <RefreshCw /> Nueva semilla, mismos parámetros
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => generatePage(page.id)}>
                      <Sparkles /> Generar con la misma semilla
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => generatePage(page.id, { newSeed: true, resetParams: true })}>
                      <RotateCcw /> Nueva semilla y parámetros por defecto
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <Button className="flex-1" disabled={!!busy} onClick={() => generatePage(page.id)} data-testid="generate">
                <Sparkles /> Generar
              </Button>
            )}
          </div>
        )}
        <Button
          className="w-full"
          variant={page.status === 'confirmed' ? 'outline' : 'success'}
          disabled={!!busy || !!confirmProblem}
          onClick={confirmCurrent}
          title={confirmProblem ?? 'Ctrl+Enter'}
          data-testid="confirm-page"
        >
          <CheckCircle2 /> {page.status === 'confirmed' ? 'Confirmada · confirmar de nuevo' : 'Confirmar página'}
          <span className="ml-auto text-[11px] font-normal opacity-75">Ctrl ↵</span>
        </Button>
        <div className="flex gap-1.5">
          <Button variant="ghost" size="sm" className="flex-1" disabled={idx <= 0} onClick={() => setPage(pages[idx - 1].id)} data-testid="prev-page">
            <ChevronLeft /> Anterior
          </Button>
          <Button variant="ghost" size="sm" className="flex-1" disabled={idx >= pages.length - 1} onClick={() => setPage(pages[idx + 1].id)} data-testid="skip-page">
            Saltar <ChevronRight />
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setTab} className="flex min-h-0 flex-1 flex-col">
        <TabsList className="mx-4 mt-3 grid grid-cols-3">
          <TabsTrigger value="params">Parámetros</TabsTrigger>
          <TabsTrigger value="element" data-testid="tab-element">
            Elemento
          </TabsTrigger>
          <TabsTrigger value="page">Página</TabsTrigger>
        </TabsList>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          <TabsContent value="params">{ed?.Form ? <ed.Form page={page} book={book} setParams={setParams} /> : <p className="text-sm text-muted-foreground">Sin parámetros.</p>}</TabsContent>
          <TabsContent value="element">
            <ElementPanel book={book} page={page} geom={geom} />
          </TabsContent>
          <TabsContent value="page">
            <OverridesPanel page={page} />
          </TabsContent>
        </div>
      </Tabs>

      {warnings.length > 0 && (
        <div className="max-h-40 space-y-1.5 overflow-y-auto border-t bg-warning/5 p-3" data-testid="quality-warnings">
          {warnings.map((w, i) => (
            <div key={i} className={cn('flex gap-2 text-xs', w.level === 'error' ? 'text-destructive' : 'text-warning')}>
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{w.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
