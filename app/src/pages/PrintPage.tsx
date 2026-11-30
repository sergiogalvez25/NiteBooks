import { useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import type { Book, Page } from '@/lib/model'
import { kdpGeometry, printableDesignGeometry, printablePlacement } from '@/lib/geometry'
import { fontsUsed } from '@/lib/preflight'
import { PageSvg } from '@/render/PageSvg'
import { ensureFontsLoaded, useFonts } from '@/render/fonts'
import { whenAssetsSettled } from '@/render/assets'
import type { PrintableSizeId } from '@/lib/kdpSpecs'

export type PrintTarget = 'kdp' | 'a4' | 'letter'

/** Pages included in an export target. */
export function pagesForTarget(book: Book, target: PrintTarget, includeSolutions: boolean, singleSided: boolean): Page[] {
  if (target === 'kdp') return book.pages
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

  const size = useMemo(() => {
    if (!book) return null
    if (target === 'kdp') {
      const g = kdpGeometry(book.format, pages.length, 1)
      return { w: g.width, h: g.height }
    }
    const pl = printablePlacement(book.format, target as PrintableSizeId)
    return { w: pl.paper.widthPt, h: pl.paper.heightPt }
  }, [book, target, pages.length])

  useEffect(() => {
    if (!book || !size || !fontsLoaded) return
    let cancelled = false
    ;(async () => {
      try {
        const families = await ensureFontsLoaded(fontsUsed(book))
        await raf()
        await whenAssetsSettled()
        await raf()
        await raf()
        if (cancelled) return
        window.api.print.ready({ pageCount: pages.length, pages: pages.map(() => ({ widthPt: size.w, heightPt: size.h })), fonts: families })
      } catch (e: any) {
        window.api.print.error(String(e?.message ?? e))
      }
    })()
    return () => {
      cancelled = true
    }
  }, [book, size, fontsLoaded, pages])

  if (!book || !size) return null

  const css = `@page { size: ${size.w}pt ${size.h}pt; margin: 0; } html, body { margin: 0 !important; padding: 0 !important; }`
  const design = target === 'kdp' ? null : printableDesignGeometry(book.format, book.pages.length)
  const pl = target === 'kdp' ? null : printablePlacement(book.format, target as PrintableSizeId)

  return (
    <div className="print-root" data-testid="print-root">
      <style>{css}</style>
      {pages.map((p) => {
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
    </div>
  )
}
