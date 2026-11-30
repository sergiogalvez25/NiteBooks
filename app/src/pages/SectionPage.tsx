import { useState } from 'react'
import { useParams, Navigate } from 'react-router-dom'
import { Play } from 'lucide-react'
import type { BookType } from '@/lib/model'
import { useApp } from '@/store/app'
import { BOOK_TYPES } from '@/components/bookTypes'
import { BookGrid } from '@/components/BookGrid'
import { NewBookDialog } from '@/components/NewBookDialog'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { contentKindsFor, KINDS } from '@/lib/kinds'

export default function SectionPage() {
  const { type } = useParams<{ type: BookType }>()
  const books = useApp((s) => s.books)
  const [open, setOpen] = useState(false)
  if (!type || !(type in BOOK_TYPES)) return <Navigate to="/" replace />
  const m = BOOK_TYPES[type]

  return (
    <div className="mx-auto max-w-[1600px] space-y-8 px-10 py-9">
      <header className={cn('relative overflow-hidden rounded-2xl border bg-gradient-to-br p-8', m.gradient)}>
        <div className="relative z-10 flex items-center gap-8">
          <div className={cn('flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-white shadow-lg', m.bg)}>
            <m.icon className="h-8 w-8" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-[28px] font-semibold tracking-tight">{m.label}</h1>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">{m.long}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {contentKindsFor(type).map((k) => (
                <span key={k} className="rounded-full bg-background/80 px-2.5 py-1 text-xs font-medium shadow-sm">
                  {KINDS[k].label}
                </span>
              ))}
            </div>
          </div>
          <Button size="lg" onClick={() => setOpen(true)} data-testid="section-start" className="shadow-md">
            <Play /> Comenzar libro
          </Button>
        </div>
        <m.icon className={cn('absolute -bottom-10 -right-6 h-56 w-56 opacity-[0.07]', m.text)} strokeWidth={1} />
      </header>

      <BookGrid
        books={books}
        fixedType={type}
        empty={
          <div className="rounded-xl border border-dashed py-16 text-center">
            <p className="text-sm text-muted-foreground">Todavía no hay libros de {m.label.toLowerCase()}.</p>
            <Button className="mt-4" variant="outline" onClick={() => setOpen(true)}>
              <Play /> Comenzar el primero
            </Button>
          </div>
        }
      />
      <NewBookDialog open={open} onOpenChange={setOpen} initialType={type} />
    </div>
  )
}
