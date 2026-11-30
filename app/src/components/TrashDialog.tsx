import { useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/store/app'
import { formatDate } from '@/lib/utils'
import { BOOK_TYPES } from './bookTypes'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, ConfirmDialog } from './ui/dialog'
import { Button } from './ui/button'

export function TrashDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { trash, restoreBook, purgeBook } = useApp()
  const [purgeId, setPurgeId] = useState<string | null>(null)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Papelera</DialogTitle>
          <DialogDescription>Los libros eliminados se guardan aquí hasta que los borres definitivamente.</DialogDescription>
        </DialogHeader>
        {trash.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">La papelera está vacía.</p>
        ) : (
          <ul className="divide-y rounded-lg border" data-testid="trash-list">
            {trash.map((e) => {
              const m = BOOK_TYPES[e.type]
              return (
                <li key={e.id} className="flex items-center gap-3 px-4 py-3">
                  <m.icon className={`h-4 w-4 ${m.text}`} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{e.title}</div>
                    <div className="text-xs text-muted-foreground">Eliminado {e.trashedAt ? formatDate(e.trashedAt) : ''}</div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await restoreBook(e.id)
                      toast.success('Libro restaurado')
                    }}
                  >
                    <RotateCcw /> Restaurar
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Eliminar definitivamente" onClick={() => setPurgeId(e.id)}>
                    <Trash2 className="text-destructive" />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
        <ConfirmDialog
          open={!!purgeId}
          onOpenChange={(o) => !o && setPurgeId(null)}
          title="¿Eliminar definitivamente?"
          description="Se borrarán el libro, sus imágenes y sus exportaciones. No se puede deshacer."
          confirmLabel="Eliminar para siempre"
          destructive
          onConfirm={async () => {
            if (purgeId) await purgeBook(purgeId)
            setPurgeId(null)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
