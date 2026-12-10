import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import type { LibraryEntry, PublishChannel } from '@/lib/model'
import { PUBLISH_CHANNEL_LABEL } from '@/lib/model'
import { formatDate } from '@/lib/utils'
import { useApp } from '@/store/app'
import { Button } from './ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Field, Input } from './ui/primitives'

const PLACEHOLDER: Record<PublishChannel, string> = {
  etsy: 'https://www.etsy.com/es/listing/…',
  kdp: 'https://www.amazon.es/dp/…'
}

/** Mark a book as uploaded to a store and keep its product link (pins and exports use it). */
export function StoreLinkDialog({ entry, channel, onClose }: { entry: LibraryEntry; channel: PublishChannel | null; onClose: () => void }) {
  const setMarks = useApp((s) => s.setMarks)
  const [url, setUrl] = useState('')
  const marked = channel ? !!entry.publishing?.[channel] : false
  useEffect(() => {
    if (channel) setUrl(entry.publishing?.links?.[channel] ?? '')
  }, [channel, entry])
  if (!channel) return null
  const label = PUBLISH_CHANNEL_LABEL[channel]
  const bad = !!url.trim() && !/^https?:\/\/\S+$/i.test(url.trim())

  const save = async () => {
    if (bad) return
    await setMarks(entry.id, { [channel]: true, links: { [channel]: url } })
    toast.success(marked ? `Enlace de ${label} guardado` : `Marcado como subido a ${label}`, { description: entry.title })
    onClose()
  }
  const unmark = async () => {
    await setMarks(entry.id, { [channel]: false })
    toast(`Desmarcado de ${label}`, { description: entry.title })
    onClose()
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-[520px]" data-testid="store-dialog">
        <DialogHeader>
          <DialogTitle>{marked ? `Subido a ${label}` : `Marcar como subido a ${label}`}</DialogTitle>
          <DialogDescription>
            «{entry.title}»
            {marked && entry.publishing?.[channel] ? ` · marcado el ${formatDate(entry.publishing[channel]!)}` : ''}
          </DialogDescription>
        </DialogHeader>
        <Field label={`Enlace del libro en ${label} (opcional)`}>
          <Input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={PLACEHOLDER[channel]}
            onKeyDown={(e) => e.key === 'Enter' && void save()}
            autoFocus
            data-testid="store-link"
          />
        </Field>
        {bad ? (
          <p className="text-xs text-destructive">El enlace debe empezar por http:// o https://.</p>
        ) : (
          <p className="text-xs text-muted-foreground">Los pines de Publicaciones que promocionan este libro usarán este enlace si no tienen uno propio, también al exportarlos.</p>
        )}
        <DialogFooter className="sm:justify-between">
          {marked ? (
            <Button variant="ghost" className="text-destructive" onClick={() => void unmark()} data-testid="store-unmark">
              Quitar la marca de {label}
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={() => void save()} disabled={bad} data-testid="store-save">
              {marked ? 'Guardar' : `Marcar como subido a ${label}`}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
