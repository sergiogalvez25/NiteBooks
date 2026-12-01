import { create } from 'zustand'
import { EMPTY_CATALOG, normalizeCatalogState, type CatalogItem, type FastCatalogState } from '@/lib/fastbookCatalog'

interface Store extends FastCatalogState {
  loaded: boolean
  load(): Promise<void>
  archive(ids: string[]): Promise<void>
  restore(id: string): Promise<void>
  addBooks(items: CatalogItem[]): Promise<void>
  removeBook(id: string): Promise<void>
}

async function persist(s: FastCatalogState) {
  await window.api.resources.writeJson('fastbooks.json', { archived: s.archived, books: s.books })
}

/** User catalogue state (archived ids and uploaded books), saved in the library. */
export const useFastCatalog = create<Store>((set, get) => ({
  ...EMPTY_CATALOG,
  loaded: false,
  async load() {
    const raw = await window.api.resources.readJson<unknown>('fastbooks.json').catch(() => null)
    set({ ...normalizeCatalogState(raw), loaded: true })
  },
  async archive(ids) {
    const archived = [...new Set([...get().archived, ...ids])]
    set({ archived })
    await persist({ archived, books: get().books })
  },
  async restore(id) {
    const archived = get().archived.filter((x) => x !== id)
    set({ archived })
    await persist({ archived, books: get().books })
  },
  async addBooks(items) {
    const books = [...get().books, ...items]
    set({ books })
    await persist({ archived: get().archived, books })
  },
  async removeBook(id) {
    const books = get().books.filter((b) => b.id !== id)
    const archived = get().archived.filter((x) => x !== id)
    set({ books, archived })
    await persist({ archived, books })
  }
}))
