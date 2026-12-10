import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Check, ImageIcon } from 'lucide-react'
import { usePublications } from '@/store/publications'
import { bookStoreLink, type LibraryEntry } from '@/lib/model'
import type { Pin, PinBoard, PinStatus } from '@/lib/publications'
import { PIN_STATUS_LABEL, pinExportFolder, pinExportText, safeName } from '@/lib/publications'
import type { PinPostExport } from '@/shared/api'
import { bookThumbUrl } from '@/components/BookCard'
import { Badge } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'

export interface BookImage {
  name: string
  url: string
  file: string
}

// Sales images of each book (Exportados/<título>/Imágenes), cached until refreshed.
const cache = new Map<string, Promise<BookImage[]>>()
const listeners = new Set<() => void>()

export function bookImages(bookId: string): Promise<BookImage[]> {
  if (!cache.has(bookId)) cache.set(bookId, window.api.publications.bookImages(bookId).catch(() => []))
  return cache.get(bookId)!
}

/** Forgets the cached image lists (after exporting new sales images). */
export function refreshBookImages(): void {
  cache.clear()
  for (const l of listeners) l()
}

export function useBookImages(bookId: string | null): BookImage[] {
  const [list, setList] = useState<BookImage[]>([])
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const l = () => setTick((t) => t + 1)
    listeners.add(l)
    return () => void listeners.delete(l)
  }, [])
  useEffect(() => {
    let alive = true
    if (!bookId) {
      setList([])
      return
    }
    void bookImages(bookId).then((l) => alive && setList(l))
    return () => {
      alive = false
    }
  }, [bookId, tick])
  return list
}

/** Image shown for a pin: its chosen sales image, else the book thumbnail, else a placeholder. */
export function usePinImageUrl(pin: Pick<Pin, 'bookId' | 'image'>, book: LibraryEntry | undefined): string | null {
  const images = useBookImages(pin.bookId)
  if (pin.image) {
    const hit = images.find((i) => i.name === pin.image)
    if (hit) return hit.url
  }
  return book ? bookThumbUrl(book) : null
}

export function PinImage({
  pin,
  book,
  board,
  className,
  fixedRatio
}: {
  pin: Pick<Pin, 'bookId' | 'image' | 'title'>
  book: LibraryEntry | undefined
  board: PinBoard | undefined
  className?: string
  /** Crop to 2:3 (calendar, lists) instead of the natural height (masonry). */
  fixedRatio?: boolean
}) {
  const url = usePinImageUrl(pin, book)
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [url])
  if (!url || failed) {
    return (
      <div
        className={cn('flex aspect-[2/3] w-full items-center justify-center', className)}
        style={{ background: `linear-gradient(160deg, ${board?.color ?? '#e60023'}22, ${board?.color ?? '#e60023'}55)` }}
      >
        <ImageIcon className="h-8 w-8 opacity-40" style={{ color: board?.color }} />
      </div>
    )
  }
  return <img src={url} alt="" loading="lazy" onError={() => setFailed(true)} className={cn('w-full bg-muted', fixedRatio ? 'aspect-[2/3] object-cover' : 'h-auto', className)} />
}

/**
 * Exports pins as folders ready to publish by hand: Exportados/Pinterest/<board>/<date - title>/
 * with the pin image (first), the book's other vertical Pinterest images and «Publicación.txt».
 */
export async function exportPinPosts(pins: Pin[], boards: PinBoard[], books: LibraryEntry[]): Promise<{ root: string; dirs: string[] }> {
  const posts: PinPostExport[] = []
  for (const p of pins) {
    const board = boards.find((b) => b.id === p.boardId)
    const book = books.find((b) => b.id === p.bookId)
    const all = p.bookId ? await bookImages(p.bookId) : []
    const main = all.find((i) => i.name === p.image) ?? all.find((i) => i.name.startsWith('Pinterest 1')) ?? null
    const others = all.filter((i) => i !== main && i.name.startsWith('Pinterest '))
    const images = [
      ...(main ? [{ src: main.file, name: `1 Imagen del pin - ${main.name}` }] : []),
      ...others.map((i) => ({ src: i.file, name: `Otra imagen - ${i.name}` }))
    ]
    posts.push({
      path: [safeName(board?.name ?? 'Sin tablero', 60), pinExportFolder(p)],
      images,
      text: pinExportText(p, board, book?.title ?? null, images.map((i) => i.name), bookStoreLink(book))
    })
  }
  return window.api.publications.exportPosts(posts)
}

/** Runs the export with a toast that opens the folder (a single pin: its own folder). */
export async function exportPinsWithToast(pins: Pin[], boards: PinBoard[], books: LibraryEntry[]): Promise<void> {
  if (!pins.length) return void toast.error('No hay pines que exportar.')
  try {
    const r = await exportPinPosts(pins, boards, books)
    const dir = pins.length === 1 ? r.dirs[0] : r.root
    toast.success(pins.length === 1 ? 'Publicación exportada' : `${pins.length} publicaciones exportadas`, {
      description: 'Imágenes y Publicación.txt en Exportados › Pinterest',
      action: { label: 'Abrir carpeta', onClick: () => void window.api.publications.openFolder(dir) }
    })
  } catch (e: any) {
    toast.error('No se pudo exportar', { description: e?.message ?? String(e) })
  }
}

/** Round check that marks a pin as published on Pinterest (or takes the mark back). */
export function PublishedToggle({ pin, className }: { pin: Pin; className?: string }) {
  const updatePin = usePublications((s) => s.updatePin)
  const done = pin.status === 'published'
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        void updatePin(pin.id, { status: done ? (pin.date ? 'scheduled' : 'ready') : 'published' })
      }}
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition',
        done ? 'border-success bg-success text-white' : 'border-muted-foreground/40 bg-background text-transparent hover:border-success hover:text-success',
        className
      )}
      title={done ? 'Publicado en Pinterest · pulsa para quitar la marca' : 'Marcar como publicado en Pinterest'}
      aria-label={done ? 'Quitar la marca de publicado' : 'Marcar como publicado'}
      aria-pressed={done}
      data-testid="pin-published-toggle"
    >
      <Check className="h-3 w-3" strokeWidth={3} />
    </button>
  )
}

const STATUS_VARIANT: Record<PinStatus, 'secondary' | 'default' | 'warning' | 'success'> = {
  idea: 'secondary',
  ready: 'warning',
  scheduled: 'default',
  published: 'success'
}

export function StatusBadge({ status, className }: { status: PinStatus; className?: string }) {
  return (
    <Badge variant={STATUS_VARIANT[status]} className={className}>
      {PIN_STATUS_LABEL[status]}
    </Badge>
  )
}

const DAY = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' })

/** "mié, 10 dic · 19:00" */
export function formatPinDate(p: Pick<Pin, 'date' | 'time'>): string {
  if (!p.date) return 'Sin fecha'
  const [y, m, d] = p.date.split('-').map(Number)
  return `${DAY.format(new Date(y, m - 1, d))} · ${p.time}`
}
