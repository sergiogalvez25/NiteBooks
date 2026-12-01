import { KDP, PRINTABLE_SIZES, gutterMinIn, inToPt, outsideMinIn, type PrintableSizeId } from './kdpSpecs'
import type { BookFormat, Page } from './model'

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Margins {
  inside: number
  outside: number
  top: number
  bottom: number
}

export interface PageGeometry {
  /** Full PDF page size (including bleed when enabled). */
  width: number
  height: number
  /** Trim box inside the page. */
  trim: Rect
  /** Live/safe area: inside the margins. Element coordinates are relative to its origin. */
  live: Rect
  margins: Margins
  /** Odd physical pages are right-hand (recto): gutter on the left. */
  isRecto: boolean
  bleed: number
  /** Gutter edge x (the binding side), for guides. */
  gutterX: number
}

/** Minimum margins (pt) required by KDP for this book. */
export function minMargins(format: BookFormat, pageCount: number): Margins {
  const out = inToPt(outsideMinIn(format.bleed))
  return { inside: inToPt(gutterMinIn(pageCount)), outside: out, top: out, bottom: out }
}

/**
 * Effective margins: the user can enlarge them, never go below the KDP minimum.
 * Margins are measured from the PDF page edge (bleed edge on the outside, top and bottom).
 */
export function effectiveMargins(format: BookFormat, pageCount: number): Margins {
  const min = minMargins(format, pageCount)
  const m = format.margins
  return {
    inside: Math.max(min.inside, m.insidePt),
    outside: Math.max(min.outside, m.outsidePt),
    top: Math.max(min.top, m.topPt),
    bottom: Math.max(min.bottom, m.bottomPt)
  }
}

export function kdpPageSize(format: BookFormat): { width: number; height: number; bleed: number } {
  const bleed = format.bleed ? inToPt(KDP.bleedIn) : 0
  return { width: format.trimWidthPt + bleed, height: format.trimHeightPt + 2 * bleed, bleed }
}

/** Geometry of physical page `index` (1-based) in the KDP interior PDF. */
export function kdpGeometry(format: BookFormat, pageCount: number, index: number): PageGeometry {
  const { width, height, bleed } = kdpPageSize(format)
  const m = effectiveMargins(format, pageCount)
  const isRecto = index % 2 === 1
  const trim: Rect = { x: isRecto ? 0 : bleed, y: bleed, w: format.trimWidthPt, h: format.trimHeightPt }
  const liveX = isRecto ? m.inside : m.outside
  const live: Rect = { x: liveX, y: m.top, w: width - m.inside - m.outside, h: height - m.top - m.bottom }
  return { width, height, trim, live, margins: m, isRecto, bleed, gutterX: isRecto ? 0 : width }
}

/**
 * Geometry for printable (A4/Letter) PDFs: a trim-sized design page with symmetric
 * margins and no gutter, keeping the same live-area size so element layouts carry over.
 */
export function printableDesignGeometry(format: BookFormat, pageCount: number): PageGeometry {
  const k = kdpGeometry(format, pageCount, 1)
  const sideX = (format.trimWidthPt - k.live.w) / 2
  const sideY = (format.trimHeightPt - k.live.h) / 2
  const live: Rect = { x: sideX, y: sideY, w: k.live.w, h: k.live.h }
  return {
    width: format.trimWidthPt,
    height: format.trimHeightPt,
    trim: { x: 0, y: 0, w: format.trimWidthPt, h: format.trimHeightPt },
    live,
    margins: { inside: sideX, outside: sideX, top: sideY, bottom: sideY },
    isRecto: true,
    bleed: 0,
    gutterX: -1
  }
}

/** Scale + offset to place the design page centered on an A4/Letter sheet. */
export function printablePlacement(format: BookFormat, size: PrintableSizeId) {
  const paper = PRINTABLE_SIZES[size]
  const scale = Math.min(paper.widthPt / format.trimWidthPt, paper.heightPt / format.trimHeightPt, 1)
  const w = format.trimWidthPt * scale
  const h = format.trimHeightPt * scale
  return { paper, scale, x: (paper.widthPt - w) / 2, y: (paper.heightPt - h) / 2 }
}

export interface Bands {
  header: number
  footer: number
}

/** Height reserved inside the live area for header and footer/page number. */
export function reservedBands(format: BookFormat, page: Page | null): Bands {
  const isExtra = page?.role === 'extra'
  const showHeader = format.header.show && !!page && page.role !== 'extra' && !page.overrides?.header?.hidden
  const header = showHeader ? format.header.sizePt * 1.25 + (format.header.showTheme ? format.header.sizePt * 0.6 : 0) + 10 + headerExtra(format) : 0
  const showNumber = format.pageNumbers.show && !(isExtra && format.pageNumbers.hideOnExtras) && !page?.overrides?.pageNumber?.hidden
  const showFooter = format.footer.show && !page?.overrides?.footer?.hidden
  const footer = showNumber || showFooter ? Math.max(format.pageNumbers.sizePt, format.footer.sizePt) * 1.6 + 6 : 0
  return { header, footer }
}

/** Area available for page content, relative to the live area origin. */
export function contentArea(format: BookFormat, live: Rect, page: Page | null): Rect {
  const b = reservedBands(format, page)
  const pad = framePad(format, page)
  return { x: pad, y: b.header + pad, w: live.w - 2 * pad, h: live.h - b.header - b.footer - 2 * pad }
}

/** Space the header style needs around the title (boxes, ribbons…). */
export function headerExtra(format: BookFormat): number {
  switch (format.design?.header) {
    case 'banner':
    case 'ribbon':
      return 12
    case 'pill':
    case 'tab':
      return 10
    case 'flourish':
      return 8
    case 'underline':
      return 5
    default:
      return 0
  }
}

/** How far the drawn frame reaches into the live area (line plus its decoration). */
export function frameBand(format: BookFormat): number {
  const w = format.frame.widthPt
  switch (format.frame.style) {
    case 'none':
      return 0
    case 'double':
    case 'thick_thin':
      return w * 4
    case 'decorative':
      return 10 + w
    case 'wavy':
    case 'scallop':
      return 8 + w
    case 'stitched':
      return 6 + w
    default:
      return w
  }
}

/** Inset from the live-area edge to the content (frame, its padding and corner ornaments). */
export function framePad(format: BookFormat, page: Page | null): number {
  const frameOn = format.frame.style !== 'none' && !page?.overrides?.frame?.hidden
  let pad = frameOn ? format.frame.paddingPt + frameBand(format) : 0
  if (format.design && format.design.ornament !== 'none') pad = Math.max(pad, frameOn ? 12 : 18)
  if (format.design?.backdrop === 'card') pad = Math.max(pad, 12)
  return pad
}

export function rectInside(inner: Rect, outer: Rect, tol = 0.01): boolean {
  return (
    inner.x >= outer.x - tol &&
    inner.y >= outer.y - tol &&
    inner.x + inner.w <= outer.x + outer.w + tol &&
    inner.y + inner.h <= outer.y + outer.h + tol
  )
}

/** Axis-aligned bounding box of a rotated element (rotation in degrees around its top-left). */
export function elementBounds(e: { x: number; y: number; w: number; h: number; rotation: number }): Rect {
  if (!e.rotation) return { x: e.x, y: e.y, w: e.w, h: e.h }
  const r = (e.rotation * Math.PI) / 180
  const cos = Math.cos(r)
  const sin = Math.sin(r)
  const pts = [
    [0, 0],
    [e.w, 0],
    [0, e.h],
    [e.w, e.h]
  ].map(([px, py]) => [e.x + px * cos - py * sin, e.y + px * sin + py * cos])
  const xs = pts.map((p) => p[0])
  const ys = pts.map((p) => p[1])
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}

/** Fit a box with aspect ratio into an area (centered). */
export function fitRect(area: Rect, aspect: number | null): Rect {
  if (!aspect || aspect <= 0) return { ...area }
  let w = area.w
  let h = w / aspect
  if (h > area.h) {
    h = area.h
    w = h * aspect
  }
  return { x: area.x + (area.w - w) / 2, y: area.y + (area.h - h) / 2, w, h }
}
