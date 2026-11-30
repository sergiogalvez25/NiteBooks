import type { Book, BookFormat, Page } from '@/lib/model'
import type { PageGeometry, Rect } from '@/lib/geometry'

export type RenderMode = 'editor' | 'print' | 'thumb'

/** Everything a content renderer needs. Coordinates are in pt, relative to the live area. */
export interface RenderCtx {
  book: Book
  page: Page
  format: BookFormat
  geom: PageGeometry
  mode: RenderMode
  /** Physical page index in the output. */
  physicalIndex: number
}

export interface ContentProps {
  ctx: RenderCtx
  rect: Rect
}

export const INK = '#111111'
export const GRAY = '#9a9a9a'
export const LIGHT = '#d0d0d0'

/** Line width never below the KDP printing minimum. */
export function lw(pt: number): number {
  return Math.max(0.5, pt)
}

export function accent(format: BookFormat): string {
  return format.colorMode === 'color' ? format.palette[1] || '#555555' : '#555555'
}
