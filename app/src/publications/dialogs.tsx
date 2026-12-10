import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, Check, Copy, FolderDown, ImageIcon, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, ConfirmDialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Field, Input, Textarea } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { useApp } from '@/store/app'
import { bookStoreLink } from '@/lib/model'
import { usePublications } from '@/store/publications'
import {
  BOARD_COLORS,
  DEFAULT_TIME,
  PIN_LIMITS,
  PIN_STATUSES,
  PIN_STATUS_LABEL,
  normalizeHashtags,
  pinProblems,
  type Pin,
  type PinBoard,
  type PinStatus
} from '@/lib/publications'
import { bookThumbUrl } from '@/components/BookCard'
import { PinImage, exportPostsWithToast, useBookImages } from './shared'
import { boardPosts, postKey } from '@/lib/boardPosts'

function Counter({ value, max }: { value: string; max: number }) {
  return <span className={cn('tabular-nums', value.length > max ? 'font-semibold text-destructive' : 'text-muted-foreground')}>{`${value.length}/${max}`}</span>
}

// ------------------------------------------------------------------ board
export function BoardDialog({ open, onOpenChange, board }: { open: boolean; onOpenChange: (v: boolean) => void; board: PinBoard | null }) {
  const { addBoard, updateBoard, deleteBoard, pins } = usePublications()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [color, setColor] = useState(BOARD_COLORS[0])
  const [confirm, setConfirm] = useState(false)
  useEffect(() => {
    if (!open) return
    setName(board?.name ?? '')
    setDescription(board?.description ?? '')
    setColor(board?.color ?? BOARD_COLORS[usePublications.getState().boards.length % BOARD_COLORS.length])
  }, [open, board])
  const count = board ? pins.filter((p) => p.boardId === board.id).length : 0

  const save = async () => {
    if (!name.trim()) return toast.error('El tablero necesita un nombre.')
    if (board) await updateBoard(board.id, { name: name.trim(), description, color })
    else await addBoard({ name, description, color })
    toast.success(board ? 'Tablero guardado' : 'Tablero creado')
    onOpenChange(false)
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[520px]" data-testid="board-dialog">
          <DialogHeader>
            <DialogTitle>{board ? 'Editar tablero' : 'Nuevo tablero'}</DialogTitle>
            <DialogDescription>Agrupa los pines por tema. El nombre y la descripción ayudan a que Pinterest muestre el tablero en las búsquedas.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <Field label={<span className="flex justify-between">Nombre <Counter value={name} max={PIN_LIMITS.boardName} /></span>}>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Pasatiempos para adultos" data-testid="board-name" autoFocus />
            </Field>
            <Field label={<span className="flex justify-between">Descripción <Counter value={description} max={PIN_LIMITS.boardDescription} /></span>}>
              <Textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Libros de pasatiempos, sudokus y crucigramas en español…" data-testid="board-description" />
            </Field>
            <Field label="Color en el calendario">
              <div className="flex flex-wrap gap-2">
                {BOARD_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={`Color ${c}`}
                    onClick={() => setColor(c)}
                    className={cn('flex h-7 w-7 items-center justify-center rounded-full ring-offset-2 ring-offset-background transition', color === c && 'ring-2 ring-foreground')}
                    style={{ background: c }}
                  >
                    {color === c && <Check className="h-4 w-4 text-white" />}
                  </button>
                ))}
              </div>
            </Field>
          </div>
          <DialogFooter className="sm:justify-between">
            {board ? (
              <Button variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
                <Trash2 /> Eliminar
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button onClick={save} data-testid="board-save">
                {board ? 'Guardar' : 'Crear tablero'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Eliminar el tablero?"
        description={count ? `También se eliminarán sus ${count} pines. No se puede deshacer.` : 'No se puede deshacer.'}
        confirmLabel="Eliminar"
        destructive
        onConfirm={async () => {
          if (board) await deleteBoard(board.id)
          setConfirm(false)
          onOpenChange(false)
          toast.success('Tablero eliminado')
        }}
      />
    </>
  )
}

// ------------------------------------------------------------------ pin
type Draft = Omit<Pin, 'id' | 'createdAt' | 'updatedAt' | 'hashtags'> & { hashtags: string }

function emptyDraft(boardId: string, date: string | null): Draft {
  return { boardId, title: '', description: '', link: '', altText: '', hashtags: '', bookId: null, image: null, date, time: DEFAULT_TIME, status: date ? 'scheduled' : 'idea', notes: '' }
}

export interface PinDialogTarget {
  pin: Pin | null
  /** For a new pin. */
  boardId?: string
  date?: string | null
}

export function PinDialog({ target, onClose }: { target: PinDialogTarget | null; onClose: () => void }) {
  const { boards, addPin, updatePin, deletePin, duplicatePin } = usePublications()
  const books = useApp((s) => s.books)
  const [d, setD] = useState<Draft>(emptyDraft('', null))
  const [confirm, setConfirm] = useState(false)
  const open = !!target
  useEffect(() => {
    if (!target) return
    const p = target.pin
    setD(p ? { ...p, hashtags: p.hashtags.map((h) => `#${h}`).join(' ') } : emptyDraft(target.boardId ?? boards[0]?.id ?? '', target.date ?? null))
  }, [target, boards])
  const images = useBookImages(d.bookId)
  const book = books.find((b) => b.id === d.bookId)
  const board = boards.find((b) => b.id === d.boardId)
  const problems = useMemo(() => pinProblems(d), [d])
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }))

  const bookOptions = useMemo(
    () =>
      [...books]
        .sort((a, b) => (a.status === 'exported' ? 0 : 1) - (b.status === 'exported' ? 0 : 1) || a.title.localeCompare(b.title, 'es'))
        .map((b) => ({ value: b.id, label: `${b.title}${b.status === 'exported' ? ' · exportado' : ''}` })),
    [books]
  )

  const save = async () => {
    if (!d.boardId) return toast.error('Elige un tablero (o crea uno primero).')
    if (!d.title.trim()) return toast.error('El pin necesita un título.')
    const data = { ...d, title: d.title.trim(), hashtags: normalizeHashtags(d.hashtags), status: (d.date && d.status === 'idea' ? 'scheduled' : d.status) as PinStatus }
    if (target?.pin) await updatePin(target.pin.id, data)
    else await addPin(data)
    toast.success(target?.pin ? 'Pin guardado' : 'Pin creado')
    onClose()
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
        <DialogContent className="max-h-[92vh] max-w-[980px] overflow-y-auto" data-testid="pin-dialog">
          <DialogHeader>
            <DialogTitle>{target?.pin ? 'Editar pin' : 'Nuevo pin'}</DialogTitle>
            <DialogDescription>Elige el libro y su imagen, escribe el texto del pin y prográmalo en el calendario.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-[300px_minmax(0,1fr)] gap-6">
            <div className="space-y-3">
              <div className="overflow-hidden rounded-2xl border bg-muted shadow-sm">
                <PinImage pin={d} book={book} board={board} />
              </div>
              <div className="space-y-1">
                <div className="line-clamp-2 text-sm font-semibold">{d.title || 'Título del pin'}</div>
                {d.link && <div className="truncate text-xs text-muted-foreground">{d.link.replace(/^https?:\/\//, '')}</div>}
              </div>
              {problems.length > 0 && (
                <ul className="space-y-1 rounded-lg border border-warning/40 bg-warning/5 p-2.5 text-xs text-warning" data-testid="pin-problems">
                  {problems.map((p) => (
                    <li key={p} className="flex gap-1.5">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {p}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Tablero">
                  <Select value={d.boardId} onValueChange={(v) => set('boardId', v)} options={boards.map((b) => ({ value: b.id, label: b.name }))} placeholder="Elige un tablero" ariaLabel="Tablero del pin" />
                </Field>
                <Field label="Libro">
                  <Select
                    value={d.bookId ?? ''}
                    onValueChange={(v) => setD((x) => ({ ...x, bookId: v === '__none' ? null : v, image: null }))}
                    options={[{ value: '__none', label: 'Sin libro' }, ...bookOptions]}
                    placeholder="Elige un libro"
                    ariaLabel="Libro del pin"
                  />
                </Field>
              </div>
              {d.bookId && (
                <Field
                  label="Imagen"
                  hint={images.length ? 'Imágenes de venta del libro exportado. Las «Pinterest» tienen el formato vertical 2:3.' : 'Este libro aún no tiene imágenes de venta: exporta el libro con «Imágenes de muestra» para elegir una. Mientras, se usa la miniatura.'}
                >
                  <div className="flex gap-2 overflow-x-auto pb-1" data-testid="pin-images">
                    <ImageChoice selected={!d.image} onClick={() => set('image', null)} label="Miniatura" url={book ? bookThumbUrl(book) : null} />
                    {images.map((img) => (
                      <ImageChoice key={img.name} selected={d.image === img.name} onClick={() => set('image', img.name)} label={img.name.replace(/\.png$/i, '')} url={img.url} />
                    ))}
                  </div>
                </Field>
              )}
              <Field label={<span className="flex justify-between">Título <Counter value={d.title} max={PIN_LIMITS.title} /></span>}>
                <Input value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="80 pasatiempos para entrenar la mente" data-testid="pin-title" />
              </Field>
              <Field label={<span className="flex justify-between">Descripción <Counter value={d.description} max={PIN_LIMITS.description} /></span>}>
                <Textarea rows={4} value={d.description} onChange={(e) => set('description', e.target.value)} placeholder="Qué es, para quién y por qué engancha. Termina con una llamada a la acción." data-testid="pin-description" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Enlace de destino">
                  <Input value={d.link} onChange={(e) => set('link', e.target.value)} placeholder={bookStoreLink(book) || 'https://www.amazon.es/dp/…'} data-testid="pin-link" />
                  {!d.link && bookStoreLink(book) && <p className="mt-1 text-[11px] text-muted-foreground">Vacío: se usa el enlace del libro.</p>}
                </Field>
                <Field label="Hashtags">
                  <Input value={d.hashtags} onChange={(e) => set('hashtags', e.target.value)} placeholder="#sudoku #pasatiempos" data-testid="pin-hashtags" />
                </Field>
              </div>
              <Field label={<span className="flex justify-between">Texto alternativo <Counter value={d.altText} max={PIN_LIMITS.altText} /></span>}>
                <Input value={d.altText} onChange={(e) => set('altText', e.target.value)} placeholder="Portada del libro y dos páginas de sudokus" />
              </Field>
              <div className="grid grid-cols-[1fr_120px_1fr] gap-3">
                <Field label="Día">
                  <Input type="date" value={d.date ?? ''} onChange={(e) => setD((x) => ({ ...x, date: e.target.value || null, status: e.target.value && x.status === 'idea' ? 'scheduled' : x.status }))} data-testid="pin-date" />
                </Field>
                <Field label="Hora">
                  <Input type="time" value={d.time} onChange={(e) => set('time', e.target.value || DEFAULT_TIME)} data-testid="pin-time" />
                </Field>
                <Field label="Estado">
                  <Select value={d.status} onValueChange={(v) => set('status', v as PinStatus)} options={PIN_STATUSES.map((s) => ({ value: s, label: PIN_STATUS_LABEL[s] }))} ariaLabel="Estado del pin" />
                </Field>
              </div>
              <Field label="Notas internas">
                <Textarea rows={2} value={d.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Ideas, variantes, resultados…" />
              </Field>
            </div>
          </div>
          <DialogFooter className="sm:justify-between">
            {target?.pin ? (
              <div className="flex gap-1">
                <Button variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
                  <Trash2 /> Eliminar
                </Button>
                <Button
                  variant="ghost"
                  onClick={async () => {
                    await duplicatePin(target.pin!.id)
                    toast.success('Pin duplicado (sin fecha)')
                    onClose()
                  }}
                >
                  <Copy /> Duplicar
                </Button>
                <Button
                  variant="ghost"
                  data-testid="pin-export"
                  title="Exporta el tablero entero de ese día: las imágenes de sus pines y un único .txt con el texto de todos"
                  onClick={() => {
                    const pins = usePublications.getState().pins
                    const post = boardPosts(pins).find((p) => p.key === postKey(target.pin!.boardId, target.pin!.date))
                    if (post) void exportPostsWithToast([post], boards, books)
                  }}
                >
                  <FolderDown /> Exportar publicación del tablero
                </Button>
              </div>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button variant="outline" onClick={onClose}>
                Cancelar
              </Button>
              <Button onClick={save} data-testid="pin-save">
                {target?.pin ? 'Guardar' : 'Crear pin'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="¿Eliminar el pin?"
        description="No se puede deshacer."
        confirmLabel="Eliminar"
        destructive
        onConfirm={async () => {
          if (target?.pin) await deletePin(target.pin.id)
          setConfirm(false)
          onClose()
          toast.success('Pin eliminado')
        }}
      />
    </>
  )
}

function ImageChoice({ selected, onClick, label, url }: { selected: boolean; onClick: () => void; label: string; url: string | null }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-pressed={selected}
      className={cn('group w-[84px] shrink-0 overflow-hidden rounded-lg border bg-muted text-left transition', selected ? 'ring-2 ring-primary' : 'hover:border-foreground/30')}
    >
      <div className="flex h-[110px] items-center justify-center bg-background">
        {url ? <img src={url} alt="" className="max-h-full max-w-full object-contain" /> : <ImageIcon className="h-6 w-6 text-muted-foreground" />}
      </div>
      <div className="truncate px-1.5 py-1 text-[10px] font-medium">{label}</div>
    </button>
  )
}
