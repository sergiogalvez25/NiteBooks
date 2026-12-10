import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { create } from 'zustand'
import { Check, ImageIcon } from 'lucide-react'
import { usePublications } from '@/store/publications'
import { bookStoreLink, type LibraryEntry } from '@/lib/model'
import type { Pin, PinBoard, PinStatus } from '@/lib/publications'
import { PIN_STATUS_LABEL } from '@/lib/publications'
import { boardPostText, postFolderName, postImageName, type BoardPost } from '@/lib/boardPosts'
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

/** Lets the disk meter know that the library folder changed size. */
export const DISK_CHANGED = 'nitebooks:disk-changed'
export const notifyDiskChanged = () => window.dispatchEvent(new Event(DISK_CHANGED))

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toLocaleString('es-ES', { maximumFractionDigits: v < 10 ? 1 : 0 })} ${units[i]}`
}

/** Exported board publications (<library>/Pinterest/<folder>) with their size. */
export const usePinterestFolders = create<{ root: string; sizes: Record<string, number>; legacyBytes: number; refresh(): Promise<void> }>((set) => ({
  root: '',
  sizes: {},
  legacyBytes: 0,
  async refresh() {
    const r = await window.api.publications.folders().catch(() => null)
    if (r) set({ root: r.root, sizes: Object.fromEntries(r.folders.map((f) => [f.name, f.bytes])), legacyBytes: r.legacyBytes })
  }
}))

export const postFolder = (post: Pick<BoardPost, 'date' | 'boardId'>, boards: PinBoard[]) => postFolderName(post, boards.find((b) => b.id === post.boardId)?.name ?? 'Sin tablero')

/**
 * Exports board publications to <library>/Pinterest/<date - board>/: one image per pin, numbered
 * in publishing order, and a single «Publicaciones.txt» with every pin.
 */
export async function exportBoardPosts(posts: BoardPost[], boards: PinBoard[], books: LibraryEntry[]): Promise<{ root: string; dirs: string[] }> {
  const out: PinPostExport[] = []
  const bookOf = (id: string | null) => {
    const b = books.find((x) => x.id === id)
    return b ? { title: b.title, link: bookStoreLink(b) } : undefined
  }
  for (const post of posts) {
    const board = boards.find((b) => b.id === post.boardId)
    const images: { src: string; name: string }[] = []
    const names: (string | null)[] = []
    for (const [i, p] of post.pins.entries()) {
      const all = p.bookId ? await bookImages(p.bookId) : []
      const img = all.find((x) => x.name === p.image) ?? all.find((x) => x.name.startsWith('Pinterest 1')) ?? null
      const name = img ? postImageName(i, p, img.name.match(/\.[a-z]+$/i)?.[0] ?? '.png') : null
      if (img && name) images.push({ src: img.file, name })
      names.push(name)
    }
    out.push({ folder: postFolder(post, boards), images, text: boardPostText(post, board, bookOf, names) })
  }
  const r = await window.api.publications.exportPosts(out)
  void usePinterestFolders.getState().refresh()
  notifyDiskChanged()
  return r
}

/** Runs the export with a toast that opens the folder (a single publication: its own folder). */
export async function exportPostsWithToast(posts: BoardPost[], boards: PinBoard[], books: LibraryEntry[]): Promise<void> {
  if (!posts.length) return void toast.error('No hay publicaciones que exportar.')
  try {
    const r = await exportBoardPosts(posts, boards, books)
    const dir = posts.length === 1 ? r.dirs[0] : r.root
    toast.success(posts.length === 1 ? 'Publicación exportada' : `${posts.length} publicaciones exportadas`, {
      description: 'Imágenes y Publicaciones.txt en NiteBooks › Pinterest',
      action: { label: 'Abrir carpeta', onClick: () => void window.api.publications.openFolder(dir) }
    })
  } catch (e: any) {
    toast.error('No se pudo exportar', { description: e?.message ?? String(e) })
  }
}

/** Deletes exported publication folders (and the old Exportados/Pinterest with legacy). */
export async function freePostFolders(names: string[], legacy = false): Promise<void> {
  const { sizes, legacyBytes } = usePinterestFolders.getState()
  const bytes = names.reduce((s, n) => s + (sizes[n] ?? 0), 0) + (legacy ? legacyBytes : 0)
  try {
    await window.api.publications.removeFolders(names, legacy)
    toast.success(`Espacio liberado: ${formatBytes(bytes)}`)
  } catch (e: any) {
    toast.error('No se pudo borrar la carpeta', { description: e?.message ?? String(e) })
  }
  await usePinterestFolders.getState().refresh()
  notifyDiskChanged()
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
