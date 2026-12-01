import { memo, useEffect } from 'react'
import { bookAssetUrl, trackImage } from './assets'
import type { Book, BookFormat, Page } from '@/lib/model'
import { contentArea, frameBand, framePad, reservedBands, type PageGeometry, type Rect } from '@/lib/geometry'
import { pageTitle } from '@/lib/plan'
import { fontFamily } from './fonts'
import { ElementView } from './elements'
import { type RenderCtx, type RenderMode } from './context'
import { CornerOrnaments, Frame, HeaderTitle, PageNumberMark, tint } from './design'

/** Soft colour behind the header band, or a tinted page with a white card for the content. */
function Backdrop({ format, live, content, headerH, frameOn }: { format: BookFormat; live: Rect; content: Rect; headerH: number; frameOn: boolean }) {
  const kind = format.design?.backdrop ?? 'none'
  if (kind === 'none') return null
  const inset = frameOn ? frameBand(format) + 1.5 : 0
  const fill = tint(format, 3, 0.35)
  if (kind === 'header') {
    if (headerH <= 0) return null
    return <rect x={inset} y={inset} width={live.w - 2 * inset} height={content.y - inset - 4} rx={8} fill={fill} />
  }
  const m = 6
  return (
    <g>
      <rect x={inset} y={inset} width={live.w - 2 * inset} height={live.h - 2 * inset} rx={frameOn ? 6 : 12} fill={fill} />
      <rect x={content.x - m} y={content.y - m} width={content.w + 2 * m} height={content.h + 2 * m} rx={10} fill="#ffffff" />
    </g>
  )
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
  const pad = framePad(format, page)
  const tf = fontFamily(format.fonts.title)
  const bf = fontFamily(format.fonts.body)
  const nodes: React.ReactNode[] = []

  if (bands.header > 0) {
    const title = pageTitle(page, ctx.book.type)
    const theme = page.overrides?.header?.theme ?? page.params?.theme ?? ''
    const showTheme = format.header.showTheme && !!theme && page.role === 'content'
    nodes.push(<HeaderTitle key="h" format={format} box={{ w: live.w, pad }} title={title} theme={showTheme ? theme : ''} titleFamily={tf} bodyFamily={bf} />)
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
    nodes.push(<PageNumberMark key="pn" format={format} x={x} y={y} anchor={anchor} label={label} family={bf} />)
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
  const plain = page.kind === 'blank' || page.kind === 'coloring_back' || isCover
  const frameOn = format.frame.style !== 'none' && !page.overrides?.frame?.hidden && !plain
  // Ornaments and backdrops follow the frame switch of the page (copyright and solutions stay sober).
  const decorated = !plain && !page.overrides?.frame?.hidden && page.kind !== 'copyright'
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
        {decorated && <Backdrop format={format} live={geom.live} content={content} headerH={reservedBands(format, page).header} frameOn={frameOn} />}
        {frameOn && <Frame format={format} w={geom.live.w} h={geom.live.h} />}
        {decorated && <CornerOrnaments format={format} w={geom.live.w} h={geom.live.h} halo={format.design?.backdrop === 'card' ? tint(format, 3, 0.35) : '#ffffff'} />}
        {page.kind !== 'blank' && page.kind !== 'coloring_back' && !isCover && <HeaderFooter ctx={ctx} />}
        {page.elements.map((el) => (
          <ElementView key={el.id} el={el} ctx={ctx} content={content} />
        ))}
      </g>
      {showGuides && <Guides geom={geom} format={format} page={page} />}
    </svg>
  )
})
