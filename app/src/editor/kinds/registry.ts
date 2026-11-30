import type { FC } from 'react'
import type { Book, Page, PageKind } from '@/lib/model'
import { backendPost } from '@/lib/backendClient'

export interface KindFormProps {
  page: Page
  book: Book
  setParams: (patch: Record<string, any>) => void
}

export interface GeneratedContent {
  items: any[]
  warnings?: string[]
  /** Params to merge into the page after generating (e.g. the resolved theme). */
  paramsPatch?: Record<string, any>
  [k: string]: any
}

export interface KindEditor {
  Form?: FC<KindFormProps>
  /** Produce `generated` for the page. Absent → page needs no generation. */
  generate?: (page: Page, book: Book) => Promise<GeneratedContent>
  /** Optional validation before generating; return an error message to block. */
  validate?: (page: Page, book: Book) => string | null
}

export const kindEditors: Partial<Record<PageKind, KindEditor>> = {}

export function registerKind(kind: PageKind, ed: KindEditor) {
  kindEditors[kind] = ed
}

/** Default generator call: POST /generate/<kind> with params, seed and puzzle count. */
export function generateViaBackend(kind: string, page: Page, extra: Record<string, any> = {}): Promise<GeneratedContent> {
  return backendPost<GeneratedContent>(`/generate/${kind}`, {
    params: { ...page.params, ...extra },
    seed: page.seed,
    count: page.params.puzzleCount ?? 1
  })
}
