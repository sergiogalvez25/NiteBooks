import { memo, useEffect } from 'react'
import { bookAssetUrl, trackImage } from './assets'
import type { Book, BookFormat, Page } from '@/lib/model'
import { contentArea, reservedBands, type PageGeometry } from '@/lib/geometry'
import { pageTitle } from '@/lib/plan'
import { fontFamily } from './fonts'
import { ElementView } from './elements'
import { INK, lw, type RenderCtx, type RenderMode } from './context'

function Frame({ format, w, h }: { format: BookFormat; w: number; h: number }) {
  const f = format.frame
  const sw = lw(f.widthPt)
  const color = format.colorMode === 'color' ? f.color : f.color === '#000000' ? INK : desaturate(f.color)
  const inset = sw / 2
  switch (f.style) {
    case 'simple':
      return <rect x={inset} y={inset} width={w - sw} height={h - sw} fill="none" stroke={color} strokeWidth={sw} />
    case 'rounded':
      return <rect x={inset} y={inset} width={w - sw} height={h - sw} rx={14} fill="none" stroke={color} strokeWidth={sw} />
    case 'double': {
      const gap = sw * 3
      return (
        <g fill="none" stroke={color}>
          <rect x={inset} y={inset} width={w - sw} height={h - sw} strokeWidth={sw} />
          <rect x={inset + gap} y={inset + gap} width={w - sw - 2 * gap} height={h - sw - 2 * gap} strokeWidth={Math.max(0.5, sw * 0.6)} />
        </g>
      )
    }
    case 'decorative': {
      const c = 16
      const corners = [
        [inset, inset],
        [w - inset, inset],
        [inset, h - inset],
        [w - inset, h - inset]
      ]
      return (
        <g fill="none" stroke={color}>
          <rect x={inset + 5} y={inset + 5} width={w - sw - 10} height={h - sw - 10} rx={6} strokeWidth={sw} />
          <rect x={inset + 10} y={inset + 10} width={w - sw - 20} height={h - sw - 20} rx={4} strokeWidth={0.5} strokeDasharray="2 3" />
          {corners.map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect x={-c / 2 + (i % 2 ? -4 : 4)} y={-c / 2 + (i < 2 ? 4 : -4)} width={c} height={c} transform={`rotate(45 ${(i % 2 ? -4 : 4)} ${i < 2 ? 4 : -4})`} fill="white" strokeWidth={sw} />
              <circle cx={i % 2 ? -4 : 4} cy={i < 2 ? 4 : -4} r={2.2} fill={color} stroke="none" />
            </g>
          ))}
        </g>
      )
    }
    default:
      return null
  }
}

function desaturate(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex)
  if (!m) return INK
  const n = parseInt(m[1], 16)
  const g = Math.round(0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255))
  const h = g.toString(16).padStart(2, '0')
  return `#${h}${h}${h}`
}

export function pageNumberLabel(format: BookFormat, n: number): string {
  switch (format.pageNumbers.style) {
    case 'dashes':
      return `— ${n} —`
    case 'page_n':
      return `Página ${n}`
    default:
      return String(n)
  }
}

export function showsPageNumber(format: BookFormat, page: Page, physicalIndex: number): boolean {
  const pn = format.pageNumbers
  if (!pn.show || page.overrides?.pageNumber?.hidden) return false
  if (page.role === 'extra' && pn.hideOnExtras) return false
  if (page.kind === 'blank' || page.kind === 'coloring_back' || page.kind === 'cover_image') return false
  return physicalIndex >= (pn.startPage || 1)
}

function HeaderFooter({ ctx }: { ctx: RenderCtx }) {
  const { format, page, geom, physicalIndex } = ctx
  const live = geom.live
  const bands = reservedBands(format, page)
  const frameOn = format.frame.style !== 'none' && !page.overrides?.frame?.hidden
  const pad = frameOn ? format.frame.paddingPt + format.frame.widthPt * (format.frame.style === 'double' ? 4 : 1) : 0
  const tf = fontFamily(format.fonts.title)
  const bf = fontFamily(format.fonts.body)
  const nodes: React.ReactNode[] = []

  if (bands.header > 0) {
    const title = pageTitle(page, ctx.book.type)
    const theme = page.overrides?.header?.theme ?? page.params?.theme ?? ''
    const align = format.header.align
    const x = align === 'center' ? live.w / 2 : pad + 4
    const anchor = align === 'center' ? 'middle' : 'start'
    nodes.push(
      <text key="h" x={x} y={pad} fontFamily={tf} fontSize={format.header.sizePt} fontWeight={700} fill={INK} textAnchor={anchor} dominantBaseline="text-before-edge">
        {title}
      </text>
    )
    if (format.header.showTheme && theme && page.role === 'content') {
      nodes.push(
        <text key="ht" x={x} y={pad + format.header.sizePt * 1.25} fontFamily={bf} fontSize={format.header.sizePt * 0.5} fill="#444" textAnchor={anchor} dominantBaseline="text-before-edge">
          {theme}
        </text>
      )
    }
  }

  const footerY = live.h - pad - bands.footer / 2
  const numberOn = showsPageNumber(format, page, physicalIndex)
  const footerOn = format.footer.show && !page.overrides?.footer?.hidden && (page.overrides?.footer?.text ?? format.footer.text)
  if (numberOn) {
    const pos = format.pageNumbers.position
    const size = format.pageNumbers.sizePt
    const outsideRight = geom.isRecto
    let x = live.w / 2
    let anchor: 'middle' | 'start' | 'end' = 'middle'
    let y = footerY
    if (pos === 'bottom-outside' || pos === 'top-outside') {
      x = outsideRight ? live.w - pad - 2 : pad + 2
      anchor = outsideRight ? 'end' : 'start'
    }
    if (pos === 'top-outside') y = pad + size * 0.6
    const label = pageNumberLabel(format, physicalIndex)
    if (format.pageNumbers.style === 'circle') {
      const cx = anchor === 'middle' ? x : anchor === 'end' ? x - size : x + size
      nodes.push(
        <g key="pn">
          <circle cx={cx} cy={y} r={size * 0.95} fill="none" stroke={INK} strokeWidth={lw(0.6)} />
          <text x={cx} y={y} fontFamily={bf} fontSize={size} fill={INK} textAnchor="middle" dominantBaseline="central">
            {label}
          </text>
        </g>
      )
    } else {
      nodes.push(
        <text key="pn" x={x} y={y} fontFamily={bf} fontSize={size} fill={INK} textAnchor={anchor} dominantBaseline="central">
          {label}
        </text>
      )
    }
  }
  if (footerOn) {
    const centered = !(numberOn && format.pageNumbers.position === 'bottom-center')
    const text = page.overrides?.footer?.text ?? format.footer.text
    const insideLeft = geom.isRecto
    nodes.push(
      <text
        key="ft"
        x={centered ? live.w / 2 : insideLeft ? pad + 2 : live.w - pad - 2}
        y={footerY}
        fontFamily={bf}
        fontSize={format.footer.sizePt}
        fill="#333"
        textAnchor={centered ? 'middle' : insideLeft ? 'start' : 'end'}
        dominantBaseline="central"
      >
        {text}
      </text>
    )
  }
  return <g>{nodes}</g>
}

export function Guides({ geom, format, page }: { geom: PageGeometry; format: BookFormat; page: Page }) {
  const { live, trim, width, height } = geom
  const content = contentArea(format, live, page)
  const gutterW = geom.margins.inside
  return (
    <g pointerEvents="none" data-guides="1">
      {geom.bleed > 0 && (
        <>
          <path
            d={`M0 0H${width}V${height}H0Z M${trim.x} ${trim.y}V${trim.y + trim.h}H${trim.x + trim.w}V${trim.y}Z`}
            fill="rgba(239,68,68,0.08)"
            fillRule="evenodd"
          />
          <rect x={trim.x} y={trim.y} width={trim.w} height={trim.h} fill="none" stroke="#ef4444" strokeWidth={0.6} strokeDasharray="4 3" />
        </>
      )}
      <rect
        x={geom.isRecto ? 0 : width - gutterW}
        y={0}
        width={gutterW}
        height={height}
        fill="rgba(148,163,184,0.12)"
      />
      <rect x={live.x} y={live.y} width={live.w} height={live.h} fill="none" stroke="#6366f1" strokeWidth={0.7} strokeDasharray="5 3" />
      <rect
        x={live.x + content.x}
        y={live.y + content.y}
        width={content.w}
        height={content.h}
        fill="none"
        stroke="#10b981"
        strokeWidth={0.5}
        strokeDasharray="2 3"
      />
    </g>
  )
}

/** Cover page: an imported image over the whole page (to the bleed edge) or inside the margins. */
function CoverImage({ book, page, geom, mode }: { book: Book; page: Page; geom: PageGeometry; mode: RenderMode }) {
  const p = page.params
  const src = p.file ? bookAssetUrl(book.id, p.file) : null
  useEffect(() => {
    if (src) void trackImage(src)
  }, [src])
  if (!src) {
    if (mode === 'print') return null
    const { live } = geom
    return (
      <g>
        <rect x={live.x} y={live.y} width={live.w} height={live.h} rx={10} fill="#f4f4f6" stroke="#c9c9d1" strokeDasharray="6 5" />
        <text x={live.x + live.w / 2} y={live.y + live.h / 2} textAnchor="middle" fontSize={13} fill="#8a8a96" fontFamily="'Inter UI', sans-serif">
          Importa la imagen de portada en el panel de la derecha
        </text>
      </g>
    )
  }
  const full = p.fit !== 'margins'
  const r = full ? { x: 0, y: 0, w: geom.width, h: geom.height } : geom.live
  return <image href={src} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio={full ? 'xMidYMid slice' : 'xMidYMid meet'} />
}

export interface PageSvgProps {
  book: Book
  page: Page
  geom: PageGeometry
  physicalIndex: number
  mode: RenderMode
  /** Pixel width; height follows the aspect ratio. Omit for print (pt units). */
  pixelWidth?: number
  showGuides?: boolean
  className?: string
  /** Hide elements (the canvas draws selection handles above). */
  hideElementIds?: string[]
}

export const PageSvg = memo(function PageSvg({ book, page, geom, physicalIndex, mode, pixelWidth, showGuides, className }: PageSvgProps) {
  const format = book.format
  const ctx: RenderCtx = { book, page, format, geom, mode, physicalIndex }
  const content = contentArea(format, geom.live, page)
  const isCover = page.kind === 'cover_image'
  const frameOn = format.frame.style !== 'none' && !page.overrides?.frame?.hidden && page.kind !== 'blank' && page.kind !== 'coloring_back' && !isCover
  const w = pixelWidth ?? geom.width
  const h = pixelWidth ? (pixelWidth * geom.height) / geom.width : geom.height
  const units = pixelWidth ? '' : 'pt'
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={`${w}${units}`}
      height={`${h}${units}`}
      viewBox={`0 0 ${geom.width} ${geom.height}`}
      className={className}
      data-page-index={physicalIndex}
      style={{ display: 'block', background: 'white' }}
    >
      <rect x={0} y={0} width={geom.width} height={geom.height} fill="#ffffff" />
      {isCover && <CoverImage book={book} page={page} geom={geom} mode={mode} />}
      <g transform={`translate(${geom.live.x} ${geom.live.y})`}>
        {frameOn && <Frame format={format} w={geom.live.w} h={geom.live.h} />}
        {page.kind !== 'blank' && page.kind !== 'coloring_back' && !isCover && <HeaderFooter ctx={ctx} />}
        {page.elements.map((el) => (
          <ElementView key={el.id} el={el} ctx={ctx} content={content} />
        ))}
      </g>
      {showGuides && <Guides geom={geom} format={format} page={page} />}
    </svg>
  )
})
