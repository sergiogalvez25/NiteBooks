import type { Book, BookMarks, BookType, LibraryEntry } from '../lib/model'
import type { AppSettings, BackendStatus } from './settings'

export type TextResourceKind = 'wordlists' | 'clues'
export type FileResourceKind = 'fonts' | 'svg-assets'
export type JsonResource = 'fonts/fonts.json' | 'svg-assets/assets.json' | 'palettes.json' | 'templates.json' | 'fastbooks.json' | 'publications.json'

export interface FileFilter {
  name: string
  extensions: string[]
}

export interface ExportOptionsDTO {
  targets: ('kdp' | 'cover' | 'a4' | 'letter')[]
  includeSolutions: boolean
  singleSided: boolean
  metadata: boolean
  printableCover?: boolean
  printableThanks?: boolean
}

export interface ValidationReportDTO {
  ok: boolean
  pageCount: number
  pages: { index: number; widthPt: number; heightPt: number; ok: boolean }[]
  fonts: { name: string; embedded: boolean }[]
  errors: string[]
  warnings: string[]
}

export interface ExportResultDTO {
  ok: boolean
  files: { target: 'kdp' | 'cover' | 'a4' | 'letter' | 'metadata' | 'images' | 'etsy'; file: string; pageCount: number; validation: ValidationReportDTO | null; note?: string }[]
}

export interface PrintReadyDTO {
  pageCount: number
  pages: { widthPt: number; heightPt: number }[]
  fonts: string[]
}

export interface LexiconEntry {
  w: string
  /** 1 easy · 2 medium · 3 hard */
  l: 1 | 2 | 3
  /** Short clues (<= 22 chars, arrowwords) */
  short: string[]
  /** Descriptive clues (crosswords) */
  long: string[]
}

export interface LexiconThemeInfo {
  id: string
  name: string
  group: string
  words: number
  levels: number[]
  clues: number
}

export interface LexiconIndex {
  version: number
  license: string
  themes: LexiconThemeInfo[]
}

export interface LexiconTheme {
  id: string
  name: string
  group: string
  license: string
  words: LexiconEntry[]
}

/** Phrase for handwriting practice: Tatoeba sentence id, text and level (1 short … 3 long). */
export interface PhraseEntry {
  id: number
  t: string
  l: number
}

export interface PhraseBank {
  license?: string
  attribution?: string
  phrases: PhraseEntry[]
}

export interface Api {
  app: { info(): Promise<{ version: string; e2e: boolean; platform: string }> }
  settings: {
    get(): Promise<AppSettings>
    set(patch: Partial<AppSettings>): Promise<AppSettings>
  }
  backend: {
    status(): Promise<BackendStatus>
    restart(): Promise<void>
    onStatus(cb: (s: BackendStatus) => void): () => void
  }
  library: {
    list(): Promise<LibraryEntry[]>
    listTrash(): Promise<LibraryEntry[]>
    get(id: string): Promise<Book>
    create(type: BookType, title: string): Promise<Book>
    save(book: Book): Promise<LibraryEntry>
    duplicate(id: string): Promise<Book>
    /** Uploaded to KDP / Etsy and archived marks (does not change «Modificado»). */
    setMarks(id: string, marks: BookMarks): Promise<LibraryEntry>
    trash(id: string): Promise<void>
    restore(id: string): Promise<void>
    purge(id: string): Promise<void>
    saveThumb(id: string, dataUrl: string): Promise<void>
    importAsset(id: string, srcPath: string): Promise<string>
    writeAsset(id: string, name: string, data: string, encoding: 'utf-8' | 'base64'): Promise<string>
    absPath(id: string, rel: string): Promise<string>
    openFolder(id?: string, sub?: string): Promise<string>
    rootDir(): Promise<string>
    /** Size of the library folder by part, and the free space of its disk. */
    diskUsage(): Promise<DiskUsage>
  }
  resources: {
    listText(kind: TextResourceKind): Promise<{ id: string; name: string; count: number }[]>
    readText(kind: TextResourceKind, id: string): Promise<string>
    writeText(kind: TextResourceKind, id: string, content: string): Promise<string>
    deleteText(kind: TextResourceKind, id: string): Promise<void>
    importText(kind: TextResourceKind, src: string): Promise<string>
    exportText(kind: TextResourceKind, id: string, dest: string): Promise<void>
    readJson<T = any>(file: JsonResource): Promise<T>
    writeJson(file: JsonResource, data: unknown): Promise<void>
    markRemoved(file: JsonResource, id: string): Promise<void>
    importFile(kind: FileResourceKind, src: string): Promise<string>
    deleteFile(kind: FileResourceKind, name: string): Promise<void>
    readFileText(rel: string): Promise<string>
  }
  dialog: {
    openFile(opts: { title?: string; filters?: FileFilter[]; multi?: boolean }): Promise<string[]>
    saveFile(opts: { title?: string; defaultPath?: string; filters?: FileFilter[] }): Promise<string | null>
    selectFolder(title?: string): Promise<string | null>
  }
  shell: { openPath(p: string): Promise<string>; showItem(p: string): Promise<void> }
  exporter: {
    run(bookId: string, opts: ExportOptionsDTO): Promise<ExportResultDTO>
    /** Saves sample images (Imágenes) or the Etsy pack (Etsy) next to the PDFs. */
    pack(bookId: string, kind: 'images' | 'etsy', images: { name: string; dataUrl: string }[]): Promise<ExportResultDTO['files']>
    onProgress(cb: (msg: string) => void): () => void
  }
  print: {
    ready(payload: PrintReadyDTO): void
    error(message: string): void
  }
  lexicon: {
    index(): Promise<LexiconIndex>
    theme(id: string): Promise<LexiconTheme>
    phrases(): Promise<PhraseBank>
  }
  publications: {
    /** Images in the book's "Imágenes" export folder (sales material), as estudio:// URLs. */
    bookImages(bookId: string): Promise<{ name: string; url: string; file: string }[]>
    /** Writes a plan (JSON or CSV) chosen with dialog.saveFile. */
    saveText(dest: string, content: string): Promise<void>
    /** Writes each board publication to <library>/Pinterest/<folder>: its images and «Publicaciones.txt». */
    exportPosts(posts: PinPostExport[]): Promise<{ root: string; dirs: string[] }>
    /** Exported publications (<library>/Pinterest) and the size of the old Exportados/Pinterest. */
    folders(): Promise<{ root: string; folders: { name: string; bytes: number }[]; legacyBytes: number }>
    /** Deletes exported publications (and the old Exportados/Pinterest with legacy). */
    removeFolders(names: string[], legacy?: boolean): Promise<void>
    /** Opens a folder inside the library. */
    openFolder(dir: string): Promise<string>
  }
  usage: {
    set(bookId: string, pageId: string, words: string[], clues: string[]): Promise<void>
    counts(excludeBookId?: string): Promise<{ words: Record<string, number>; clues: Record<string, number> }>
  }
  /** Only active when the app runs under e2e tests (ESTUDIO_E2E). */
  test: {
    setNextOpenFile(path: string): Promise<void>
  }
}

export interface DiskUsage {
  root: string
  total: number
  parts: { books: number; exports: number; pinterest: number; trash: number; other: number }
  disk: { free: number; size: number } | null
}

/** One board publication ready to upload by hand (see Publicaciones → Exportar). */
export interface PinPostExport {
  /** Folder name under <library>/Pinterest ("2026-12-11 - Tablero"). */
  folder: string
  /** Images to copy (absolute paths inside Exportados) and their names in the folder. */
  images: { src: string; name: string }[]
  text: string
}
