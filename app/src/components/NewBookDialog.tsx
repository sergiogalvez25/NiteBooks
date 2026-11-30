import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { toast } from 'sonner'
import type { BookType } from '@/lib/model'
import { cn } from '@/lib/utils'
import { useApp } from '@/store/app'
import { BOOK_TYPES } from './bookTypes'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from './ui/dialog'
import { Button } from './ui/button'
import { Input, Label, Spinner } from './ui/primitives'

export function NewBookDialog({ open, onOpenChange, initialType }: { open: boolean; onOpenChange: (o: boolean) => void; initialType?: BookType }) {
  const [type, setType] = useState<BookType | null>(initialType ?? null)
  const [title, setTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const createBook = useApp((s) => s.createBook)
  const nav = useNavigate()

  useEffect(() => {
    if (open) {
      setType(initialType ?? null)
      setTitle('')
    }
  }, [open, initialType])

  const submit = async () => {
    if (!type) return
    setBusy(true)
    try {
      const t = title.trim() || `Nuevo libro de ${BOOK_TYPES[type].label.toLowerCase()}`
      const b = await createBook(type, t)
      onOpenChange(false)
      toast.success('Libro creado', { description: t })
      nav(`/editor/${b.id}`)
    } catch (e: any) {
      toast.error('No se pudo crear el libro', { description: e?.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Nuevo libro</DialogTitle>
          <DialogDescription>Elige el tipo de libro. Después podrás planificar las páginas, el formato y el contenido.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-3" role="radiogroup" aria-label="Tipo de libro">
          {Object.values(BOOK_TYPES).map((m) => (
            <button
              key={m.type}
              role="radio"
              aria-checked={type === m.type}
              data-testid={`new-book-type-${m.type}`}
              onClick={() => setType(m.type)}
              className={cn(
                'group flex flex-col items-start gap-3 rounded-xl border-2 p-4 text-left transition-all hover:shadow-md',
                type === m.type ? cn('border-transparent ring-2', m.ring, m.softBg) : 'border-border hover:border-muted-foreground/30'
              )}
            >
              <div className={cn('flex h-10 w-10 items-center justify-center rounded-lg text-white shadow-sm', m.bg)}>
                <m.icon className="h-5 w-5" />
              </div>
              <div>
                <div className="font-semibold">{m.label}</div>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{m.description}</p>
              </div>
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-book-title">Título (puedes cambiarlo después)</Label>
          <Input
            id="new-book-title"
            data-testid="new-book-title"
            placeholder="Por ejemplo: Sopas de letras para mayores, volumen 1"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && submit()}
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={!type || busy} data-testid="new-book-create">
            {busy ? <Spinner /> : <ArrowRight />} Crear y abrir el editor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
