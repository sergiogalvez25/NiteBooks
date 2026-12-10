import { useEffect, useMemo, useState } from 'react'
import { CalendarDays, FolderDown, FolderOpen, LayoutGrid, Trash2 } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Field, Input } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import type { LibraryEntry } from '@/lib/model'
import { addDays, DEFAULT_TIME, todayLocal } from '@/lib/publications'
import { boardPosts, postKey, regroupByBoard } from '@/lib/boardPosts'
import { cn } from '@/lib/utils'
import { useApp } from '@/store/app'
import { usePublications } from '@/store/publications'
import type { PinDialogTarget } from './dialogs'
import { PostPublishedToggle } from './views'
import { PinImage, PublishedToggle, StatusBadge, exportPostsWithToast, formatBytes, formatPinDate, freePostFolders, postFolder, usePinterestFolders } from './shared'

/** One board publication: its pins, export, «published» mark and freeing its folder. */
export function PostDialog({
  postKey: initialKey,
  onClose,
  onEditPin,
  onOpenBoard
}: {
  postKey: string | null
  onClose: () => void
  onEditPin: (t: PinDialogTarget) => void
  onOpenBoard: (boardId: string) => void
}) {
  const { boards, pins, updatePins } = usePublications()
  const books = useApp((s) => s.books)
  const { root, sizes } = usePinterestFolders()
  // the key changes when the publication moves to another day
  const [key, setKey] = useState(initialKey)
  useEffect(() => setKey(initialKey), [initialKey])
  const post = useMemo(() => boardPosts(pins).find((p) => p.key === key) ?? null, [pins, key])
  if (!post) return null
  const board = boards.find((b) => b.id === post.boardId)
  const folder = postFolder(post, boards)
  const size = sizes[folder]
  const exported = size !== undefined
  const bookMap = new Map<string, LibraryEntry>(books.map((b) => [b.id, b]))
  const move = async (date: string | null, time = post.time) => {
    await updatePins(
      post.pins.map((p) => p.id),
      (p) => ({ date, time, status: date ? (p.status === 'idea' ? 'scheduled' : p.status) : p.status === 'scheduled' ? 'ready' : p.status })
    )
    setKey(postKey(post.boardId, date))
  }

  return (
    <Dialog open={!!initialKey} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex max-h-[88vh] max-w-[720px] flex-col" data-testid="post-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full" style={{ background: board?.color }} />
            {board?.name ?? 'Sin tablero'}
          </DialogTitle>
          <DialogDescription>
            Publicación del tablero entero: {post.pins.length} pines {post.date ? `el ${formatPinDate(post)}` : 'sin fecha'}.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-3">
          <Field label="Día">
            <Input type="date" value={post.date ?? ''} onChange={(e) => void move(e.target.value || null)} className="w-[160px]" data-testid="post-date" />
          </Field>
          <Field label="Hora">
            <Input type="time" value={post.time} onChange={(e) => void move(post.date, e.target.value || DEFAULT_TIME)} className="w-[110px]" />
          </Field>
          <label className="mb-2 ml-auto flex items-center gap-2 text-sm font-medium">
            <PostPublishedToggle post={post} /> {post.published ? 'Publicada en Pinterest' : post.partial ? 'Publicada en parte' : 'Marcar como publicada'}
          </label>
        </div>

        {post.published && exported && (
          <div className="flex items-center gap-3 rounded-lg border border-success/40 bg-success/10 p-3 text-sm" data-testid="post-free-hint">
            <span className="flex-1">Ya está publicada. Su carpeta exportada ocupa {formatBytes(size)}: puedes liberar ese espacio.</span>
            <Button size="sm" variant="outline" onClick={() => void freePostFolders([folder])} data-testid="post-free-hint-button">
              <Trash2 /> Liberar espacio
            </Button>
          </div>
        )}

        <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1">
          {post.pins.map((p, i) => {
            const book = p.bookId ? bookMap.get(p.bookId) : undefined
            return (
              <div key={p.id} className={cn('flex items-center gap-3 rounded-lg border p-2', p.status === 'published' && 'bg-success/5')} data-testid="post-pin">
                <span className="w-5 text-right text-xs font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                <span className="h-14 w-10 shrink-0 overflow-hidden rounded">
                  <PinImage pin={p} book={book} board={board} fixedRatio className="h-full" />
                </span>
                <button
                  className="min-w-0 flex-1 text-left"
                  onClick={() => {
                    onClose()
                    onEditPin({ pin: p })
                  }}
                >
                  <span className="line-clamp-1 text-sm font-medium hover:underline">{p.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{book?.title ?? 'Sin libro'}</span>
                </button>
                <StatusBadge status={p.status} />
                <PublishedToggle pin={p} />
              </div>
            )
          })}
        </div>

        <DialogFooter className="sm:justify-between">
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                onClose()
                onOpenBoard(post.boardId)
              }}
            >
              <LayoutGrid /> Ver tablero
            </Button>
            {exported && (
              <Button variant="ghost" className="text-destructive" onClick={() => void freePostFolders([folder])} data-testid="post-free">
                <Trash2 /> Liberar espacio ({formatBytes(size)})
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            {exported && (
              <Button variant="outline" onClick={() => void window.api.publications.openFolder(`${root}/${folder}`)}>
                <FolderOpen /> Abrir carpeta
              </Button>
            )}
            <Button onClick={() => void exportPostsWithToast([post], boards, books)} data-testid="post-export">
              <FolderDown /> {exported ? 'Exportar otra vez' : 'Exportar publicación'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Re-plans the pending pins as one whole board per day. */
export function RegroupDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { pins, setPins } = usePublications()
  const [start, setStart] = useState(addDays(todayLocal(), 1))
  const [every, setEvery] = useState('1')
  const [time, setTime] = useState(DEFAULT_TIME)
  useEffect(() => {
    if (open) setStart(addDays(todayLocal(), 1))
  }, [open])
  const next = useMemo(() => (open && start ? regroupByBoard(pins, { start, everyDays: Number(every), time }) : pins), [open, pins, start, every, time])
  const planned = boardPosts(next).filter((p) => p.date && !p.published)
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[520px]" data-testid="regroup-dialog">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CalendarDays className="h-5 w-5" /> Un tablero por día
          </DialogTitle>
          <DialogDescription>
            Los pines programados que aún no has publicado se juntan por tablero: cada tablero se publica entero en un solo día. Los publicados y los que no tienen fecha no se mueven.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-3">
          <Field label="Empezar el">
            <Input type="date" value={start} onChange={(e) => setStart(e.target.value)} data-testid="regroup-start" />
          </Field>
          <Field label="Un tablero cada">
            <Select
              value={every}
              onValueChange={setEvery}
              ariaLabel="Días entre tableros"
              options={[
                { value: '1', label: '1 día' },
                { value: '2', label: '2 días' },
                { value: '3', label: '3 días' },
                { value: '7', label: 'semana' }
              ]}
            />
          </Field>
          <Field label="Hora">
            <Input type="time" value={time} onChange={(e) => setTime(e.target.value || DEFAULT_TIME)} />
          </Field>
        </div>
        {planned.length > 0 && (
          <p className="text-sm text-muted-foreground">
            {planned.length} tableros, del {formatPinDate(planned[0]).split(' · ')[0]} al {formatPinDate(planned[planned.length - 1]).split(' · ')[0]}.
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            disabled={!start || !planned.length}
            onClick={async () => {
              await setPins(next)
              onClose()
            }}
            data-testid="regroup-apply"
          >
            Reorganizar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
