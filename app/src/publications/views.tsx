import { useMemo, useState } from 'react'
import { ArrowLeft, BookOpen, CalendarDays, Check, ChevronLeft, ChevronRight, FolderDown, Link2, Pencil, Plus, LayoutGrid } from 'lucide-react'
import { bookStoreLink, type LibraryEntry } from '@/lib/model'
import { comparePins, monthGrid, todayLocal, type Pin, type PinBoard } from '@/lib/publications'
import { boardPosts, postsByDate, type BoardPost } from '@/lib/boardPosts'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { usePublications } from '@/store/publications'
import { PinImage, PublishedToggle, StatusBadge, exportPostsWithToast, formatPinDate, postFolder, usePinterestFolders } from './shared'
import type { PinDialogTarget } from './dialogs'

export interface ViewProps {
  books: Map<string, LibraryEntry>
  onEditPin: (t: PinDialogTarget) => void
  onEditBoard: (b: PinBoard | null) => void
}

// ------------------------------------------------------------------ pin card (masonry)
function PinCard({ pin, books, board, onOpen }: { pin: Pin; books: Map<string, LibraryEntry>; board: PinBoard | undefined; onOpen: () => void }) {
  const book = pin.bookId ? books.get(pin.bookId) : undefined
  const link = pin.link || bookStoreLink(book)
  return (
    <button onClick={onOpen} className="group mb-4 block w-full break-inside-avoid text-left" data-testid="pin-card" data-pin-title={pin.title}>
      <div className="relative overflow-hidden rounded-2xl bg-muted shadow-sm ring-1 ring-border/60 transition group-hover:shadow-lg">
        <PinImage pin={pin} book={book} board={board} />
        <div className="absolute inset-0 bg-black/0 transition group-hover:bg-black/25" />
        <StatusBadge status={pin.status} className="absolute left-2.5 top-2.5 bg-background/95 shadow-sm" />
        {link && (
          <span className="absolute bottom-2.5 left-2.5 inline-flex max-w-[85%] items-center gap-1 truncate rounded-full bg-background/95 px-2 py-1 text-[11px] font-semibold opacity-0 shadow transition group-hover:opacity-100">
            <Link2 className="h-3 w-3" /> {link.replace(/^https?:\/\/(www\.)?/, '').split('/')[0]}
          </span>
        )}
      </div>
      <div className="px-1 pt-2">
        <div className="line-clamp-2 text-[13px] font-semibold leading-snug">{pin.title}</div>
        <div className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <CalendarDays className="h-3 w-3" /> {formatPinDate(pin)}
        </div>
        {book && (
          <div className="mt-0.5 flex items-center gap-1.5 truncate text-[11px] text-muted-foreground">
            <BookOpen className="h-3 w-3 shrink-0" /> <span className="truncate">{book.title}</span>
          </div>
        )}
      </div>
    </button>
  )
}

function Masonry({ children }: { children: React.ReactNode }) {
  return <div className="columns-2 gap-4 md:columns-3 lg:columns-4 xl:columns-5 2xl:columns-6">{children}</div>
}

// ------------------------------------------------------------------ boards
function BoardCover({ pins, books, board }: { pins: Pin[]; books: Map<string, LibraryEntry>; board: PinBoard }) {
  const [a, b, c] = pins
  const cell = (p: Pin | undefined, cls: string) =>
    p ? (
      <div className={cn('overflow-hidden bg-muted', cls)}>
        <PinImage pin={p} book={p.bookId ? books.get(p.bookId) : undefined} board={board} fixedRatio className="h-full" />
      </div>
    ) : (
      <div className={cn(cls)} style={{ background: `${board.color}22` }} />
    )
  return (
    <div className="grid aspect-[3/2] grid-cols-[2fr_1fr] grid-rows-2 gap-0.5 overflow-hidden rounded-2xl">
      {cell(a, 'row-span-2')}
      {cell(b, '')}
      {cell(c, '')}
    </div>
  )
}

export function BoardsView({ books, onEditPin, onEditBoard, openBoard, setOpenBoard }: ViewProps & { openBoard: string | null; setOpenBoard: (id: string | null) => void }) {
  const { boards, pins } = usePublications()
  const board = boards.find((b) => b.id === openBoard)
  if (board) {
    const list = pins.filter((p) => p.boardId === board.id).sort(comparePins)
    return (
      <div className="space-y-5" data-testid="board-detail">
        <div className="flex items-start gap-4">
          <Button variant="ghost" size="icon" onClick={() => setOpenBoard(null)} aria-label="Volver a los tableros">
            <ArrowLeft />
          </Button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ background: board.color }} />
              <h2 className="text-xl font-semibold tracking-tight">{board.name}</h2>
            </div>
            {board.description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{board.description}</p>}
            <p className="mt-1 text-xs text-muted-foreground">{list.length} pines</p>
          </div>
          <Button variant="outline" onClick={() => onEditBoard(board)}>
            <Pencil /> Editar tablero
          </Button>
          <Button
            variant="outline"
            disabled={!list.length}
            onClick={() => {
              const all = boardPosts(list)
              const pending = all.filter((p) => !p.published)
              void exportPostsWithToast(pending.length ? pending : all, boards, [...books.values()])
            }}
            data-testid="board-export"
            title="Una carpeta por día de publicación con las imágenes de los pines y un único .txt con el texto de todos"
          >
            <FolderDown /> Exportar publicaciones
          </Button>
          <Button onClick={() => onEditPin({ pin: null, boardId: board.id })} data-testid="board-new-pin">
            <Plus /> Pin en este tablero
          </Button>
        </div>
        {list.length ? (
          <Masonry>
            {list.map((p) => (
              <PinCard key={p.id} pin={p} books={books} board={board} onOpen={() => onEditPin({ pin: p })} />
            ))}
          </Masonry>
        ) : (
          <Empty text="Este tablero aún no tiene pines." action={<Button onClick={() => onEditPin({ pin: null, boardId: board.id })}>Crear el primer pin</Button>} />
        )}
      </div>
    )
  }
  if (!boards.length) return <Empty text="Aún no hay tableros. Crea uno o sube un JSON con tu planificación." action={<Button onClick={() => onEditBoard(null)}>Crear tablero</Button>} />
  return (
    <div className="grid grid-cols-2 gap-6 md:grid-cols-3 xl:grid-cols-4">
      {boards.map((b) => {
        const list = pins.filter((p) => p.boardId === b.id).sort(comparePins)
        const next = list.find((p) => p.date && p.date >= todayLocal() && p.status !== 'published')
        return (
          <button key={b.id} onClick={() => setOpenBoard(b.id)} className="group text-left" data-testid="board-card" data-board-name={b.name}>
            <div className="transition group-hover:opacity-90 group-hover:shadow-lg">
              <BoardCover pins={list} books={books} board={b} />
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: b.color }} />
              <span className="truncate font-semibold">{b.name}</span>
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {list.length} pines{next ? ` · próximo: ${formatPinDate(next)}` : ''}
            </div>
          </button>
        )
      })}
    </div>
  )
}

// ------------------------------------------------------------------ calendar
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

/** Round check for a whole board publication (all its pins published, or the mark taken back). */
export function PostPublishedToggle({ post, className }: { post: BoardPost; className?: string }) {
  const updatePins = usePublications((s) => s.updatePins)
  const done = post.published
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        void updatePins(
          post.pins.map((p) => p.id),
          (p) => ({ status: done ? (p.date ? 'scheduled' : 'ready') : 'published' })
        )
      }}
      className={cn(
        'flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition',
        done ? 'border-success bg-success text-white' : post.partial ? 'border-success text-success' : 'border-muted-foreground/40 bg-background text-transparent hover:border-success hover:text-success',
        className
      )}
      title={done ? 'Publicado en Pinterest · pulsa para quitar la marca' : 'Marcar el tablero entero como publicado'}
      aria-label={done ? 'Quitar la marca de publicado' : 'Marcar como publicado'}
      aria-pressed={done}
      data-testid="post-published-toggle"
    >
      <Check className="h-3 w-3" strokeWidth={3} />
    </button>
  )
}

export function CalendarView({
  books,
  onOpenPost,
  onRegroup,
  month,
  setMonth
}: Pick<ViewProps, 'books'> & { onOpenPost: (key: string) => void; onRegroup: () => void; month: { y: number; m: number }; setMonth: (v: { y: number; m: number }) => void }) {
  const { boards, pins, updatePins } = usePublications()
  const sizes = usePinterestFolders((s) => s.sizes)
  const [over, setOver] = useState<string | null>(null)
  const grid = useMemo(() => monthGrid(month.y, month.m), [month])
  const posts = useMemo(() => boardPosts(pins), [pins])
  const byDate = useMemo(() => postsByDate(posts), [posts])
  const unscheduled = posts.filter((p) => !p.date)
  const today = todayLocal()
  const boardOf = (id: string) => boards.find((b) => b.id === id)
  const prefix = `${month.y}-${String(month.m).padStart(2, '0')}`
  const inMonth = posts.filter((p) => p.date?.startsWith(prefix))
  const shift = (n: number) => {
    const m0 = month.m - 1 + n
    setMonth({ y: month.y + Math.floor(m0 / 12), m: (((m0 % 12) + 12) % 12) + 1 })
  }
  const drop = async (e: React.DragEvent, date: string | null) => {
    e.preventDefault()
    setOver(null)
    const post = posts.find((p) => p.key === e.dataTransfer.getData('text/post-key'))
    if (!post || post.date === date) return
    await updatePins(
      post.pins.map((p) => p.id),
      (p) => ({ date, status: date ? (p.status === 'idea' ? 'scheduled' : p.status) : p.status === 'scheduled' ? 'ready' : p.status })
    )
  }
  const chip = (post: BoardPost) => {
    const b = boardOf(post.boardId)
    const done = post.published
    const exported = sizes[postFolder(post, boards)] !== undefined
    return (
      <div
        key={post.key}
        draggable
        onDragStart={(e) => e.dataTransfer.setData('text/post-key', post.key)}
        title={`${b?.name ?? 'Sin tablero'} · ${post.pins.length} pines${post.date ? ` · ${post.time}` : ''}${done ? ' · publicado' : ''}`}
        className={cn('group/chip relative w-full rounded-md border-l-[3px] bg-background text-[11px] shadow-sm hover:bg-accent', done && 'bg-success/10')}
        style={{ borderLeftColor: b?.color }}
        data-testid="cal-post"
        data-board={b?.name}
        data-status={done ? 'published' : post.partial ? 'partial' : 'pending'}
      >
        <button onClick={() => onOpenPost(post.key)} className="block w-full min-w-0 py-1 pl-1.5 pr-5 text-left">
          <span className={cn('line-clamp-3 break-words font-semibold leading-tight', done && 'text-muted-foreground line-through')}>{b?.name ?? 'Sin tablero'}</span>
          <span className="mt-1 flex items-center gap-1.5 text-muted-foreground">
            <span className={cn('flex shrink-0 -space-x-2', done && 'opacity-60')}>
              {post.pins.slice(0, 3).map((p) => (
                <span key={p.id} className="h-6 w-4 overflow-hidden rounded-[3px] ring-1 ring-background">
                  <PinImage pin={p} book={p.bookId ? books.get(p.bookId) : undefined} board={b} fixedRatio className="h-full" />
                </span>
              ))}
            </span>
            <span className="truncate tabular-nums">
              {post.pins.length} {post.pins.length === 1 ? 'pin' : 'pines'}
            </span>
            {exported && <FolderDown className="h-3 w-3 shrink-0" aria-label="Exportada" />}
          </span>
        </button>
        <PostPublishedToggle post={post} className={cn('absolute right-1 top-1', !done && !post.partial && 'opacity-0 group-hover/chip:opacity-100 focus-visible:opacity-100')} />
      </div>
    )
  }
  return (
    <div className="grid grid-cols-[1fr_260px] gap-5">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => shift(-1)} aria-label="Mes anterior">
            <ChevronLeft />
          </Button>
          <Button variant="outline" size="icon" onClick={() => shift(1)} aria-label="Mes siguiente">
            <ChevronRight />
          </Button>
          <h2 className="ml-2 text-lg font-semibold capitalize" data-testid="cal-month">
            {MONTHS[month.m - 1]} {month.y}
          </h2>
          <span className="text-sm text-muted-foreground">
            · {inMonth.length} publicaciones · {inMonth.reduce((s, p) => s + p.pins.length, 0)} pines
          </span>
          <Button variant="outline" className="ml-auto" onClick={onRegroup} disabled={!pins.some((p) => p.date && p.status !== 'published')} data-testid="cal-regroup">
            <CalendarDays /> Un tablero por día
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              const [y, m] = today.split('-').map(Number)
              setMonth({ y, m })
            }}
          >
            Hoy
          </Button>
        </div>
        <div className="overflow-hidden rounded-xl border">
          <div className="grid grid-cols-7 border-b bg-muted/50 text-xs font-semibold text-muted-foreground">
            {WEEKDAYS.map((d) => (
              <div key={d} className="px-2 py-2">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {grid.flat().map((day) => {
              const list = byDate.get(day) ?? []
              const outside = !day.startsWith(prefix)
              return (
                <div
                  key={day}
                  onDragOver={(e) => {
                    e.preventDefault()
                    setOver(day)
                  }}
                  onDragLeave={() => setOver((o) => (o === day ? null : o))}
                  onDrop={(e) => void drop(e, day)}
                  className={cn('group/day min-h-[104px] border-b border-r p-1.5 [&:nth-child(7n)]:border-r-0', outside && 'bg-muted/30', over === day && 'bg-primary/10')}
                  data-testid={`cal-day-${day}`}
                >
                  <div className="mb-1 flex items-center">
                    <span className={cn('flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold', day === today ? 'bg-[#e60023] text-white' : outside ? 'text-muted-foreground/60' : '')}>{Number(day.slice(8))}</span>
                  </div>
                  <div className="space-y-1">{list.map((p) => chip(p))}</div>
                </div>
              )
            })}
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Cada recuadro es un tablero entero: todos sus pines se publican ese día. Pulsa uno para exportarlo, marcarlo como publicado o liberar su carpeta. Arrástralo a otro día para moverlo.</p>
      </div>
      <aside
        className={cn('h-fit space-y-2 rounded-xl border bg-card p-3', over === 'none' && 'ring-2 ring-primary')}
        onDragOver={(e) => {
          e.preventDefault()
          setOver('none')
        }}
        onDragLeave={() => setOver((o) => (o === 'none' ? null : o))}
        onDrop={(e) => void drop(e, null)}
        data-testid="cal-unscheduled"
      >
        <div className="text-sm font-semibold">Sin programar ({unscheduled.reduce((s, p) => s + p.pins.length, 0)} pines)</div>
        <p className="text-xs text-muted-foreground">Arrastra un tablero al calendario. Suelta aquí uno para quitarle la fecha.</p>
        <div className="max-h-[640px] space-y-1 overflow-y-auto">{unscheduled.map((p) => chip(p))}</div>
      </aside>
    </div>
  )
}

// ------------------------------------------------------------------ list
export function ListView({ books, onEditPin }: ViewProps) {
  const { boards, pins, updatePin } = usePublications()
  const list = [...pins].sort(comparePins)
  if (!list.length) return <Empty text="Aún no hay pines." />
  return (
    <div className="overflow-hidden rounded-xl border">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
          <tr>
            <th className="px-3 py-2 font-semibold">Fecha</th>
            <th className="px-3 py-2 font-semibold">Pin</th>
            <th className="px-3 py-2 font-semibold">Tablero</th>
            <th className="px-3 py-2 font-semibold">Libro</th>
            <th className="px-3 py-2 font-semibold">Estado</th>
            <th className="px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {list.map((p) => {
            const b = boards.find((x) => x.id === p.boardId)
            const book = p.bookId ? books.get(p.bookId) : undefined
            return (
              <tr key={p.id} className="border-t hover:bg-accent/40" data-testid="list-pin">
                <td className="whitespace-nowrap px-3 py-2 tabular-nums text-muted-foreground">{formatPinDate(p)}</td>
                <td className="px-3 py-2">
                  <button className="flex items-center gap-2.5 text-left font-medium hover:underline" onClick={() => onEditPin({ pin: p })}>
                    <span className="h-12 w-8 shrink-0 overflow-hidden rounded">
                      <PinImage pin={p} book={book} board={b} fixedRatio className="h-full" />
                    </span>
                    <span className="line-clamp-2">{p.title}</span>
                  </button>
                </td>
                <td className="px-3 py-2">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full" style={{ background: b?.color }} />
                    {b?.name}
                  </span>
                </td>
                <td className="max-w-[220px] truncate px-3 py-2 text-muted-foreground">{book?.title ?? '—'}</td>
                <td className="px-3 py-2">
                  <span className="inline-flex items-center gap-2">
                    <PublishedToggle pin={p} />
                    <StatusBadge status={p.status} />
                  </span>
                </td>
                <td className="px-3 py-2 text-right">
                  {p.status !== 'published' && (
                    <Button variant="ghost" size="sm" onClick={() => void updatePin(p.id, { status: 'published' })}>
                      Marcar publicada
                    </Button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function Empty({ text, action }: { text: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed py-16 text-center">
      <LayoutGrid className="h-10 w-10 text-muted-foreground/50" strokeWidth={1.4} />
      <p className="max-w-md text-sm text-muted-foreground">{text}</p>
      {action}
    </div>
  )
}
