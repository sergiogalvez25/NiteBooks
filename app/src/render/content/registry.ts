import type { ReactNode } from 'react'
import type { PageKind } from '@/lib/model'
import type { ContentProps } from '../context'

export interface ItemProps extends ContentProps {
  item: any
  /** Index of the item in the page (perPage > 1). */
  index: number
}

export interface ContentRenderer {
  /** Draw one puzzle/drawing inside rect. */
  render(p: ItemProps): ReactNode
  /** Draw the solution of one puzzle inside rect (solution pages). */
  solution?(p: ItemProps): ReactNode
}

export const contentRegistry: Partial<Record<PageKind, ContentRenderer>> = {}

export function registerContent(kind: PageKind, r: ContentRenderer) {
  contentRegistry[kind] = r
}
