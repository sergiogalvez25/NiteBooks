import { create } from 'zustand'
import {
  BOARD_COLORS,
  DEFAULT_TIME,
  EMPTY_PUBLICATIONS,
  applyImport,
  newId,
  normalizePublications,
  type Pin,
  type PinBoard,
  type PlanImportResult,
  type PublicationsState
} from '@/lib/publications'

interface Store extends PublicationsState {
  loaded: boolean
  load(): Promise<void>
  addBoard(b: Pick<PinBoard, 'name' | 'description'> & Partial<Pick<PinBoard, 'color'>>): Promise<PinBoard>
  updateBoard(id: string, patch: Partial<Omit<PinBoard, 'id' | 'createdAt'>>): Promise<void>
  /** Deletes the board and its pins. */
  deleteBoard(id: string): Promise<void>
  addPin(p: Partial<Pin> & Pick<Pin, 'boardId' | 'title'>): Promise<Pin>
  updatePin(id: string, patch: Partial<Omit<Pin, 'id' | 'createdAt'>>): Promise<void>
  /** Same patch on several pins (a whole board publication). */
  updatePins(ids: string[], patch: Partial<Omit<Pin, 'id' | 'createdAt'>> | ((p: Pin) => Partial<Pin>)): Promise<void>
  /** Replaces every pin (calendar re-planning). */
  setPins(pins: Pin[]): Promise<void>
  deletePin(id: string): Promise<void>
  duplicatePin(id: string): Promise<Pin | null>
  importPlan(r: PlanImportResult): Promise<void>
}

async function persist(s: PublicationsState) {
  await window.api.resources.writeJson('publications.json', { version: 1, boards: s.boards, pins: s.pins })
}

const stamp = () => new Date().toISOString()

/** Pinterest boards, pins and calendar, saved in <library>/resources/publications.json. */
export const usePublications = create<Store>((set, get) => {
  const commit = async (next: PublicationsState) => {
    set({ boards: next.boards, pins: next.pins })
    await persist(next)
  }
  const state = (): PublicationsState => ({ version: 1, boards: get().boards, pins: get().pins })
  return {
    ...EMPTY_PUBLICATIONS,
    loaded: false,
    async load() {
      const raw = await window.api.resources.readJson<unknown>('publications.json').catch(() => null)
      set({ ...normalizePublications(raw), loaded: true })
    },
    async addBoard(b) {
      const board: PinBoard = {
        id: newId('board'),
        name: b.name.trim(),
        description: b.description ?? '',
        color: b.color ?? BOARD_COLORS[get().boards.length % BOARD_COLORS.length],
        createdAt: stamp()
      }
      await commit({ ...state(), boards: [...get().boards, board] })
      return board
    },
    async updateBoard(id, patch) {
      await commit({ ...state(), boards: get().boards.map((b) => (b.id === id ? { ...b, ...patch } : b)) })
    },
    async deleteBoard(id) {
      await commit({ version: 1, boards: get().boards.filter((b) => b.id !== id), pins: get().pins.filter((p) => p.boardId !== id) })
    },
    async addPin(p) {
      const now = stamp()
      const pin: Pin = {
        description: '',
        link: '',
        altText: '',
        hashtags: [],
        bookId: null,
        image: null,
        date: null,
        time: DEFAULT_TIME,
        status: p.date ? 'scheduled' : 'idea',
        notes: '',
        ...p,
        id: newId('pin'),
        createdAt: now,
        updatedAt: now
      }
      await commit({ ...state(), pins: [...get().pins, pin] })
      return pin
    },
    async updatePin(id, patch) {
      await commit({ ...state(), pins: get().pins.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: stamp() } : p)) })
    },
    async updatePins(ids, patch) {
      const set = new Set(ids)
      const now = stamp()
      await commit({ ...state(), pins: get().pins.map((p) => (set.has(p.id) ? { ...p, ...(typeof patch === 'function' ? patch(p) : patch), updatedAt: now } : p)) })
    },
    async setPins(pins) {
      await commit({ ...state(), pins })
    },
    async deletePin(id) {
      await commit({ ...state(), pins: get().pins.filter((p) => p.id !== id) })
    },
    async duplicatePin(id) {
      const src = get().pins.find((p) => p.id === id)
      if (!src) return null
      const now = stamp()
      const copy: Pin = { ...src, id: newId('pin'), title: `${src.title} (copia)`.slice(0, 100), date: null, status: 'idea', createdAt: now, updatedAt: now }
      await commit({ ...state(), pins: [...get().pins, copy] })
      return copy
    },
    async importPlan(r) {
      await commit(applyImport(state(), r))
    }
  }
})
