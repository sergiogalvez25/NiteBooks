import { join, basename, dirname, extname, resolve, sep } from 'node:path'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  renameSync,
  rmSync,
  readdirSync,
  copyFileSync,
  cpSync,
  statSync
} from 'node:fs'
import { migrateBook } from '../../src/lib/migrations'
import { exportFolderName } from '../../src/lib/metadataExport'
import { buildPages } from '../../src/lib/plan'
import {
  applyBookMarks,
  createBook,
  deriveStatus,
  duplicateBook,
  toLibraryEntry,
  type Book,
  type BookMarks,
  type BookType,
  type LibraryEntry
} from '../../src/lib/model'

export function writeAtomic(file: string, data: string | Buffer): void {
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, data)
  renameSync(tmp, file)
}

export function safeJoin(root: string, rel: string): string {
  const full = resolve(root, rel)
  const r = resolve(root)
  if (full !== r && !full.startsWith(r + sep)) throw new Error('Ruta fuera de la biblioteca')
  return full
}

export class Library {
  constructor(private readonly rootFn: () => string) {}

  get root(): string {
    return this.rootFn()
  }
  get booksDir(): string {
    return join(this.root, 'books')
  }
  get trashDir(): string {
    return join(this.root, 'trash')
  }
  get indexFile(): string {
    return join(this.root, 'library.json')
  }
  /** Readable export folder: <library>/Exportados. */
  get exportsRoot(): string {
    return join(this.root, 'Exportados')
  }

  /**
   * Export folder of a book: <library>/Exportados/<title>. A small marker file remembers which
   * book owns the folder, so two books with the same title never overwrite each other.
   */
  exportDir(book: Book): string {
    const base = exportFolderName(book.metadata?.kdp?.title || 'Libro sin título')
    for (let n = 1; ; n++) {
      const dir = join(this.exportsRoot, n === 1 ? base : `${base} (${n})`)
      const marker = join(dir, '.nitebooks-libro.json')
      let owner: string | null = null
      try {
        owner = JSON.parse(readFileSync(marker, 'utf-8')).bookId
      } catch {
        owner = existsSync(dir) ? 'otro' : null
      }
      if (owner === null || owner === book.id) {
        mkdirSync(dir, { recursive: true })
        if (owner === null) writeFileSync(marker, JSON.stringify({ bookId: book.id }))
        return dir
      }
    }
  }

  /** Folder of the book's latest export (or where the next one will go). */
  exportDirFor(id: string): string {
    const book = this.get(id)
    const last = book.exports?.find((x) => x.file && existsSync(x.file))
    return last ? dirname(last.file) : this.exportDir(book)
  }

  bookDir(id: string, trashed = false): string {
    if (!/^[A-Za-z0-9-]+$/.test(id)) throw new Error('Identificador de libro no válido')
    return join(trashed ? this.trashDir : this.booksDir, id)
  }

  ensure(): void {
    mkdirSync(this.booksDir, { recursive: true })
    mkdirSync(this.trashDir, { recursive: true })
  }

  private readIndex(): LibraryEntry[] {
    try {
      const raw = JSON.parse(readFileSync(this.indexFile, 'utf-8'))
      // entries written before series/volume were indexed: rebuild once from the books
      if (Array.isArray(raw?.books) && raw.books.every((e: LibraryEntry) => e.series !== undefined)) return raw.books
    } catch {
      /* rebuild below */
    }
    return this.rebuildIndex()
  }

  private writeIndex(entries: LibraryEntry[]): void {
    this.ensure()
    writeAtomic(this.indexFile, JSON.stringify({ version: 1, books: entries }, null, 2))
  }

  /** Scan books/ and trash/ to rebuild library.json (recovery). */
  rebuildIndex(): LibraryEntry[] {
    this.ensure()
    const entries: LibraryEntry[] = []
    for (const [dir, trashed] of [
      [this.booksDir, false],
      [this.trashDir, true]
    ] as const) {
      for (const id of readdirSync(dir)) {
        const f = join(dir, id, 'book.json')
        if (!existsSync(f)) continue
        try {
          const b = migrateBook(JSON.parse(readFileSync(f, 'utf-8')))
          const e = toLibraryEntry(b, { hasThumb: existsSync(join(dir, id, 'thumb.png')) })
          if (trashed) e.trashedAt = statSync(f).mtime.toISOString()
          entries.push(e)
        } catch {
          /* skip unreadable */
        }
      }
    }
    this.writeIndex(entries)
    return entries
  }

  list(): LibraryEntry[] {
    return this.readIndex().filter((e) => !e.trashedAt)
  }

  listTrash(): LibraryEntry[] {
    return this.readIndex().filter((e) => !!e.trashedAt)
  }

  private upsertEntry(entry: LibraryEntry): void {
    const all = this.readIndex().filter((e) => e.id !== entry.id)
    all.push(entry)
    this.writeIndex(all)
  }

  get(id: string): Book {
    const f = join(this.bookDir(id), 'book.json')
    if (!existsSync(f)) throw new Error('No se encontró el libro')
    return migrateBook(JSON.parse(readFileSync(f, 'utf-8')))
  }

  private write(book: Book): void {
    const dir = this.bookDir(book.id)
    mkdirSync(join(dir, 'assets'), { recursive: true })
    writeAtomic(join(dir, 'book.json'), JSON.stringify(book, null, 2))
    this.upsertEntry(toLibraryEntry(book, { hasThumb: existsSync(join(dir, 'thumb.png')) }))
  }

  create(type: BookType, title: string): Book {
    this.ensure()
    const b = createBook(type, title)
    b.pages = buildPages(b)
    this.write(b)
    return b
  }

  save(book: Book): LibraryEntry {
    const next: Book = { ...book, updatedAt: new Date().toISOString() }
    next.status = deriveStatus(next)
    this.write(next)
    return this.list().find((e) => e.id === book.id)!
  }

  /** KDP / Etsy / archived marks: written without changing «Modificado» (updatedAt). */
  setMarks(id: string, marks: BookMarks): LibraryEntry {
    const next = applyBookMarks(this.get(id), marks)
    this.write(next)
    return this.readIndex().find((e) => e.id === id)!
  }

  duplicate(id: string): Book {
    const src = this.get(id)
    const copy = duplicateBook(src)
    const srcDir = this.bookDir(id)
    const dstDir = this.bookDir(copy.id)
    mkdirSync(dstDir, { recursive: true })
    if (existsSync(join(srcDir, 'assets'))) cpSync(join(srcDir, 'assets'), join(dstDir, 'assets'), { recursive: true })
    if (existsSync(join(srcDir, 'thumb.png'))) copyFileSync(join(srcDir, 'thumb.png'), join(dstDir, 'thumb.png'))
    this.write(copy)
    return copy
  }

  trash(id: string): void {
    this.ensure()
    const from = this.bookDir(id)
    const to = this.bookDir(id, true)
    if (existsSync(to)) rmSync(to, { recursive: true, force: true })
    renameSync(from, to)
    const all = this.readIndex().map((e) => (e.id === id ? { ...e, trashedAt: new Date().toISOString() } : e))
    this.writeIndex(all)
  }

  restore(id: string): void {
    const from = this.bookDir(id, true)
    const to = this.bookDir(id)
    renameSync(from, to)
    const all = this.readIndex().map((e) => (e.id === id ? { ...e, trashedAt: null } : e))
    this.writeIndex(all)
  }

  purge(id: string): void {
    rmSync(this.bookDir(id, true), { recursive: true, force: true })
    this.writeIndex(this.readIndex().filter((e) => e.id !== id))
  }

  saveThumb(id: string, pngDataUrl: string): void {
    const b64 = pngDataUrl.replace(/^data:image\/png;base64,/, '')
    writeAtomic(join(this.bookDir(id), 'thumb.png'), Buffer.from(b64, 'base64'))
    const all = this.readIndex().map((e) => (e.id === id ? { ...e, hasThumb: true } : e))
    this.writeIndex(all)
  }

  /** Copy an external file into the book's assets folder; returns the relative path ("assets/x.png"). */
  importAsset(id: string, srcPath: string): string {
    const dir = join(this.bookDir(id), 'assets')
    mkdirSync(dir, { recursive: true })
    const ext = extname(srcPath).toLowerCase()
    const base = basename(srcPath, extname(srcPath)).replace(/[^\w-]+/g, '_').slice(0, 40) || 'archivo'
    let name = `${base}${ext}`
    let i = 1
    while (existsSync(join(dir, name))) name = `${base}_${i++}${ext}`
    copyFileSync(srcPath, join(dir, name))
    return `assets/${name}`
  }

  writeAsset(id: string, name: string, data: string | Buffer): string {
    const dir = join(this.bookDir(id), 'assets')
    mkdirSync(dir, { recursive: true })
    const clean = name.replace(/[^\w.-]+/g, '_')
    writeAtomic(join(dir, clean), data)
    return `assets/${clean}`
  }

  absPath(id: string, rel: string): string {
    return safeJoin(this.bookDir(id), rel)
  }
}
