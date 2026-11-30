import type { Book, BookType, LibraryEntry } from '../lib/model'
import type { AppSettings, BackendStatus } from './settings'

export type TextResourceKind = 'wordlists' | 'clues'
export type FileResourceKind = 'fonts' | 'svg-assets'
export type JsonResource = 'fonts/fonts.json' | 'svg-assets/assets.json' | 'palettes.json' | 'templates.json'

export interface FileFilter {
  name: string
  extensions: string[]
}

export interface ExportOptionsDTO {
  targets: ('kdp' | 'a4' | 'letter')[]
  includeSolutions: boolean
  singleSided: boolean
  metadata: boolean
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
  files: { target: 'kdp' | 'a4' | 'letter' | 'metadata'; file: string; pageCount: number; validation: ValidationReportDTO | null }[]
}

export interface PrintReadyDTO {
  pageCount: number
  pages: { widthPt: number; heightPt: number }[]
  fonts: string[]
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
    trash(id: string): Promise<void>
    restore(id: string): Promise<void>
    purge(id: string): Promise<void>
    saveThumb(id: string, dataUrl: string): Promise<void>
    importAsset(id: string, srcPath: string): Promise<string>
    writeAsset(id: string, name: string, data: string, encoding: 'utf-8' | 'base64'): Promise<string>
    absPath(id: string, rel: string): Promise<string>
    openFolder(id?: string, sub?: string): Promise<string>
    rootDir(): Promise<string>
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
    onProgress(cb: (msg: string) => void): () => void
  }
  print: {
    ready(payload: PrintReadyDTO): void
    error(message: string): void
  }
  /** Only active when the app runs under e2e tests (ESTUDIO_E2E). */
  test: {
    setNextOpenFile(path: string): Promise<void>
  }
}
