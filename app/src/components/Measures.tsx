import { CheckCircle2, Ruler, XCircle } from 'lucide-react'
import type { Book } from '@/lib/model'
import { kdpPageSize } from '@/lib/geometry'
import { coverGeometry, coverPaper } from '@/lib/cover'
import { KDP, ptToIn } from '@/lib/kdpSpecs'
import type { ExportResultDTO } from '@/shared/api'

const nf = (n: number, d: number) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
const cm = (pt: number) => (pt / 72) * 2.54

/** "15,24 × 22,86 cm" from points. */
export function sizeLabel(wPt: number, hPt: number): string {
  return `${nf(cm(wPt), 2)} × ${nf(cm(hPt), 2)} cm`
}

/** KDP works in inches: "6 × 9 in". */
function inchLabel(wPt: number, hPt: number): string {
  const f = (x: number) => nf(x, Math.abs(x * 100 - Math.round(x * 100)) < 1e-6 ? 2 : 4)
  return `${f(ptToIn(wPt))} × ${f(ptToIn(hPt))} in`
}

const A4 = { w: 21, h: 29.7 }

/** Small to-scale drawing: the size (filled) over an A4 sheet (dashed). */
export function A4Compare({ wPt, hPt, size = 46 }: { wPt: number; hPt: number; size?: number }) {
  const w = cm(wPt)
  const h = cm(hPt)
  const maxW = Math.max(w, A4.w)
  const maxH = Math.max(h, A4.h)
  const s = size / Math.max(maxW, maxH)
  const W = maxW * s + 2
  const H = maxH * s + 2
  const pct = Math.round(((w * h) / (A4.w * A4.h)) * 100)
  return (
    <div className="flex shrink-0 flex-col items-center gap-0.5" title={`Comparado con un folio A4 (21 × 29,7 cm): ${pct} % de su superficie`} data-testid="a4-compare">
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
        <rect x={1} y={H - 1 - A4.h * s} width={A4.w * s} height={A4.h * s} fill="none" stroke="currentColor" strokeOpacity={0.45} strokeDasharray="2 2" />
        <rect x={1} y={H - 1 - h * s} width={w * s} height={h * s} rx={1} className="fill-primary/25 stroke-primary" strokeWidth={1} />
      </svg>
      <span className="text-[9px] leading-none text-muted-foreground">vs. A4</span>
    </div>
  )
}

const PAPER = { white: 'blanco', cream: 'crema', color: 'color' } as const

/**
 * Interior and cover sizes of the book, and how they fit together (KDP): the cover is as tall as
 * a page plus bleed, and as wide as two pages plus the spine plus bleed.
 */
export function Measures({ book, pageCount = book.pages.length }: { book: Book; pageCount?: number }) {
  const page = kdpPageSize(book.format)
  const g = coverGeometry(book, pageCount)
  const bleed = (KDP.coverBleedIn * 72) as number
  const coverOn = !!book.cover.generator?.enabled
  const widthOk = Math.abs(g.width - (2 * book.format.trimWidthPt + g.spine + 2 * bleed)) < 0.01
  const heightOk = Math.abs(g.height - (book.format.trimHeightPt + 2 * bleed)) < 0.01
  return (
    <div className="space-y-2.5 text-sm" data-testid="measures">
      <div className="flex items-center gap-2 font-medium">
        <Ruler className="h-4 w-4 text-primary" /> Medidas
      </div>
      <div className="flex items-center gap-3">
        <A4Compare wPt={page.width} hPt={page.height} />
        <div className="min-w-0">
          <div className="text-xs text-muted-foreground">Hojas · {pageCount} páginas{book.format.bleed ? ' · con sangrado' : ''}</div>
          <div className="font-medium tabular-nums" data-testid="measure-interior">
            {sizeLabel(page.width, page.height)}
          </div>
          <div className="text-[11px] text-muted-foreground tabular-nums">
            {inchLabel(page.width, page.height)}
            {book.format.bleed && ` · corte final ${sizeLabel(book.format.trimWidthPt, book.format.trimHeightPt)}`}
          </div>
        </div>
      </div>
      {coverOn && (
        <div className="flex items-center gap-3">
          <A4Compare wPt={g.width} hPt={g.height} />
          <div className="min-w-0">
            <div className="text-xs text-muted-foreground">Portada completa (contraportada + lomo + portada)</div>
            <div className="font-medium tabular-nums" data-testid="measure-cover">
              {sizeLabel(g.width, g.height)}
            </div>
            <div className="text-[11px] text-muted-foreground tabular-nums">
              {inchLabel(g.width, g.height)} · lomo {nf(cm(g.spine), 2)} cm · papel {PAPER[coverPaper(book)]}
            </div>
          </div>
        </div>
      )}
      {coverOn && (
        <ul className="space-y-1 rounded-lg bg-muted/60 p-2.5 text-xs" data-testid="measure-match">
          <li className="flex gap-1.5">
            {heightOk ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> : <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />}
            Alto: {nf(cm(book.format.trimHeightPt), 2)} cm de la hoja + sangrado ({nf(cm(2 * bleed), 2)} cm) = {nf(cm(g.height), 2)} cm
          </li>
          <li className="flex gap-1.5">
            {widthOk ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" /> : <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-destructive" />}
            Ancho: 2 hojas de {nf(cm(book.format.trimWidthPt), 2)} cm + lomo {nf(cm(g.spine), 2)} cm + sangrado = {nf(cm(g.width), 2)} cm
          </li>
        </ul>
      )}
    </div>
  )
}

/** Size measured in an exported PDF, with a tick when it is the expected one. */
export function MeasuredSize({ file }: { file: ExportResultDTO['files'][number] }) {
  const v = file.validation
  if (!v || !v.pages.length) return null
  const p = v.pages[0]
  const allOk = v.pages.every((x) => x.ok)
  return (
    <div className="flex items-center gap-1.5 text-xs tabular-nums" data-testid="measured-size">
      {allOk ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <XCircle className="h-3.5 w-3.5 text-destructive" />}
      Medido en el PDF: {sizeLabel(p.widthPt, p.heightPt)}
      {v.pageCount > 1 ? ` · ${v.pageCount} páginas${allOk ? ', todas iguales' : ''}` : ''}
    </div>
  )
}
