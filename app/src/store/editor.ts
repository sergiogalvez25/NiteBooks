import { create } from 'zustand'
import { toast } from 'sonner'
import type { Book, Page, PageElement, Plan } from '@/lib/model'
import { buildPages } from '@/lib/plan'
import { useApp } from './app'

export type SaveState = 'saved' | 'saving' | 'dirty' | 'error'

interface PageHistory {
  past: Page[]
  future: Page[]
}

const HISTORY_LIMIT = 100

interface EditorState {
  book: Book | null
  loading: boolean
  loadError: string | null
  pageId: string | null
  selectedId: string | null
  saveState: SaveState
  history: Record<string, PageHistory>
  busy: Record<string, string | undefined>

  load(id: string): Promise<void>
  close(): Promise<void>
  /** Change book-level fields (format, metadata…). Not part of page undo history. */
  updateBook(fn: (b: Book) => Book): void
  applyPlan(plan: Plan): void
  setPages(pages: Page[]): void
  updatePage(pageId: string, fn: (p: Page) => Page, opts?: { history?: boolean }): void
  updateElement(pageId: string, elId: string, patch: Partial<PageElement> | ((e: PageElement) => PageElement)): void
  addElement(pageId: string, el: PageElement): void
  removeElement(pageId: string, elId: string): void
  undo(): void
  redo(): void
  canUndo(): boolean
  canRedo(): boolean
  setPage(id: string | null): void
  select(id: string | null): void
  setBusy(pageId: string, label?: string): void
  confirmPage(pageId: string): string | null
  saveNow(): Promise<void>
}

let saveTimer: ReturnType<typeof setTimeout> | null = null
let saving: Promise<void> | null = null

export const useEditor = create<EditorState>((set, get) => {
  const scheduleSave = () => {
    set({ saveState: 'dirty' })
    if (saveTimer) clearTimeout(saveTimer)
    saveTimer = setTimeout(() => void get().saveNow(), 700)
  }

  const commit = (book: Book) => {
    set({ book })
    scheduleSave()
  }

  return {
    book: null,
    loading: false,
    loadError: null,
    pageId: null,
    selectedId: null,
    saveState: 'saved',
    history: {},
    busy: {},

    async load(id) {
      set({ loading: true, loadError: null, book: null, history: {}, selectedId: null, pageId: null, busy: {} })
      try {
        let book = await window.api.library.get(id)
        if (book.pages.length === 0) {
          book = { ...book, pages: buildPages(book) }
          await window.api.library.save(book)
        }
        const first = book.pages.find((p) => p.role === 'content' && p.status !== 'confirmed') ?? book.pages[0]
        set({ book, loading: false, pageId: first?.id ?? null, saveState: 'saved' })
      } catch (e: any) {
        set({ loading: false, loadError: e?.message ?? String(e) })
      }
    },

    async close() {
      await get().saveNow()
      set({ book: null, history: {}, pageId: null, selectedId: null })
      void useApp.getState().refreshBooks()
    },

    updateBook(fn) {
      const b = get().book
      if (!b) return
      commit(fn(b))
    },

    applyPlan(plan) {
      const b = get().book
      if (!b) return
      const next = { ...b, plan }
      next.pages = buildPages(b, plan)
      const pageId = next.pages.some((p) => p.id === get().pageId) ? get().pageId : (next.pages[0]?.id ?? null)
      set({ pageId })
      commit(next)
    },

    setPages(pages) {
      const b = get().book
      if (!b) return
      commit({ ...b, pages: pages.map((p, i) => ({ ...p, index: i + 1 })) })
    },

    updatePage(pageId, fn, opts = { history: true }) {
      const b = get().book
      if (!b) return
      const idx = b.pages.findIndex((p) => p.id === pageId)
      if (idx < 0) return
      const prev = b.pages[idx]
      const next = fn(prev)
      if (next === prev) return
      const pages = b.pages.slice()
      pages[idx] = next
      if (opts.history !== false) {
        const h = get().history[pageId] ?? { past: [], future: [] }
        set({ history: { ...get().history, [pageId]: { past: [...h.past, prev].slice(-HISTORY_LIMIT), future: [] } } })
      }
      commit({ ...b, pages })
    },

    updateElement(pageId, elId, patch) {
      get().updatePage(pageId, (p) => ({
        ...p,
        elements: p.elements.map((e) => (e.id === elId ? (typeof patch === 'function' ? patch(e) : { ...e, ...patch }) : e))
      }))
    },

    addElement(pageId, el) {
      get().updatePage(pageId, (p) => ({ ...p, elements: [...p.elements, el] }))
      set({ selectedId: el.id })
    },

    removeElement(pageId, elId) {
      get().updatePage(pageId, (p) => ({ ...p, elements: p.elements.filter((e) => e.id !== elId) }))
      if (get().selectedId === elId) set({ selectedId: null })
    },

    undo() {
      const { book, pageId, history } = get()
      if (!book || !pageId) return
      const h = history[pageId]
      if (!h?.past.length) return
      const idx = book.pages.findIndex((p) => p.id === pageId)
      const current = book.pages[idx]
      const prev = h.past[h.past.length - 1]
      const pages = book.pages.slice()
      pages[idx] = { ...prev, index: current.index }
      set({ history: { ...history, [pageId]: { past: h.past.slice(0, -1), future: [current, ...h.future] } } })
      commit({ ...book, pages })
    },

    redo() {
      const { book, pageId, history } = get()
      if (!book || !pageId) return
      const h = history[pageId]
      if (!h?.future.length) return
      const idx = book.pages.findIndex((p) => p.id === pageId)
      const current = book.pages[idx]
      const next = h.future[0]
      const pages = book.pages.slice()
      pages[idx] = { ...next, index: current.index }
      set({ history: { ...history, [pageId]: { past: [...h.past, current], future: h.future.slice(1) } } })
      commit({ ...book, pages })
    },

    canUndo() {
      const { pageId, history } = get()
      return !!pageId && !!history[pageId]?.past.length
    },
    canRedo() {
      const { pageId, history } = get()
      return !!pageId && !!history[pageId]?.future.length
    },

    setPage(id) {
      set({ pageId: id, selectedId: null })
    },
    select(id) {
      set({ selectedId: id })
    },
    setBusy(pageId, label) {
      set({ busy: { ...get().busy, [pageId]: label } })
    },

    /** Confirms a page and returns the id of the next pending page (if any). */
    confirmPage(pageId) {
      const b = get().book
      if (!b) return null
      get().updatePage(pageId, (p) => ({ ...p, status: 'confirmed' }))
      const pages = get().book!.pages
      const idx = pages.findIndex((p) => p.id === pageId)
      const page = pages[idx]
      const sameRole = (p: Page) => (page.role === 'content' ? p.role === 'content' : p.role !== 'content')
      const after = pages.slice(idx + 1).find((p) => sameRole(p) && p.status !== 'confirmed')
      const before = pages.slice(0, idx).find((p) => sameRole(p) && p.status !== 'confirmed')
      const next = after ?? before ?? null
      if (next) set({ pageId: next.id, selectedId: null })
      return next?.id ?? null
    },

    async saveNow() {
      if (saveTimer) {
        clearTimeout(saveTimer)
        saveTimer = null
      }
      if (saving) await saving
      const b = get().book
      if (!b || get().saveState === 'saved') return
      set({ saveState: 'saving' })
      saving = (async () => {
        try {
          const entry = await window.api.library.save(b)
          useApp.getState().upsertEntry(entry)
          // A newer edit may have happened while saving.
          if (get().book === b) set({ saveState: 'saved' })
          else scheduleSave()
          const cur = get().book
          if (cur && cur.status !== entry.status && cur === b) set({ book: { ...cur, status: entry.status } })
        } catch (e: any) {
          set({ saveState: 'error' })
          toast.error('No se pudo guardar', { description: e?.message })
        } finally {
          saving = null
        }
      })()
      await saving
    }
  }
})

export function currentPage(): Page | null {
  const { book, pageId } = useEditor.getState()
  return book?.pages.find((p) => p.id === pageId) ?? null
}
