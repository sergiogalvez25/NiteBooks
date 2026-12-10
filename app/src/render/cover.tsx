/**
 * Generated KDP wraparound cover: back cover + spine + front cover, with bleed.
 * Covers always print in colour on KDP, so the real palette is used even for B/W interiors.
 */
import { useId, type ReactNode } from 'react'
import type { Book, CoverDesign, Page } from '@/lib/model'
import { defaultCoverDesign } from '@/lib/model'
import { coverGeometry, coverTexts, type CoverGeometry } from '@/lib/cover'
import { contentArea, kdpGeometry, type Rect } from '@/lib/geometry'
import { inToPt, KDP } from '@/lib/kdpSpecs'
import { bookAssetUrl } from './assets'
import { fontFamily } from './fonts'
import { fitFontSize } from './text'
import { TextBlock } from './TextBlock'
import { INK, lw, type RenderMode } from './context'
import { Frame, OrnamentShape, contrast, mix, textOn } from './design'
import { PageContent } from './content/PageContent'

const FALLBACK = ['#1f2937', '#2563eb', '#f59e0b', '#e5e7eb']

interface Ctx {
  book: Book
  design: CoverDesign
  g: CoverGeometry
  mode: RenderMode
  c: string[]
  bg: string
  shape: string
  tf: string
  bf: string
  texts: ReturnType<typeof coverTexts>
  uid: string
}

/** Readable text on a background, preferring a palette colour when it contrasts enough. */
function inkOn(bg: string, preferred: string[]): string {
  for (const p of preferred) if (contrast(p, bg) >= 4) return p
  return textOn(bg)
}

function contentPages(book: Book): Page[] {
  return book.pages.filter((p) => p.role === 'content' && p.generated)
}

/** Front art: a representative page (not the first warm-up sheet). */
function heroPage(book: Book): Page | undefined {
  const pages = contentPages(book)
  return pages[Math.min(pages.length - 1, Math.floor(pages.length * 0.4))]
}

/** Back previews: other kinds first (variety), then pages from other parts of the book. */
function backPages(book: Book): Page[] {
  const pages = contentPages(book)
  const hero = heroPage(book)
  const out: Page[] = []
  for (const p of pages) if (p.kind !== hero?.kind && !out.some((o) => o.kind === p.kind)) out.push(p)
  for (const f of [0.15, 0.85]) {
    const p = pages[Math.floor(pages.length * f)]
    if (p && p !== hero && !out.includes(p)) out.push(p)
  }
  return out.slice(0, 2)
}

/** Interior preview (generated content of a page) inside a white card. */
function ArtCard({ ctx, rect, page, rotate = 0, radius = 10, round = false }: { ctx: Ctx; rect: Rect; page?: Page; rotate?: number; radius?: number; round?: boolean }) {
  const { book, design, mode, c } = ctx
  const clip = `${ctx.uid}-art-${Math.round(rect.x)}-${Math.round(rect.y)}`
  const cx = rect.x + rect.w / 2
  const cy = rect.y + rect.h / 2
  const pad = Math.min(rect.w, rect.h) * (round ? 0.2 : 0.06)
  const inner = { x: rect.x + pad, y: rect.y + pad, w: rect.w - 2 * pad, h: rect.h - 2 * pad }
  let art: ReactNode = null
  if (design.art === 'image' && book.cover.file) {
    art = <image href={bookAssetUrl(book.id, book.cover.file)} x={rect.x} y={rect.y} width={rect.w} height={rect.h} preserveAspectRatio="xMidYMid slice" />
  } else if (design.art !== 'none' && page) {
    // Lay the content out at its real interior size, then scale it into the card (same look as inside).
    const geom = kdpGeometry(book.format, book.pages.length, page.index)
    const area = contentArea(book.format, geom.live, page)
    // A mandala is round: in a round card it fills the circle (the clip hides the empty page around it).
    const roundArt = round && page.kind === 'coloring' && page.generated?.items?.[0]?.source === 'mandala'
    const s = roundArt ? (Math.min(rect.w, rect.h) * 0.86) / area.w : Math.min(inner.w / area.w, inner.h / area.h)
    const ox = inner.x + (inner.w - area.w * s) / 2
    const oy = inner.y + (inner.h - area.h * s) / 2
    art = (
      <g transform={`translate(${ox} ${oy}) scale(${s})`}>
        <PageContent ctx={{ book, page, format: book.format, geom, mode: mode === 'editor' ? 'thumb' : mode, physicalIndex: page.index }} rect={{ x: 0, y: 0, w: area.w, h: area.h }} />
      </g>
    )
  } else {
    const n = 5
    art = (
      <g>
        {Array.from({ length: n }, (_, i) => (
          <OrnamentShape key={i} kind={book.format.design?.ornament !== 'none' ? book.format.design.ornament : 'stars'} x={rect.x + (rect.w * (i + 1)) / (n + 1)} y={cy} size={Math.min(rect.w / (n + 2), rect.h * 0.4)} fill={i % 2 ? c[1] : c[2]} fill2={i % 2 ? c[2] : c[1]} rotate={(i - 2) * 9} />
        ))}
      </g>
    )
  }
  return (
    <g transform={rotate ? `rotate(${rotate} ${cx} ${cy})` : undefined}>
      <defs>
        <clipPath id={clip}>{round ? <circle cx={cx} cy={cy} r={Math.min(rect.w, rect.h) / 2} /> : <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx={radius} />}</clipPath>
      </defs>
      {round ? (
        <circle cx={cx + 3} cy={cy + 4} r={Math.min(rect.w, rect.h) / 2} fill="#000" opacity={0.12} />
      ) : (
        <rect x={rect.x + 3} y={rect.y + 4} width={rect.w} height={rect.h} rx={radius} fill="#000" opacity={0.12} />
      )}
      {round ? <circle cx={cx} cy={cy} r={Math.min(rect.w, rect.h) / 2} fill="#ffffff" /> : <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx={radius} fill="#ffffff" />}
      <g clipPath={`url(#${clip})`}>{art}</g>
      {round ? (
        <circle cx={cx} cy={cy} r={Math.min(rect.w, rect.h) / 2} fill="none" stroke={c[0]} strokeWidth={lw(1.5)} />
      ) : (
        <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} rx={radius} fill="none" stroke={c[0]} strokeWidth={lw(1.2)} />
      )}
    </g>
  )
}

/** Round badge with the tagline. */
function Badge({ ctx, x, y, r }: { ctx: Ctx; x: number; y: number; r: number }) {
  const text = ctx.texts.tagline
  if (!text) return null
  const fill = ctx.c[2]
  const ink = textOn(fill)
  const size = fitFontSize(text, ctx.bf, r * 0.42, 7, r * 1.45, r * 1.25, 1.1, 700)
  return (
    <g transform={`rotate(-10 ${x} ${y})`} data-cover="badge">
      <circle cx={x} cy={y} r={r} fill={fill} />
      <circle cx={x} cy={y} r={r - 4} fill="none" stroke={ink} strokeWidth={lw(0.8)} strokeDasharray="2 3" opacity={0.7} />
      <TextBlock x={x - r * 0.72} y={y - r * 0.62} w={r * 1.45} h={r * 1.25} valign="middle" text={text} family={ctx.bf} size={size} weight={700} align="center" lineHeight={1.1} color={ink} />
    </g>
  )
}

function TitleBlock({ ctx, box, color, align = 'center' }: { ctx: Ctx; box: Rect; color: string; align?: 'center' | 'left' }) {
  const { title, subtitle } = ctx.texts
  const titleH = subtitle ? box.h * 0.68 : box.h
  const size = fitFontSize(title, ctx.tf, Math.min(64, box.w * 0.14), 14, box.w, titleH, 1.08, 700)
  const subSize = Math.max(10, Math.min(size * 0.38, 20))
  return (
    <g data-cover="title">
      <TextBlock x={box.x} y={box.y} w={box.w} h={titleH} valign="middle" text={title} family={ctx.tf} size={size} weight={700} align={align} lineHeight={1.08} color={color} />
      {subtitle && <TextBlock x={box.x} y={box.y + titleH + 4} w={box.w} h={box.h - titleH - 4} valign="top" text={subtitle} family={ctx.bf} size={subSize} align={align} lineHeight={1.2} color={color} />}
    </g>
  )
}

function Author({ ctx, front, color }: { ctx: Ctx; front: Rect; color: string }) {
  if (!ctx.texts.author) return null
  const s = ctx.g.safe
  return <TextBlock x={front.x + s} y={front.y + front.h - s - 24} w={front.w - 2 * s} h={24} valign="bottom" text={ctx.texts.author} family={ctx.bf} size={Math.min(18, front.w * 0.04)} weight={600} align="center" color={color} />
}

function OrnRow({ ctx, cx, y, n, size, colors }: { ctx: Ctx; cx: number; y: number; n: number; size: number; colors?: [string, string] }) {
  const kind = ctx.book.format.design?.ornament && ctx.book.format.design.ornament !== 'none' ? ctx.book.format.design.ornament : 'stars'
  const [a, b] = colors ?? [ctx.c[1], ctx.c[2]]
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const mid = (n - 1) / 2
        const s = i === mid ? size * 1.35 : size * (1 - Math.abs(i - mid) * 0.1)
        return <OrnamentShape key={i} kind={kind} x={cx + (i - mid) * size * 1.7} y={y} size={s} fill={i % 2 ? b : a} fill2={i % 2 ? a : b} rotate={(i - mid) * 9} />
      })}
    </g>
  )
}

// ------------------------------------------------------------------ front layouts
function Front({ ctx }: { ctx: Ctx }) {
  const { g, c, bg, shape, design } = ctx
  const F = g.front
  const s = g.safe
  const hero = heroPage(ctx.book)
  const right = g.width
  const top = 0
  const bottom = g.height
  const onBg = inkOn(bg, [c[0], INK])
  const onShape = inkOn(shape, ['#ffffff', c[3], INK])
  const cxF = F.x + F.w / 2
  switch (design.layout) {
    case 'band': {
      const bandB = F.y + F.h * 0.4
      return (
        <g data-cover-layout="band">
          <rect x={F.x} y={top} width={right - F.x} height={bandB} fill={shape} />
          <TitleBlock ctx={ctx} box={{ x: F.x + s, y: F.y + s, w: F.w - 2 * s, h: F.h * 0.4 - s - F.h * 0.08 }} color={onShape} />
          <ArtCard ctx={ctx} page={hero} rect={{ x: F.x + F.w * 0.18, y: bandB - F.h * 0.06, w: F.w * 0.64, h: F.h * 0.44 }} />
          <Badge ctx={ctx} x={F.x + F.w * 0.82} y={bandB + F.h * 0.03} r={F.w * 0.105} />
          <OrnRow ctx={ctx} cx={cxF} y={F.y + F.h * 0.88} n={5} size={F.w * 0.035} />
          <Author ctx={ctx} front={F} color={onBg} />
        </g>
      )
    }
    case 'frame': {
      const inset = s * 0.7
      const fmt = { ...ctx.book.format, colorMode: 'color' as const, frame: { ...ctx.book.format.frame, style: ctx.book.format.frame.style === 'none' ? 'double' : ctx.book.format.frame.style, widthPt: Math.max(1.5, ctx.book.format.frame.widthPt * 1.6), color: shape } }
      return (
        <g data-cover-layout="frame">
          <g transform={`translate(${F.x + inset} ${F.y + inset})`}>
            <Frame format={fmt} w={F.w - 2 * inset} h={F.h - 2 * inset} />
          </g>
          <TitleBlock ctx={ctx} box={{ x: F.x + s * 1.8, y: F.y + s * 2, w: F.w - 3.6 * s, h: F.h * 0.24 }} color={inkOn(bg, [shape, c[0], INK])} />
          <OrnRow ctx={ctx} cx={cxF} y={F.y + s * 2 + F.h * 0.27} n={3} size={F.w * 0.035} />
          <ArtCard ctx={ctx} page={hero} rect={{ x: F.x + F.w * 0.17, y: F.y + F.h * 0.36, w: F.w * 0.66, h: F.h * 0.42 }} />
          <Badge ctx={ctx} x={F.x + F.w * 0.83} y={F.y + F.h * 0.42} r={F.w * 0.1} />
          <Author ctx={ctx} front={{ ...F, h: F.h - s * 0.8 }} color={onBg} />
        </g>
      )
    }
    case 'split': {
      return (
        <g data-cover-layout="split">
          <polygon points={`${F.x},${top} ${right},${top} ${right},${F.y + F.h * 0.36} ${F.x},${F.y + F.h * 0.56}`} fill={shape} />
          <TitleBlock ctx={ctx} box={{ x: F.x + s, y: F.y + s, w: F.w - 2 * s, h: F.h * 0.3 }} color={onShape} />
          <ArtCard ctx={ctx} page={hero} rect={{ x: F.x + F.w * 0.24, y: F.y + F.h * 0.44, w: F.w * 0.62, h: F.h * 0.4 }} rotate={-4} />
          <Badge ctx={ctx} x={F.x + F.w * 0.2} y={F.y + F.h * 0.8} r={F.w * 0.1} />
          <Author ctx={ctx} front={F} color={onBg} />
        </g>
      )
    }
    case 'centered': {
      const r = Math.min(F.w * 0.34, F.h * 0.25)
      const cy = F.y + F.h * 0.56
      const ring = 12
      return (
        <g data-cover-layout="centered">
          <TitleBlock ctx={ctx} box={{ x: F.x + s, y: F.y + s, w: F.w - 2 * s, h: F.h * 0.26 }} color={inkOn(bg, ['#ffffff', c[3], c[0]])} />
          {Array.from({ length: ring }, (_, i) => {
            const a = (Math.PI * 2 * i) / ring - Math.PI / 2
            // none straight above (it would touch the subtitle) nor, for symmetry, straight below
            if (i === 0 || i === ring / 2) return null
            return <OrnamentShape key={i} kind={ctx.book.format.design?.ornament !== 'none' ? ctx.book.format.design.ornament : 'sparkles'} x={cxF + Math.cos(a) * (r + F.w * 0.06)} y={cy + Math.sin(a) * (r + F.w * 0.06)} size={F.w * 0.032} fill={i % 2 ? c[2] : c[1] === bg ? c[3] : c[1]} fill2={c[2]} rotate={(a * 180) / Math.PI} />
          })}
          <ArtCard ctx={ctx} page={hero} rect={{ x: cxF - r, y: cy - r, w: 2 * r, h: 2 * r }} round />
          <Badge ctx={ctx} x={F.x + F.w * 0.8} y={cy - r * 0.9} r={F.w * 0.1} />
          <Author ctx={ctx} front={F} color={inkOn(bg, ['#ffffff', c[3], c[0]])} />
        </g>
      )
    }
    case 'stripes': {
      const sh = F.h * 0.1
      const ribbonY = F.y + sh + F.h * 0.05
      const ribbonH = F.h * 0.22
      return (
        <g data-cover-layout="stripes">
          <rect x={F.x} y={top} width={right - F.x} height={F.y + sh} fill={shape} />
          <rect x={F.x} y={F.y + F.h - sh} width={right - F.x} height={bottom - (F.y + F.h - sh)} fill={shape} />
          <OrnRow ctx={ctx} cx={cxF} y={F.y + sh / 2 + 4} n={7} size={F.w * 0.03} colors={[c[3], c[2]]} />
          <rect x={F.x + s * 0.6} y={ribbonY} width={F.w - 1.2 * s} height={ribbonH} rx={8} fill={c[2]} />
          <TitleBlock ctx={ctx} box={{ x: F.x + s * 1.2, y: ribbonY + 8, w: F.w - 2.4 * s, h: ribbonH - 16 }} color={textOn(c[2])} />
          <ArtCard ctx={ctx} page={hero} rect={{ x: F.x + F.w * 0.18, y: ribbonY + ribbonH + F.h * 0.04, w: F.w * 0.64, h: F.h * 0.38 }} />
          <Badge ctx={ctx} x={F.x + F.w * 0.82} y={ribbonY + ribbonH + F.h * 0.05} r={F.w * 0.1} />
          {ctx.texts.author && <TextBlock x={F.x + s} y={F.y + F.h - sh} w={F.w - 2 * s} h={sh} valign="middle" text={ctx.texts.author} family={ctx.bf} size={Math.min(18, F.w * 0.04)} weight={600} align="center" color={onShape} />}
        </g>
      )
    }
    case 'arch':
    default: {
      const ax = F.x + F.w * 0.13
      const aw = F.w * 0.74
      const at = F.y + F.h * 0.31
      const ab = F.y + F.h * 0.86
      const rr = aw / 2
      return (
        <g data-cover-layout="arch">
          <path d={`M${ax} ${ab}V${at + rr}A${rr} ${rr} 0 0 1 ${ax + aw} ${at + rr}V${ab}Z`} fill={mix(shape, '#ffffff', 0.15)} />
          <path d={`M${ax + 8} ${ab - 8}V${at + rr}A${rr - 8} ${rr - 8} 0 0 1 ${ax + aw - 8} ${at + rr}V${ab - 8}Z`} fill="#ffffff" />
          <TitleBlock ctx={ctx} box={{ x: F.x + s, y: F.y + s, w: F.w - 2 * s, h: F.h * 0.24 }} color={onBg} />
          <ArtCard ctx={ctx} page={hero} rect={{ x: ax + aw * 0.12, y: at + rr * 0.35, w: aw * 0.76, h: ab - at - rr * 0.35 - aw * 0.12 }} radius={6} />
          <Badge ctx={ctx} x={ax + aw * 0.92} y={at + rr * 0.35} r={F.w * 0.095} />
          <Author ctx={ctx} front={F} color={onBg} />
        </g>
      )
    }
  }
}

// ------------------------------------------------------------------ back and spine
function Back({ ctx }: { ctx: Ctx }) {
  const { g, c, bg, shape } = ctx
  const B = g.back
  const s = g.safe
  const ink = inkOn(bg, [c[0], INK, '#ffffff'])
  const titleSize = Math.min(26, B.w * 0.06)
  const textSize = Math.max(9, Math.min(12.5, B.w * 0.026))
  const thumbs = backPages(ctx.book)
  const bc = g.barcode
  let y = B.y + s
  const nodes: ReactNode[] = []
  nodes.push(<TextBlock key="t" x={B.x + s} y={y} w={B.w - 2 * s} text={ctx.texts.title} family={ctx.tf} size={titleSize} weight={700} align="center" lineHeight={1.1} color={ink} />)
  y += titleSize * 1.25 * Math.min(2, Math.ceil(ctx.texts.title.length / 28)) + 10
  nodes.push(<OrnRow key="o" ctx={ctx} cx={B.x + B.w / 2} y={y} n={3} size={B.w * 0.03} />)
  y += B.w * 0.05
  const textH = B.h * 0.28
  nodes.push(<TextBlock key="d" x={B.x + s} y={y} w={B.w - 2 * s} h={textH} text={ctx.texts.backText} family={ctx.bf} size={textSize} lineHeight={1.45} align="center" color={ink} />)
  y += Math.min(textH, textSize * 1.45 * Math.ceil((ctx.texts.backText.length * textSize * 0.5) / (B.w - 2 * s))) + 16
  const pts = ctx.texts.backPoints
  const box = { x: B.x + B.w * 0.14, w: B.w * 0.72 }
  const lineH = textSize * 1.9
  const boxH = pts.length * lineH + 16
  if (pts.length) {
    nodes.push(<rect key="pb" x={box.x} y={y} width={box.w} height={boxH} rx={10} fill={mix(shape, '#ffffff', bg === shape ? 0.75 : 0.82)} />)
    pts.forEach((p, i) => {
      const py = y + 8 + i * lineH + lineH / 2
      nodes.push(<OrnamentShape key={`b${i}`} kind={ctx.book.format.design?.ornament !== 'none' ? ctx.book.format.design.ornament : 'stars'} x={box.x + 18} y={py} size={textSize} fill={c[1]} fill2={c[2]} />)
      nodes.push(
        <text key={`p${i}`} x={box.x + 32} y={py} fontFamily={ctx.bf} fontSize={textSize} fontWeight={600} fill={inkOn(mix(shape, '#ffffff', 0.8), [c[0], INK])} dominantBaseline="central">
          {p}
        </text>
      )
    })
  }
  // Two interior previews at the bottom left, never over the barcode area.
  const thumbBottom = B.y + B.h - s
  const th = Math.min(thumbBottom - (y + (pts.length ? boxH : 0) + 18), B.h * 0.4)
  const availW = bc.x - (B.x + s) - 16
  const tw = Math.min((availW - 12) / 2, th * 0.78)
  return (
    <g data-cover="back">
      {nodes}
      {th > 40 &&
        tw > 30 &&
        thumbs.map((p, i) => <ArtCard key={p.id} ctx={ctx} page={p} rect={{ x: B.x + s + i * (tw + 12), y: thumbBottom - th, w: tw, h: th }} rotate={i ? 3 : -3} radius={6} />)}
      <rect x={bc.x} y={bc.y} width={bc.w} height={bc.h} fill="#ffffff" data-cover="barcode" />
      {ctx.mode !== 'print' && (
        <g pointerEvents="none">
          <rect x={bc.x} y={bc.y} width={bc.w} height={bc.h} fill="none" stroke="#9ca3af" strokeDasharray="4 3" strokeWidth={0.8} />
          <text x={bc.x + bc.w / 2} y={bc.y + bc.h / 2} textAnchor="middle" dominantBaseline="central" fontSize={9} fill="#6b7280" fontFamily="'Inter UI', sans-serif">
            Código de barras (lo pone KDP)
          </text>
        </g>
      )}
    </g>
  )
}

function Spine({ ctx }: { ctx: Ctx }) {
  const { g, c } = ctx
  const S = g.spineRect
  const fill = ctx.shape
  if (!g.spineText) return <rect x={S.x} y={0} width={S.w} height={g.height} fill={fill} />
  const m = inToPt(KDP.spineMarginIn)
  const size = Math.max(7, Math.min(16, (S.w - 2 * m) * 0.62))
  const ink = inkOn(fill, ['#ffffff', c[3], INK])
  const label = ctx.texts.author ? `${ctx.texts.title}  ·  ${ctx.texts.author}` : ctx.texts.title
  const cx = S.x + S.w / 2
  const cy = S.y + S.h / 2
  return (
    <g data-cover="spine">
      <rect x={S.x} y={0} width={S.w} height={g.height} fill={fill} />
      <text x={cx} y={cy} transform={`rotate(90 ${cx} ${cy})`} textAnchor="middle" dominantBaseline="central" fontFamily={ctx.tf} fontSize={size} fontWeight={700} fill={ink} textLength={label.length * size * 0.55 > S.h - 2 * g.safe ? S.h - 2 * g.safe : undefined} lengthAdjust="spacingAndGlyphs">
        {label}
      </text>
    </g>
  )
}

function Guides({ g }: { g: CoverGeometry }) {
  const s = inToPt(KDP.coverSafeIn)
  return (
    <g pointerEvents="none" data-guides="1">
      <rect x={g.bleed} y={g.bleed} width={g.width - 2 * g.bleed} height={g.height - 2 * g.bleed} fill="none" stroke="#ef4444" strokeWidth={0.8} strokeDasharray="5 3" />
      <line x1={g.spineRect.x} x2={g.spineRect.x} y1={0} y2={g.height} stroke="#6366f1" strokeWidth={0.8} strokeDasharray="5 3" />
      <line x1={g.spineRect.x + g.spineRect.w} x2={g.spineRect.x + g.spineRect.w} y1={0} y2={g.height} stroke="#6366f1" strokeWidth={0.8} strokeDasharray="5 3" />
      {[g.back, g.front].map((r, i) => (
        <rect key={i} x={r.x + s} y={r.y + s} width={r.w - 2 * s} height={r.h - 2 * s} fill="none" stroke="#10b981" strokeWidth={0.6} strokeDasharray="2 3" />
      ))}
    </g>
  )
}

export interface CoverSvgProps {
  book: Book
  mode: RenderMode
  /** Pixel width; omit for print (pt units). */
  pixelWidth?: number
  /** Whole wraparound or only the front panel (thumbnails, previews). */
  part?: 'wrap' | 'front'
  showGuides?: boolean
  pageCount?: number
}

export function CoverSvg({ book, mode, pixelWidth, part = 'wrap', showGuides, pageCount }: CoverSvgProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const design = book.cover.generator ?? defaultCoverDesign()
  const g = coverGeometry(book, pageCount ?? book.pages.length)
  const pal = book.format.palette?.length === 4 ? book.format.palette : FALLBACK
  const c = pal.map((x, i) => (/^#[0-9a-f]{6}$/i.test(x) ? x : FALLBACK[i]))
  const light = mix(c[3], '#ffffff', 0.35)
  const dark = contrast(c[0], '#ffffff') >= 7 ? c[0] : mix(c[0], INK, 0.5)
  const bg = design.background === 'accent' ? c[1] : design.background === 'dark' ? dark : light
  const shape = design.background === 'accent' ? dark : c[1]
  const ctx: Ctx = { book, design, g, mode, c, bg, shape, tf: fontFamily(book.format.fonts.title), bf: fontFamily(book.format.fonts.body), texts: coverTexts(book, design), uid }
  const view = part === 'front' ? { x: g.front.x, y: g.front.y, w: g.front.w, h: g.front.h } : { x: 0, y: 0, w: g.width, h: g.height }
  const units = pixelWidth ? '' : 'pt'
  const w = pixelWidth ?? view.w
  const h = pixelWidth ? (pixelWidth * view.h) / view.w : view.h
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={`${w}${units}`} height={`${h}${units}`} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} style={{ display: 'block', background: 'white' }} data-testid="cover-svg">
      <rect x={0} y={0} width={g.width} height={g.height} fill={bg} />
      {part === 'wrap' && <Back ctx={ctx} />}
      {part === 'wrap' && <Spine ctx={ctx} />}
      <Front ctx={ctx} />
      {showGuides && part === 'wrap' && <Guides g={g} />}
    </svg>
  )
}
