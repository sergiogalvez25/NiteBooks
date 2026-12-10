import { useMemo, useState } from 'react'
import { Search, ArrowDownAZ, Clock, Trash2, Archive, ArrowLeft } from 'lucide-react'
import type { BookStatus, BookType, LibraryEntry, PubFilter } from '@/lib/model'
import { groupBySeries, matchesPublishing } from '@/lib/model'
import { STATUS_LABEL } from '@/lib/model'
import { cn } from '@/lib/utils'
import { useApp } from '@/store/app'
import { BookCard, BookCardSkeleton } from './BookCard'
import { BOOK_TYPES } from './bookTypes'
import { Input } from './ui/primitives'
import { Select } from './ui/select'
import { Button } from './ui/button'
import { TrashDialog } from './TrashDialog'

type SortMode = 'date' | 'name'
const PUB_OPTIONS: { value: PubFilter; label: string }[] = [
  { value: 'all', label: 'Todas las tiendas' },
  { value: 'kdp', label: 'Subidos a KDP' },
  { value: 'etsy', label: 'Subidos a Etsy' },
  { value: 'any', label: 'Subidos a alguna' },
  { value: 'none', label: 'Sin subir' }
]


export function BookGrid({ books, fixedType, empty }: { books: LibraryEntry[]; fixedType?: BookType; empty: React.ReactNode }) {
  const loaded = useApp((s) => s.booksLoaded)
  const trashCount = useApp((s) => s.trash.length)
  const [q, setQ] = useState('')
  const [type, setType] = useState<BookType | 'all'>('all')
  const [status, setStatus] = useState<BookStatus | 'all'>('all')
  const [sort, setSort] = useState<SortMode>('date')
  const [pub, setPub] = useState<PubFilter>('all')
  const [showArchived, setShowArchived] = useState(false)
  const [trashOpen, setTrashOpen] = useState(false)
  const ofType = books.filter((b) => !fixedType || b.type === fixedType)
  const archivedCount = ofType.filter((b) => !!b.archivedAt).length

  const filtered = useMemo(() => {
    const needle = q.trim().toLocaleLowerCase('es')
    return books
      .filter((b) => !!b.archivedAt === showArchived)
      .filter((b) => matchesPublishing(b, pub))
      .filter((b) => (fixedType ? b.type === fixedType : type === 'all' || b.type === type))
      .filter((b) => status === 'all' || b.status === status)
      .filter((b) => !needle || b.title.toLocaleLowerCase('es').includes(needle))
      .sort((a, b) => (sort === 'name' ? a.title.localeCompare(b.title, 'es') : b.updatedAt.localeCompare(a.updatedAt)))
  }, [books, q, type, status, sort, fixedType, pub, showArchived])

  const total = ofType.length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Buscar por título…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar libros" data-testid="book-search" />
        </div>
        {!fixedType && (
          <div className="flex items-center gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Filtrar por tipo">
            {(['all', 'puzzles', 'handwriting', 'coloring'] as const).map((t) => (
              <button
                key={t}
                onClick={() => setType(t)}
                className={cn(
                  'flex items-center gap-1.5 rounded-md px-3 py-1 text-sm font-medium transition-colors',
                  type === t ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {t !== 'all' && (() => {
                  const M = BOOK_TYPES[t]
                  return <M.icon className={cn('h-3.5 w-3.5', M.text)} />
                })()}
                {t === 'all' ? 'Todos' : BOOK_TYPES[t].label}
              </button>
            ))}
          </div>
        )}
        <Select
          className="w-48"
          ariaLabel="Filtrar por estado"
          value={status}
          onValueChange={(v) => setStatus(v)}
          options={[{ value: 'all', label: 'Todos los estados' }, ...(Object.keys(STATUS_LABEL) as BookStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))]}
        />
        <Select className="w-48" ariaLabel="Filtrar por tienda" value={pub} onValueChange={(v) => setPub(v)} options={PUB_OPTIONS} />
        <Select
          className="w-48"
          ariaLabel="Ordenar"
          value={sort}
          onValueChange={(v) => setSort(v)}
          options={[
            { value: 'date', label: <span className="flex items-center gap-2"><Clock className="h-3.5 w-3.5" />Más recientes</span> },
            { value: 'name', label: <span className="flex items-center gap-2"><ArrowDownAZ className="h-3.5 w-3.5" />Nombre (A–Z)</span> }
          ]}
        />
        <div className="flex-1" />
        <Button variant={showArchived ? 'secondary' : 'ghost'} size="sm" onClick={() => setShowArchived((v) => !v)} data-testid="toggle-archived" aria-pressed={showArchived}>
          {showArchived ? <ArrowLeft /> : <Archive />} {showArchived ? 'Volver a los libros' : `Archivados${archivedCount ? ` (${archivedCount})` : ''}`}
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setTrashOpen(true)} data-testid="open-trash">
          <Trash2 /> Papelera{trashCount ? ` (${trashCount})` : ''}
        </Button>
      </div>

      {!loaded ? (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <BookCardSkeleton key={i} />
          ))}
        </div>
      ) : total === 0 ? (
        empty
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed py-16 text-center text-sm text-muted-foreground" data-testid="grid-empty">
          {showArchived && archivedCount === 0
            ? 'No hay libros archivados. Archiva un libro desde su menú «⋯» para quitarlo de la lista sin borrarlo.'
            : 'Ningún libro coincide con la búsqueda o los filtros.'}
        </div>
      ) : showArchived ? (
        // archived books, grouped by series (volume order)
        <div className="space-y-8 animate-fade-in" data-testid="archived-series">
          {groupBySeries(filtered).map((g) => (
            <section key={g.series || '-'} data-testid="series-group" data-series={g.series}>
              <div className="mb-3 flex items-baseline gap-3 border-b pb-2">
                <h2 className="text-base font-semibold" data-testid="series-name">
                  {g.series || 'Sin serie'}
                </h2>
                <span className="text-xs text-muted-foreground">
                  {g.books.length} {g.books.length === 1 ? 'libro' : 'libros'}
                </span>
              </div>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5" data-testid="book-grid">
                {g.books.map((b) => (
                  <BookCard key={b.id} entry={b} />
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-5 animate-fade-in" data-testid="book-grid">
          {filtered.map((b) => (
            <BookCard key={b.id} entry={b} />
          ))}
        </div>
      )}
      <TrashDialog open={trashOpen} onOpenChange={setTrashOpen} />
    </div>
  )
}
