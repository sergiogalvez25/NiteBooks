import { memo, useEffect } from 'react'
import type { PageElement } from '@/lib/model'
import type { Rect } from '@/lib/geometry'
import { fontFamily } from './fonts'
import { TextBlock } from './TextBlock'
import { bookAssetUrl, resAssetUrl, trackImage, useSvg } from './assets'
import type { RenderCtx } from './context'
import { lw } from './context'
import { PageContent } from './content/PageContent'

export function elementRect(el: PageElement, content: Rect): Rect {
  if (el.props?.autoFit) return content
  return { x: el.x, y: el.y, w: el.w, h: el.h }
}

function TextEl({ el, r }: { el: PageElement; r: Rect }) {
  const p = el.props
  return (
    <TextBlock
      x={r.x}
      y={r.y}
      w={r.w}
      h={r.h}
      text={p.text ?? ''}
      family={fontFamily(p.fontId)}
      size={p.sizePt ?? 14}
      color={p.color ?? '#111'}
      align={p.align ?? 'left'}
      weight={p.bold ? 700 : 400}
      italic={p.italic}
      lineHeight={p.lineHeight ?? 1.25}
      valign={p.valign ?? 'top'}
    />
  )
}

function ImageEl({ el, r, bookId }: { el: PageElement; r: Rect; bookId: string }) {
  const src = el.props.src ? bookAssetUrl(bookId, el.props.src) : null
  useEffect(() => {
    if (src) void trackImage(src)
  }, [src])
  if (!src) return null
  const par = el.props.fit === 'fill' ? 'none' : el.props.fit === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'
  return <image href={src} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio={par} />
}

/** Inline SVG (library asset or book asset), scaled into the rect. */
export const InlineSvg = memo(function InlineSvg({ url, r, fit = 'meet', color }: { url: string; r: Rect; fit?: 'meet' | 'slice' | 'none'; color?: string }) {
  const svg = useSvg(url)
  if (!svg) return null
  const [vx, vy, vw, vh] = svg.viewBox
  return (
    <svg
      x={r.x}
      y={r.y}
      width={r.w}
      height={r.h}
      viewBox={`${vx} ${vy} ${vw} ${vh}`}
      preserveAspectRatio={fit === 'none' ? 'none' : `xMidYMid ${fit}`}
      style={color ? { color } : undefined}
      dangerouslySetInnerHTML={{ __html: svg.inner }}
    />
  )
})

function SvgEl({ el, r, bookId }: { el: PageElement; r: Rect; bookId: string }) {
  const url = el.props.asset ? resAssetUrl(`svg-assets/${el.props.asset}`) : el.props.src ? bookAssetUrl(bookId, el.props.src) : null
  if (!url) return null
  return <InlineSvg url={url} r={r} color={el.props.color} />
}

function starPath(cx: number, cy: number, ro: number, ri: number, n = 5): string {
  let d = ''
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? ro : ri
    const a = (Math.PI * i) / n - Math.PI / 2
    d += `${i === 0 ? 'M' : 'L'}${cx + r * Math.cos(a)},${cy + r * Math.sin(a)}`
  }
  return d + 'Z'
}

function ShapeEl({ el, r }: { el: PageElement; r: Rect }) {
  const p = el.props
  const stroke = p.stroke ?? '#111'
  const sw = lw(p.strokeWidth ?? 1)
  const fill = p.fill && p.fill !== 'none' ? p.fill : 'none'
  const dash = p.dashed ? `${sw * 3} ${sw * 2.5}` : undefined
  switch (p.shape) {
    case 'ellipse':
      return <ellipse cx={r.x + r.w / 2} cy={r.y + r.h / 2} rx={Math.max(0, r.w / 2 - sw / 2)} ry={Math.max(0, r.h / 2 - sw / 2)} fill={fill} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
    case 'line':
      return <line x1={r.x} y1={r.y + r.h / 2} x2={r.x + r.w} y2={r.y + r.h / 2} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} strokeLinecap="round" />
    case 'star':
      return <path d={starPath(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) / 2 - sw, Math.min(r.w, r.h) / 4.6)} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" strokeDasharray={dash} />
    default:
      return (
        <rect
          x={r.x + sw / 2}
          y={r.y + sw / 2}
          width={Math.max(0, r.w - sw)}
          height={Math.max(0, r.h - sw)}
          rx={p.radius ?? 0}
          fill={fill}
          stroke={stroke}
          strokeWidth={sw}
          strokeDasharray={dash}
        />
      )
  }
}

export const ElementView = memo(function ElementView({ el, ctx, content }: { el: PageElement; ctx: RenderCtx; content: Rect }) {
  if (el.props?.hidden) return null
  const r = elementRect(el, content)
  const transform = el.rotation ? `rotate(${el.rotation} ${r.x} ${r.y})` : undefined
  let node: React.ReactNode = null
  switch (el.type) {
    case 'puzzle':
      node = <PageContent ctx={ctx} rect={r} />
      break
    case 'text':
      node = <TextEl el={el} r={r} />
      break
    case 'image':
      node = <ImageEl el={el} r={r} bookId={ctx.book.id} />
      break
    case 'svg':
      node = <SvgEl el={el} r={r} bookId={ctx.book.id} />
      break
    case 'shape':
      node = <ShapeEl el={el} r={r} />
      break
  }
  return (
    <g transform={transform} data-el={el.id}>
      {node}
    </g>
  )
})
