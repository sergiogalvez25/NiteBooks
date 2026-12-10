import { memo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MoreHorizontal, Pencil, Copy, Download, Trash2, Archive, ArchiveRestore, Check } from 'lucide-react'
import { toast } from 'sonner'
import type { LibraryEntry, PublishChannel } from '@/lib/model'
import { PUBLISH_CHANNEL_LABEL, STATUS_LABEL } from '@/lib/model'
import { cn, formatDate } from '@/lib/utils'
import { useApp } from '@/store/app'
import { BOOK_TYPES } from './bookTypes'
import { Badge, Progress } from './ui/primitives'
import { Button } from './ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from './ui/dropdown'
import { ConfirmDialog } from './ui/dialog'
import { ExportDialog } from './ExportDialog'

const STATUS_VARIANT = { draft: 'secondary', in_progress: 'default', complete: 'success', exported: 'success' } as const

export function bookThumbUrl(e: LibraryEntry): string | null {
  if (e.coverFile) return `estudio://book/${e.id}/${e.coverFile}?v=${encodeURIComponent(e.updatedAt)}`
  if (e.hasThumb) return `estudio://book/${e.id}/thumb.png?v=${encodeURIComponent(e.updatedAt)}`
  return null
}

export const BookCard = memo(function BookCard({ entry }: { entry: LibraryEntry }) {
  const nav = useNavigate()
  const meta = BOOK_TYPES[entry.type]
  const { duplicateBook, trashBook, setMarks } = useApp()
  const published = (['kdp', 'etsy'] as PublishChannel[]).filter((ch) => !!entry.publishing?.[ch])
  const archived = !!entry.archivedAt
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [imgError, setImgError] = useState(false)
  const thumb = bookThumbUrl(entry)
  const pct = entry.total ? Math.round((entry.confirmed / entry.total) * 100) : 0
  const open = (step?: number) => nav(`/editor/${entry.id}${step ? `?step=${step}` : ''}`)

  return (
    <div
      className="group relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg focus-within:ring-2 focus-within:ring-ring"
      data-testid="book-card"
      data-book-id={entry.id}
    >
      <button
        className="relative block aspect-[4/3] w-full overflow-hidden bg-muted text-left focus:outline-none"
        onClick={() => open()}
        aria-label={`Abrir ${entry.title}`}
      >
        {thumb && !imgError ? (
          <img src={thumb} alt="" className="h-full w-full object-contain p-3 transition-transform duration-300 group-hover:scale-[1.03]" onError={() => setImgError(true)} />
        ) : (
          <div className={cn('flex h-full w-full items-center justify-center bg-gradient-to-br', meta.gradient)}>
            <meta.icon className={cn('h-14 w-14 opacity-60', meta.text)} strokeWidth={1.4} />
          </div>
        )}
        {(published.length > 0 || archived) && (
          <span className="absolute right-3 top-3 flex gap-1" data-testid="book-marks">
            {published.map((ch) => (
              <span
                key={ch}
                className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm', ch === 'kdp' ? 'bg-amber-600' : 'bg-orange-600')}
                title={`Subido a ${PUBLISH_CHANNEL_LABEL[ch]} el ${formatDate(entry.publishing![ch]!)}`}
              >
                {PUBLISH_CHANNEL_LABEL[ch]}
              </span>
            ))}
            {archived && <span className="rounded-full bg-muted-foreground px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm">Archivado</span>}
          </span>
        )}
        <span className={cn('absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-semibold shadow-sm backdrop-blur', meta.text)}>
          <meta.icon className="h-3.5 w-3.5" />
          {meta.label}
        </span>
      </button>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-semibold leading-snug" title={entry.title} data-testid="book-title">
              {entry.title}
            </h3>
            <p className="mt-0.5 text-xs text-muted-foreground">Modificado {formatDate(entry.updatedAt)}</p>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Acciones del libro" data-testid="book-actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={() => open()}>
                <Pencil /> Abrir / Editar
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={async () => {
                  const b = await duplicateBook(entry.id)
                  toast.success('Libro duplicado', { description: b.metadata.kdp.title })
                }}
              >
                <Copy /> Duplicar
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setExporting(true)}>
                <Download /> Exportar
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {(['kdp', 'etsy'] as PublishChannel[]).map((ch) => {
                const on = !!entry.publishing?.[ch]
                return (
                  <DropdownMenuItem
                    key={ch}
                    data-testid={`mark-${ch}`}
                    onSelect={async () => {
                      await setMarks(entry.id, { [ch]: !on })
                      toast.success(on ? `Desmarcado de ${PUBLISH_CHANNEL_LABEL[ch]}` : `Marcado como subido a ${PUBLISH_CHANNEL_LABEL[ch]}`, { description: entry.title })
                    }}
                  >
                    <Check className={on ? '' : 'invisible'} /> Subido a {PUBLISH_CHANNEL_LABEL[ch]}
                  </DropdownMenuItem>
                )
              })}
              <DropdownMenuItem
                data-testid="mark-archive"
                onSelect={async () => {
                  await setMarks(entry.id, { archived: !archived })
                  toast(archived ? 'Libro desarchivado' : 'Libro archivado', {
                    description: entry.title,
                    action: { label: 'Deshacer', onClick: () => void useApp.getState().setMarks(entry.id, { archived }) }
                  })
                }}
              >
                {archived ? <ArchiveRestore /> : <Archive />} {archived ? 'Desarchivar' : 'Archivar'}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => setConfirmDelete(true)}>
                <Trash2 /> Eliminar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="mt-auto space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <Badge variant={STATUS_VARIANT[entry.status]}>{STATUS_LABEL[entry.status]}</Badge>
            {(entry.status === 'complete' || entry.status === 'exported') && (
              <Button variant="outline" size="sm" className="ml-auto h-7 px-2.5 text-xs" onClick={() => setExporting(true)} data-testid="book-export">
                <Download className="h-3.5 w-3.5" /> Exportar
              </Button>
            )}
            <span className="tabular-nums text-muted-foreground">
              {entry.confirmed}/{entry.total} páginas
            </span>
          </div>
          <Progress value={pct} barClassName={meta.bg} />
        </div>
      </div>
      {exporting && <ExportDialog bookId={entry.id} open={exporting} onOpenChange={setExporting} />}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="¿Mover a la papelera?"
        description={`«${entry.title}» irá a la papelera. Podrás restaurarlo desde allí.`}
        confirmLabel="Mover a la papelera"
        destructive
        onConfirm={async () => {
          await trashBook(entry.id)
          toast('Libro movido a la papelera', {
            action: { label: 'Deshacer', onClick: () => void useApp.getState().restoreBook(entry.id) }
          })
        }}
      />
    </div>
  )
})

export function BookCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <div className="skeleton aspect-[4/3] rounded-none" />
      <div className="space-y-3 p-4">
        <div className="skeleton h-4 w-3/4" />
        <div className="skeleton h-3 w-1/3" />
        <div className="skeleton h-1.5 w-full" />
      </div>
    </div>
  )
}
