import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import type { Book, Page } from '@/lib/model'
import { kdpGeometry, printableDesignGeometry, printablePlacement } from '@/lib/geometry'
import { fontsUsed } from '@/lib/preflight'
import { PageSvg } from '@/render/PageSvg'
import { ensureFontsLoaded, useFonts } from '@/render/fonts'
import { whenAssetsSettled } from '@/render/assets'
import type { PrintableSizeId } from '@/lib/kdpSpecs'
import { coverGeometry } from '@/lib/cover'
import { CoverSvg } from '@/render/cover'
import { ThanksPage } from '@/render/printableExtras'

export type PrintTarget = 'kdp' | 'cover' | 'a4' | 'letter'

/** Pages included in an export target (the cover is a single sheet, drawn apart). */
export function pagesForTarget(book: Book, target: PrintTarget, includeSolutions: boolean, singleSided: boolean): Page[] {
  if (target === 'kdp') return book.pages
  if (target === 'cover') return book.pages.slice(0, 1)
  return book.pages
    .filter((p) => includeSolutions || p.role !== 'solution')
    .filter((p) => !singleSided || (p.kind !== 'coloring_back' && p.kind !== 'blank'))
    .map((p, i) => ({ ...p, index: i + 1 }))
}

const raf = () => new Promise((r) => requestAnimationFrame(() => r(null)))

export default function PrintPage() {
  const loc = useLocation()
  const q = useMemo(() => new URLSearchParams(loc.search), [loc.search])
  const target = (q.get('target') ?? 'kdp') as PrintTarget
  const [book, setBook] = useState<Book | null>(null)
  const fontsLoaded = useFonts((s) => s.loaded)

  useEffect(() => {
    document.documentElement.classList.remove('dark')
    for (const el of [document.documentElement, document.body, document.getElementById('root')!]) {
      el.style.height = 'auto'
      el.style.overflow = 'visible'
      el.style.background = 'white'
    }
    window.api.library
      .get(q.get('book')!)
      .then(setBook)
      .catch((e) => window.api.print.error(String(e?.message ?? e)))
  }, [q])

  const pages = useMemo(() => (book ? pagesForTarget(book, target, q.get('solutions') !== '0', q.get('single') === '1') : []), [book, target, q])
  // Printables (Etsy): optional cover sheet first and thank-you sheet last.
  const printable = target === 'a4' || target === 'letter'
  const withCover = printable && q.get('pcover') === '1'
  const withThanks = printable && q.get('pthanks') === '1'
  const sheets = pages.length + (withCover ? 1 : 0) + (withThanks ? 1 : 0)
  // Spine width uses the page count of the exported interior (falls back to the book).
  const coverPageCount = Number(q.get('pages')) || book?.pages.length || 0

  const size = useMemo(() => {
    if (!book) return null
    if (target === 'cover') {
      const g = coverGeometry(book, coverPageCount)
      return { w: g.width, h: g.height }
    }
    if (target === 'kdp') {
      const g = kdpGeometry(book.format, pages.length, 1)
      return { w: g.width, h: g.height }
    }
    const pl = printablePlacement(book.format, target as PrintableSizeId)
    return { w: pl.paper.widthPt, h: pl.paper.heightPt }
  }, [book, target, pages.length, coverPageCount])

  // 1) load the fonts BEFORE laying out (text is measured with canvas), 2) render, 3) wait for assets.
  const [families, setFamilies] = useState<string[] | null>(null)
  useEffect(() => {
    if (!book || !fontsLoaded) return
    let cancelled = false
    ensureFontsLoaded(fontsUsed(book))
      .then((f) => !cancelled && setFamilies(f))
      .catch((e) => window.api.print.error(String(e?.message ?? e)))
    return () => {
      cancelled = true
    }
  }, [book, fontsLoaded])

  useEffect(() => {
    if (!book || !size || !families) return
    let cancelled = false
    ;(async () => {
      try {
        await raf()
        await whenAssetsSettled()
        await document.fonts.ready
        await raf()
        await raf()
        if (cancelled) return
        window.api.print.ready({ pageCount: sheets, pages: Array.from({ length: sheets }, () => ({ widthPt: size.w, heightPt: size.h })), fonts: families })
      } catch (e: any) {
        window.api.print.error(String(e?.message ?? e))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [book, size, families, pages, sheets])

  if (!book || !size || !families) return null

  // Chromium rounds the PDF paper to 1/100 inch: print on a page rounded UP (artwork at its exact
  // size, top-left) and the exporter crops it back to the exact size (backend /pdf/fit).
  const up = (pt: number) => Math.ceil(pt / 0.72 - 1e-6) * 0.72
  const css = `@page { size: ${up(size.w)}pt ${up(size.h)}pt; margin: 0; } html, body { margin: 0 !important; padding: 0 !important; }`
  const design = printable ? printableDesignGeometry(book.format, book.pages.length) : null
  const pl = printable ? printablePlacement(book.format, target as PrintableSizeId) : null

  return (
    <div className="print-root" data-testid="print-root">
      <style>{css}</style>
      {target === 'cover' && (
        <div className="print-page" style={{ width: `${size.w}pt`, height: `${size.h}pt` }}>
          <CoverSvg book={book} mode="print" pageCount={coverPageCount} />
        </div>
      )}
      {withCover && (
        <div className="print-page" style={{ width: `${size.w}pt`, height: `${size.h}pt` }} data-sheet="cover">
          <svg xmlns="http://www.w3.org/2000/svg" width={`${size.w}pt`} height={`${size.h}pt`} viewBox={`0 0 ${size.w} ${size.h}`} style={{ display: 'block' }}>
            <g transform={`translate(${pl!.x} ${pl!.y}) scale(${pl!.scale})`}>
              <CoverSvg book={book} mode="print" part="front" pixelWidth={design!.width} />
            </g>
          </svg>
        </div>
      )}
      {target !== 'cover' && pages.map((p) => {
        if (target === 'kdp') {
          const g = kdpGeometry(book.format, pages.length, p.index)
          return (
            <div key={p.id} className="print-page" style={{ width: `${size.w}pt`, height: `${size.h}pt` }}>
              <PageSvg book={book} page={p} geom={g} physicalIndex={p.index} mode="print" />
            </div>
          )
        }
        const g = { ...design!, isRecto: p.index % 2 === 1 }
        return (
          <div key={p.id} className="print-page" style={{ width: `${size.w}pt`, height: `${size.h}pt` }}>
            <svg xmlns="http://www.w3.org/2000/svg" width={`${size.w}pt`} height={`${size.h}pt`} viewBox={`0 0 ${size.w} ${size.h}`} style={{ display: 'block' }}>
              <g transform={`translate(${pl!.x} ${pl!.y}) scale(${pl!.scale})`}>
                <PageSvg book={book} page={p} geom={g} physicalIndex={p.index} mode="print" pixelWidth={g.width} />
              </g>
            </svg>
          </div>
        )
      })}
      {withThanks && (
        <div className="print-page" style={{ width: `${size.w}pt`, height: `${size.h}pt` }} data-sheet="thanks">
          <svg xmlns="http://www.w3.org/2000/svg" width={`${size.w}pt`} height={`${size.h}pt`} viewBox={`0 0 ${size.w} ${size.h}`} style={{ display: 'block' }}>
            <g transform={`translate(${pl!.x} ${pl!.y}) scale(${pl!.scale})`}>
              <ThanksPage book={book} width={design!.width} />
            </g>
          </svg>
        </div>
      )}
    </div>
  )
}
