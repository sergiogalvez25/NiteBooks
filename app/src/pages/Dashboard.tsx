import { useState } from 'react'
import { Plus, BookOpen, Sparkles, FolderOpen } from 'lucide-react'
import { useApp } from '@/store/app'
import { Button } from '@/components/ui/button'
import { BookGrid } from '@/components/BookGrid'
import { NewBookDialog } from '@/components/NewBookDialog'
import { BOOK_TYPES } from '@/components/bookTypes'
import { cn } from '@/lib/utils'

export default function Dashboard() {
  const books = useApp((s) => s.books)
  const [open, setOpen] = useState(false)
  const active = books.filter((b) => !b.archivedAt)
  const stats = {
    total: active.length,
    progress: active.filter((b) => b.status === 'in_progress').length,
    exported: active.filter((b) => b.status === 'exported').length,
    kdp: books.filter((b) => !!b.publishing?.kdp).length,
    etsy: books.filter((b) => !!b.publishing?.etsy).length
  }

  return (
    <div className="mx-auto max-w-[1600px] space-y-8 px-10 py-9">
      <header className="flex items-end justify-between gap-6">
        <div>
          <h1 className="text-[28px] font-semibold tracking-tight">Tus libros</h1>
          <p className="mt-1 text-sm text-muted-foreground">Diseña, genera y exporta libros de actividades para KDP, Etsy y Gumroad.</p>
        </div>
        <div className="flex gap-2">
          <Button size="lg" variant="outline" onClick={() => void window.api.library.openFolder(undefined, 'exports')} data-testid="open-exports">
            <FolderOpen /> Carpeta de exportados
          </Button>
          <Button size="lg" onClick={() => setOpen(true)} data-testid="new-book" className="shadow-md">
            <Plus /> Nuevo libro
          </Button>
        </div>
      </header>

      {books.length > 0 && (
        <div className="grid grid-cols-5 gap-4">
          {[
            { label: 'Libros', value: stats.total },
            { label: 'En curso', value: stats.progress },
            { label: 'Exportados', value: stats.exported },
            { label: 'En KDP', value: stats.kdp },
            { label: 'En Etsy', value: stats.etsy }
          ].map((s) => (
            <div key={s.label} className="rounded-xl border bg-card px-5 py-4 shadow-sm">
              <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{s.label}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">{s.value}</div>
            </div>
          ))}
        </div>
      )}

      <BookGrid
        books={books}
        empty={
          <div className="flex flex-col items-center rounded-2xl border border-dashed bg-gradient-to-b from-primary/5 to-transparent px-8 py-20 text-center" data-testid="empty-state">
            <div className="relative mb-6">
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-puzzles text-white shadow-xl">
                <BookOpen className="h-10 w-10" />
              </div>
              <Sparkles className="absolute -right-3 -top-3 h-6 w-6 text-coloring" />
            </div>
            <h2 className="text-xl font-semibold">Crea tu primer libro</h2>
            <p className="mt-2 max-w-md text-sm text-muted-foreground">
              Elige pasatiempos, caligrafía o colorear. El editor te guía página a página: generar, revisar, colocar y confirmar.
            </p>
            <div className="mt-8 flex gap-3">
              {Object.values(BOOK_TYPES).map((m) => (
                <div key={m.type} className={cn('flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium', m.softBg, m.text)}>
                  <m.icon className="h-3.5 w-3.5" /> {m.label}
                </div>
              ))}
            </div>
            <Button size="lg" className="mt-8" onClick={() => setOpen(true)}>
              <Plus /> Nuevo libro
            </Button>
          </div>
        }
      />
      <NewBookDialog open={open} onOpenChange={setOpen} />
    </div>
  )
}
