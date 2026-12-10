import { useEffect } from 'react'
import { registerContent, type ItemProps } from './registry'
import { InlineSvg } from '../elements'
import { bookAssetUrl, trackImage } from '../assets'
import { fontFamily } from '../fonts'
import { TextBlock } from '../TextBlock'
import { lw } from '../context'
import type { Rect } from '@/lib/geometry'

const INK = '#111111'

function fit(rect: Rect, w: number, h: number): Rect {
  const s = Math.min(rect.w / w, rect.h / h)
  return { x: rect.x + (rect.w - w * s) / 2, y: rect.y + (rect.h - h * s) / 2, w: w * s, h: h * s }
}

/** Paths with styles (christmas): s = stroke, f = white fill + stroke, u = union run (outer outline only). */
function styledPaths(paths: string[], styles: string, sw: number): React.ReactNode[] {
  const out: React.ReactNode[] = []
  let i = 0
  while (i < paths.length) {
    if (styles[i] === 'u') {
      let j = i
      while (j < paths.length && styles[j] === 'u') j++
      for (let k = i; k < j; k++) out.push(<path key={`us${k}`} d={paths[k]} strokeWidth={sw * 2} />)
      for (let k = i; k < j; k++) out.push(<path key={`uf${k}`} d={paths[k]} fill="#ffffff" stroke="none" />)
      i = j
      continue
    }
    out.push(<path key={i} d={paths[i]} fill={styles[i] === 'f' ? '#ffffff' : undefined} />)
    i++
  }
  return out
}

/** Styled mandalas: each group is drawn `rot` times, rotated evenly around the centre, in order
 *  (later groups cover earlier ones where their shapes are filled white). */
function renderGroups(groups: { paths: string[]; styles?: string; rot?: number }[], cx: number, cy: number, sw: number): React.ReactNode[] {
  const out: React.ReactNode[] = []
  groups.forEach((g, gi) => {
    const n = Math.max(1, g.rot ?? 1)
    const body = typeof g.styles === 'string' ? styledPaths(g.paths, g.styles, sw) : g.paths.map((d, i) => <path key={i} d={d} />)
    for (let k = 0; k < n; k++) {
      out.push(
        <g key={`g${gi}-${k}`} transform={k ? `rotate(${((k * 360) / n).toFixed(4)} ${cx} ${cy})` : undefined}>
          {body}
        </g>
      )
    }
  })
  return out
}

function VectorArt({ item, rect, lineWidthPt, clipId }: { item: any; rect: Rect; lineWidthPt: number; clipId: string }) {
  const [vx, vy, vw, vh] = item.viewBox as number[]
  const r = fit(rect, vw, vh)
  const scale = r.w / vw
  const sw = lw(lineWidthPt) / scale
  return (
    <svg x={r.x} y={r.y} width={r.w} height={r.h} viewBox={`${vx} ${vy} ${vw} ${vh}`}>
      {item.clip && (
        <defs>
          <clipPath id={clipId}>
            <path d={item.clip} />
          </clipPath>
        </defs>
      )}
      <g clipPath={item.clip ? `url(#${clipId})` : undefined} fill="none" stroke={INK} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
        {typeof item.styles === 'string' ? styledPaths(item.paths, item.styles, sw) : item.paths.map((d: string, i: number) => <path key={i} d={d} />)}
        {Array.isArray(item.groups) && renderGroups(item.groups, vx + vw / 2, vy + vh / 2, sw)}
      </g>
      {item.outline && <path d={item.outline} fill="none" stroke={INK} strokeWidth={sw * 1.8} strokeLinejoin="round" />}
    </svg>
  )
}

function RasterArt({ src, rect, w, h }: { src: string; rect: Rect; w: number; h: number }) {
  useEffect(() => {
    void trackImage(src)
  }, [src])
  const r = fit(rect, w, h)
  return <image href={src} x={r.x} y={r.y} width={r.w} height={r.h} preserveAspectRatio="xMidYMid meet" />
}

function Coloring({ ctx, rect, item }: ItemProps) {
  const p = ctx.page.params
  const showTitle = !!p.title && !ctx.format.header.show
  const titleH = showTitle ? 34 : 0
  const phraseH = p.phrase ? 40 : 0
  const art: Rect = { x: rect.x, y: rect.y + titleH, w: rect.w, h: rect.h - titleH - phraseH }
  const tf = fontFamily(ctx.format.fonts.title)
  const bf = fontFamily(ctx.format.fonts.body)
  let body: React.ReactNode = null
  if (item.source === 'mandala' || item.source === 'pattern' || item.source === 'christmas') {
    body = <VectorArt item={item} rect={art} lineWidthPt={p.lineWidthPt ?? 1.2} clipId={`clip-${ctx.page.id}`} />
  } else if (item.source === 'import' && item.svgFile) {
    const r = fit(art, item.width, item.height)
    body = <InlineSvg url={bookAssetUrl(ctx.book.id, item.svgFile)} r={r} />
  } else if (item.source === 'import' && item.pngFile) {
    body = <RasterArt src={bookAssetUrl(ctx.book.id, item.pngFile)} rect={art} w={item.width} h={item.height} />
  }
  return (
    <g>
      {showTitle && <TextBlock x={rect.x} y={rect.y} w={rect.w} text={p.title} family={tf} size={20} weight={700} align="center" />}
      {body}
      {p.phrase && <TextBlock x={rect.x} y={rect.y + rect.h - phraseH + 10} w={rect.w} text={p.phrase} family={bf} size={14} align="center" italic />}
    </g>
  )
}

registerContent('coloring', { render: (p) => <Coloring {...p} /> })
