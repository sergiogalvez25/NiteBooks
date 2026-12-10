import { useMemo, useState } from 'react'
import { toast } from 'sonner'
import { ArrowLeft, ImageIcon, Sparkles } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge, Checkbox, Field, Input, Spinner, Textarea } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { bookStoreLink, groupBySeries, type LibraryEntry } from '@/lib/model'
import { ANGLE_LABEL, suggestPins, suggestionsToPlan, toSuggestBook, type PinSuggestion, type Suggestions } from '@/lib/pinSuggestions'
import { addDays, DEFAULT_TIME, parsePinPlan, todayLocal } from '@/lib/publications'
import { busyDays } from '@/lib/boardPosts'
import { cn } from '@/lib/utils'
import { useApp } from '@/store/app'
import { usePublications } from '@/store/publications'
import { bookImages, useBookImages } from './shared'

function Thumb({ pin }: { pin: PinSuggestion }) {
  const images = useBookImages(pin.bookId)
  const url = images.find((i) => i.name === pin.image)?.url
  return (
    <span className="flex h-[72px] w-12 shrink-0 items-center justify-center overflow-hidden rounded bg-muted">
      {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="h-4 w-4 opacity-40" />}
    </span>
  )
}

/** «Generar sugerencias»: choose books (grouped by series), review boards and pins, add the chosen ones. */
export function SuggestDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const entries = useApp((s) => s.books)
  const pub = usePublications()
  const [step, setStep] = useState<'books' | 'review'>('books')
  const [onlyOnSale, setOnlyOnSale] = useState(true)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [sugg, setSugg] = useState<Suggestions | null>(null)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const lastDay = pub.pins.reduce((m, p) => (p.date && p.date > m ? p.date : m), '')
  const [start, setStart] = useState('')
  const [every, setEvery] = useState('1')

  const visible = entries.filter((b) => !onlyOnSale || b.publishing?.kdp || b.publishing?.etsy)
  const groups = useMemo(() => groupBySeries(visible), [visible])
  const toggle = (set: Set<string>, ids: string[], on: boolean) => {
    const next = new Set(set)
    for (const id of ids) on ? next.add(id) : next.delete(id)
    return next
  }

  const reset = () => {
    setStep('books')
    setSugg(null)
    setChosen(new Set())
  }
  const close = () => {
    reset()
    setPicked(new Set())
    onClose()
  }

  const generate = async () => {
    setBusy(true)
    try {
      const list: ReturnType<typeof toSuggestBook>[] = []
      // series order, so the suggestions read volume by volume
      for (const g of groupBySeries(entries.filter((e) => picked.has(e.id))))
        for (const e of g.books) {
          const book = await window.api.library.get(e.id)
          const imgs = (await bookImages(e.id)).map((i) => i.name)
          list.push(toSuggestBook(book, imgs, bookStoreLink(e)))
        }
      const s = suggestPins(list, { boards: pub.boards, pins: pub.pins })
      setSugg(s)
      setChosen(new Set(s.pins.filter((p) => !p.duplicate).map((p) => p.key)))
      setStart(lastDay && lastDay >= todayLocal() ? addDays(lastDay, 1) : addDays(todayLocal(), 1))
      setStep('review')
    } catch (e: any) {
      toast.error('No se pudieron preparar las sugerencias', { description: e?.message })
    } finally {
      setBusy(false)
    }
  }

  const edit = (key: string, patch: Partial<PinSuggestion>) => setSugg((s) => (s ? { ...s, pins: s.pins.map((p) => (p.key === key ? { ...p, ...patch } : p)) } : s))

  const addToCalendar = async () => {
    if (!sugg || !chosen.size) return
    const plan = suggestionsToPlan(sugg, chosen, { start: every === '0' ? null : start, everyDays: Number(every), time: DEFAULT_TIME, busy: busyDays(pub.pins) })
    const r = parsePinPlan(plan, { version: 1, boards: pub.boards, pins: pub.pins }, entries.map((e) => ({ id: e.id, title: e.title })))
    if (!r.ok) return toast.error('No se pudieron añadir', { description: r.errors[0] })
    await pub.importPlan(r)
    const days = r.pins.map((p) => p.date).filter(Boolean).sort()
    toast.success(`${r.pins.length} pines añadidos en ${usedBoards.size} publicaciones de tablero${r.boards.length ? ` (${r.boards.length} tableros nuevos)` : ''}`, {
      description: days.length ? `Del ${days[0]} al ${days[days.length - 1]}` : 'Sin fecha: arrástralos al calendario'
    })
    close()
  }

  const boardName = (key: string) => sugg?.boards.find((b) => b.key === key)
  const byBook = useMemo(() => {
    const m = new Map<string, PinSuggestion[]>()
    for (const p of sugg?.pins ?? []) m.set(p.bookTitle, [...(m.get(p.bookTitle) ?? []), p])
    return [...m.entries()]
  }, [sugg])
  const usedBoards = new Set((sugg?.pins ?? []).filter((p) => chosen.has(p.key)).map((p) => p.boardKey))

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="flex max-h-[88vh] max-w-[1000px] flex-col" data-testid="suggest-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" /> Generar sugerencias de publicaciones
          </DialogTitle>
          <DialogDescription>
            {step === 'books'
              ? 'Elige los libros. NiteBooks propone tableros y pines (portada, interior, regalo y montaje) con títulos, descripciones, hashtags e imágenes.'
              : 'Revisa las sugerencias, cambia lo que quieras y marca las que pasan al calendario.'}
          </DialogDescription>
        </DialogHeader>

        {step === 'books' && (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1">
            <div className="flex items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={onlyOnSale} onCheckedChange={(v) => setOnlyOnSale(v === true)} data-testid="suggest-only-onsale" /> Solo libros subidos a Etsy o KDP
              </label>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setPicked(new Set(visible.map((b) => b.id)))}>
                  Todos
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setPicked(new Set())}>
                  Ninguno
                </Button>
              </div>
            </div>
            {!groups.length && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">No hay libros marcados como subidos. Quita el filtro o márcalos desde su menú «⋯».</p>}
            {groups.map((g) => {
              const ids = g.books.map((b) => b.id)
              const all = ids.every((id) => picked.has(id))
              const some = ids.some((id) => picked.has(id))
              return (
                <section key={g.series || '-'} className="rounded-lg border" data-testid="suggest-series" data-series={g.series}>
                  <label className="flex items-center gap-2.5 border-b bg-muted/40 px-3 py-2 text-sm font-semibold">
                    <Checkbox checked={all ? true : some ? 'indeterminate' : false} onCheckedChange={(v) => setPicked((s) => toggle(s, ids, v === true))} />
                    {g.series || 'Sin serie'}
                    <span className="text-xs font-normal text-muted-foreground">{g.books.length} {g.books.length === 1 ? 'libro' : 'libros'}</span>
                  </label>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 p-3">
                    {g.books.map((b: LibraryEntry) => (
                      <label key={b.id} className="flex items-center gap-2 text-sm" data-testid="suggest-book" data-title={b.title}>
                        <Checkbox checked={picked.has(b.id)} onCheckedChange={(v) => setPicked((s) => toggle(s, [b.id], v === true))} />
                        <span className="truncate">{b.title}</span>
                        {b.publishing?.etsy && <Badge variant="secondary">Etsy</Badge>}
                        {b.publishing?.kdp && <Badge variant="secondary">KDP</Badge>}
                      </label>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        )}

        {step === 'review' && sugg && (
          <div className="grid min-h-0 flex-1 grid-cols-[260px_1fr] gap-4">
            <div className="space-y-4 overflow-y-auto pr-1">
              <div className="space-y-2 rounded-lg border p-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Calendario</div>
                <Field label="Un tablero entero cada">
                  <Select
                    value={every}
                    onValueChange={setEvery}
                    ariaLabel="Días entre tableros"
                    options={[
                      { value: '1', label: '1 día' },
                      { value: '2', label: '2 días' },
                      { value: '3', label: '3 días' },
                      { value: '7', label: 'semana' },
                      { value: '0', label: 'Sin fecha (como ideas)' }
                    ]}
                  />
                </Field>
                {every !== '0' && (
                  <Field label="Empezar el">
                    <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} data-testid="suggest-start" />
                  </Field>
                )}
                <p className="text-[11px] text-muted-foreground">Todos los pines de un tablero salen el mismo día ({usedBoards.size} tableros). Se saltan los días que ya tienen una publicación.</p>
              </div>
              <div className="space-y-1.5 rounded-lg border p-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Tableros</div>
                {sugg.boards.map((b) => (
                  <div key={b.key} className={cn('flex items-start gap-2 text-xs', !usedBoards.has(b.key) && 'opacity-40')} data-testid="suggest-board">
                    <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: b.color }} />
                    <span className="min-w-0 flex-1">
                      {b.name} {b.exists ? <span className="text-muted-foreground">(ya existe)</span> : <Badge variant="outline" className="ml-1 px-1 py-0 text-[10px]">nuevo</Badge>}
                    </span>
                  </div>
                ))}
                <p className="pt-1 text-[11px] text-muted-foreground">Solo se crean los tableros con algún pin marcado.</p>
              </div>
            </div>
            <div className="min-h-0 space-y-4 overflow-y-auto pr-1">
              <div className="flex items-center justify-between text-sm">
                <span>
                  <b>{chosen.size}</b> de {sugg.pins.length} pines marcados
                </span>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setChosen(new Set(sugg.pins.map((p) => p.key)))}>
                    Todos
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setChosen(new Set())}>
                    Ninguno
                  </Button>
                </div>
              </div>
              {byBook.map(([title, list]) => (
                <section key={title} className="space-y-2">
                  <h3 className="text-sm font-semibold">{title}</h3>
                  {list.map((p) => (
                    <div key={p.key} className={cn('flex gap-3 rounded-lg border p-2.5', !chosen.has(p.key) && 'opacity-60')} data-testid="suggest-pin" data-key={p.key}>
                      <Checkbox className="mt-1" checked={chosen.has(p.key)} onCheckedChange={(v) => setChosen((s) => toggle(s, [p.key], v === true))} data-testid="suggest-pin-check" />
                      <Thumb pin={p} />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <Badge variant="secondary">{ANGLE_LABEL[p.angle]}</Badge>
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <span className="h-2 w-2 rounded-full" style={{ background: boardName(p.boardKey)?.color }} />
                            {boardName(p.boardKey)?.name}
                          </span>
                          {p.duplicate && <Badge variant="warning">Ya tienes un pin con esta imagen</Badge>}
                          {!p.image && <Badge variant="warning">Sin imagen: exporta las imágenes de venta del libro</Badge>}
                          {!p.link && <Badge variant="outline">Sin enlace</Badge>}
                        </div>
                        <Input value={p.title} onChange={(e) => edit(p.key, { title: e.target.value })} className="h-8 font-medium" aria-label="Título del pin" />
                        <Textarea rows={2} value={p.description} onChange={(e) => edit(p.key, { description: e.target.value })} className="text-xs" aria-label="Descripción del pin" />
                        <div className="truncate text-[11px] text-muted-foreground">{p.hashtags.map((h) => `#${h}`).join(' ')}</div>
                      </div>
                    </div>
                  ))}
                </section>
              ))}
            </div>
          </div>
        )}

        <DialogFooter className="sm:justify-between">
          {step === 'review' ? (
            <Button variant="ghost" onClick={reset}>
              <ArrowLeft /> Elegir otros libros
            </Button>
          ) : (
            <span className="self-center text-sm text-muted-foreground">{picked.size} libros elegidos</span>
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={close}>
              Cancelar
            </Button>
            {step === 'books' ? (
              <Button onClick={() => void generate()} disabled={!picked.size || busy} data-testid="suggest-generate">
                {busy ? <Spinner /> : <Sparkles />} Generar sugerencias
              </Button>
            ) : (
              <Button onClick={() => void addToCalendar()} disabled={!chosen.size || (every !== '0' && !start)} data-testid="suggest-add">
                Añadir {chosen.size} pines al calendario
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
