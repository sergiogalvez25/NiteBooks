import { create } from 'zustand'
import type { AppSettings, BackendStatus } from '@/shared/settings'
import type { Book, BookMarks, BookType, LibraryEntry } from '@/lib/model'

interface AppState {
  settings: AppSettings | null
  backend: BackendStatus
  books: LibraryEntry[]
  trash: LibraryEntry[]
  booksLoaded: boolean
  init(): Promise<void>
  setSettings(patch: Partial<AppSettings>): Promise<void>
  refreshBooks(): Promise<void>
  createBook(type: BookType, title: string): Promise<Book>
  duplicateBook(id: string): Promise<Book>
  trashBook(id: string): Promise<void>
  restoreBook(id: string): Promise<void>
  purgeBook(id: string): Promise<void>
  setMarks(id: string, marks: BookMarks): Promise<LibraryEntry>
  upsertEntry(e: LibraryEntry): void
}

export const useApp = create<AppState>((set, get) => ({
  settings: null,
  backend: { state: 'starting', port: null, attempts: 0 },
  books: [],
  trash: [],
  booksLoaded: false,

  async init() {
    const [settings, backend] = await Promise.all([window.api.settings.get(), window.api.backend.status()])
    set({ settings, backend })
    applyTheme(settings.theme)
    window.api.backend.onStatus((s) => set({ backend: s }))
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      const s = get().settings
      if (s) applyTheme(s.theme)
    })
    await get().refreshBooks()
  },

  async setSettings(patch) {
    const settings = await window.api.settings.set(patch)
    set({ settings })
    applyTheme(settings.theme)
    if (patch.libraryDir) await get().refreshBooks()
  },

  async refreshBooks() {
    const [books, trash] = await Promise.all([window.api.library.list(), window.api.library.listTrash()])
    set({ books, trash, booksLoaded: true })
  },

  async createBook(type, title) {
    const b = await window.api.library.create(type, title)
    await get().refreshBooks()
    return b
  },
  async duplicateBook(id) {
    const b = await window.api.library.duplicate(id)
    await get().refreshBooks()
    return b
  },
  async trashBook(id) {
    await window.api.library.trash(id)
    await get().refreshBooks()
  },
  async restoreBook(id) {
    await window.api.library.restore(id)
    await get().refreshBooks()
  },
  async purgeBook(id) {
    await window.api.library.purge(id)
    await get().refreshBooks()
  },
  async setMarks(id, marks) {
    const e = await window.api.library.setMarks(id, marks)
    set({ books: get().books.map((b) => (b.id === id ? e : b)) })
    return e
  },
  upsertEntry(e) {
    set({ books: [...get().books.filter((b) => b.id !== e.id), e] })
  }
}))

export function applyTheme(mode: AppSettings['theme']) {
  const dark = mode === 'dark' || (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}
