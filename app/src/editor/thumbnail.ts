import { createElement, useEffect } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { useEditor } from '@/store/editor'
import { kdpGeometry } from '@/lib/geometry'
import type { Book } from '@/lib/model'
import { PageSvg } from '@/render/PageSvg'
import { CoverSvg } from '@/render/cover'

/** Pick the most representative page for the dashboard thumbnail. */
function thumbPage(book: Book) {
  return book.pages.find((p) => p.role === 'content' && p.generated) ?? book.pages.find((p) => p.kind === 'title_page') ?? book.pages[0]
}

export async function renderThumbnail(book: Book, widthPx = 420): Promise<string | null> {
  // A generated cover is the best thumbnail; otherwise the first generated page.
  const useCover = !!book.cover.generator?.enabled
  const page = thumbPage(book)
  if (!page && !useCover) return null
  let markup: string
  let h: number
  if (useCover) {
    markup = renderToStaticMarkup(createElement(CoverSvg, { book, mode: 'thumb', part: 'front', pixelWidth: widthPx }))
    h = Math.round((widthPx * book.format.trimHeightPt) / book.format.trimWidthPt)
  } else {
    const geom = kdpGeometry(book.format, book.pages.length, page!.index)
    markup = renderToStaticMarkup(createElement(PageSvg, { book, page: page!, geom, physicalIndex: page!.index, mode: 'thumb', pixelWidth: widthPx }))
    h = Math.round((widthPx * geom.height) / geom.width)
  }
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    await new Promise<void>((res, rej) => {
      img.onload = () => res()
      img.onerror = () => rej(new Error('thumb'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = widthPx
    canvas.height = h
    const c = canvas.getContext('2d')!
    c.fillStyle = '#fff'
    c.fillRect(0, 0, widthPx, h)
    c.drawImage(img, 0, 0, widthPx, h)
    return canvas.toDataURL('image/png')
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Saves thumb.png a few seconds after edits, and when leaving the editor. */
export function useThumbnailSaver() {
  const book = useEditor((s) => s.book)
  useEffect(() => {
    if (!book) return
    const t = setTimeout(async () => {
      const data = await renderThumbnail(book)
      if (data) await window.api.library.saveThumb(book.id, data).catch(() => undefined)
    }, 4000)
    return () => clearTimeout(t)
  }, [book])
}
