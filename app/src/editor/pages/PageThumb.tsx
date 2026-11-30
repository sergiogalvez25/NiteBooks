import { memo } from 'react'
import type { Book, BookFormat, Page } from '@/lib/model'
import { kdpGeometry } from '@/lib/geometry'
import { PageSvg } from '@/render/PageSvg'

/** Small rendered page. Re-renders only when the page or the format changes. */
export const PageThumb = memo(
  function PageThumb({ book, page, width, total }: { book: Book; page: Page; width: number; total: number; format: BookFormat }) {
    const geom = kdpGeometry(book.format, total, page.index)
    return <PageSvg book={book} page={page} geom={geom} physicalIndex={page.index} mode="thumb" pixelWidth={width} />
  },
  (a, b) =>
    a.page === b.page &&
    a.format === b.format &&
    a.width === b.width &&
    a.total === b.total &&
    // Solution pages depend on other pages' content.
    (a.page.role !== 'solution' || a.book.pages === b.book.pages)
)
