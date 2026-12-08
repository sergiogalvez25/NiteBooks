import { useEffect, useState } from 'react'
import { ImageIcon } from 'lucide-react'
import type { LibraryEntry } from '@/lib/model'
import type { Pin, PinBoard, PinStatus } from '@/lib/publications'
import { PIN_STATUS_LABEL } from '@/lib/publications'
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
