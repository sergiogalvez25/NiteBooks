/**
 * Sales images for a book: mockups, interior previews, "what's inside", single pages, flat
 * cover and an Amazon A+ banner. They are composed from the same SVG pieces as the book
 * (cover and pages) and rasterized to PNG with the fonts embedded as data URLs.
 */
import type { ReactElement, ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Book, Page } from '@/lib/model'
import { kdpGeometry } from '@/lib/geometry'
import { coverTexts } from '@/lib/cover'
import { fontsUsed } from '@/lib/preflight'
import { PageSvg } from '@/render/PageSvg'
import { CoverSvg } from '@/render/cover'
import { OrnamentShape, mix, textOn } from '@/render/design'
import { TextBlock } from '@/render/TextBlock'
import { ensureFontsLoaded, fontFamily, useFonts } from '@/render/fonts'
import { fitFontSize, measureText } from '@/render/text'

export interface MarketingImage {
  name: string
  dataUrl: string
}

const ETSY = { w: 2700, h: 2025 }
const nf = (n: number, d = 1) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d })
const cmLabel = (wPt: number, hPt: number) => `${nf((wPt / 72) * 2.54)} × ${nf((hPt / 72) * 2.54)} cm`

// ------------------------------------------------------------------ helpers
function palette(book: Book): string[] {
  const p = book.format.palette ?? []
  const fb = ['#1f2937', '#2563eb', '#f59e0b', '#e5e7eb']
  return [0, 1, 2, 3].map((i) => (/^#[0-9a-f]{6}$/i.test(p[i] ?? '') ? p[i] : fb[i]))
}

/** Representative generated pages: other kinds first, then spread through the book. */
export function samplePages(book: Book, n: number): Page[] {
  const pages = book.pages.filter((p) => p.role === 'content' && p.generated)
  const out: Page[] = []
  for (const p of pages) if (!out.some((o) => o.kind === p.kind)) out.push(p)
  for (let i = 0; out.length < n && i < n * 3; i++) {
    const p = pages[Math.floor(((i % n) + 0.5 + Math.floor(i / n) * 0.3) * (pages.length / n)) % Math.max(1, pages.length)]
    if (p && !out.includes(p)) out.push(p)
  }
  return out.slice(0, n)
}

function pageAspect(book: Book): number {
  return book.format.trimHeightPt / book.format.trimWidthPt
}

/** A page drawn at width w (px) inside a <g>. */
function PageAt({ book, page, w }: { book: Book; page: Page; w: number }) {
  const geom = kdpGeometry(book.format, book.pages.length, page.index)
  return <PageSvg book={book} page={page} geom={geom} physicalIndex={page.index} mode="print" pixelWidth={w} />
}

function Shadow({ x, y, w, h, r = 0, blur = 18, opacity = 0.28 }: { x: number; y: number; w: number; h: number; r?: number; blur?: number; opacity?: number }) {
  return <rect x={x + blur * 0.4} y={y + blur * 0.7} width={w} height={h} rx={r} fill="#000" opacity={opacity} filter={`url(#blur${Math.round(blur)})`} />
}

function Defs({ blurs }: { blurs: number[] }) {
  return (
    <defs>
      {blurs.map((b) => (
        <filter key={b} id={`blur${Math.round(b)}`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={b} />
        </filter>
      ))}
    </defs>
  )
}

function Background({ book, W, H }: { book: Book; W: number; H: number }) {
  const c = palette(book)
  const kind = book.format.design?.ornament && book.format.design.ornament !== 'none' ? book.format.design.ornament : 'sparkles'
  return (
    <g>
      <rect width={W} height={H} fill={mix(c[3], '#ffffff', 0.45)} />
      <circle cx={W * 0.95} cy={H * 0.05} r={H * 0.42} fill={c[1]} opacity={0.1} />
      <circle cx={W * 0.03} cy={H * 0.98} r={H * 0.35} fill={c[2]} opacity={0.12} />
      {[
        [0.06, 0.1, 0.05],
        [0.93, 0.88, 0.045],
        [0.5, 0.06, 0.03],
        [0.04, 0.55, 0.03]
      ].map(([x, y, s], i) => (
        <g key={i} opacity={0.35}>
          <OrnamentShape kind={kind} x={W * x} y={H * y} size={H * s} fill={i % 2 ? c[1] : c[2]} fill2={i % 2 ? c[2] : c[1]} rotate={i * 17} />
        </g>
      ))}
    </g>
  )
}

function Pill({ x, y, text, size, bg, family, anchor = 'start', maxRight }: { x: number; y: number; text: string; size: number; bg: string; family: string; anchor?: 'start' | 'middle'; maxRight?: number }) {
  let w = measureText(text, family, size, 700) + size * 1.6
  if (maxRight !== undefined && x + w > maxRight) {
    size = size * ((maxRight - x - size * 1.6) / (w - size * 1.6))
    w = maxRight - x
  }
  const h = size * 1.7
  const left = anchor === 'middle' ? x - w / 2 : x
  return (
    <g>
      <rect x={left} y={y} width={w} height={h} rx={h / 2} fill={bg} />
      <text x={left + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="central" fontFamily={family} fontSize={size} fontWeight={700} fill={textOn(bg)}>
        {text}
      </text>
    </g>
  )
}

// ------------------------------------------------------------------ compositions
/** Book standing with thickness and shadow, two interior pages fanned out, badge and size line. */
function Mockup({ book, W, H, badge, line }: { book: Book; W: number; H: number; badge: string; line: string }) {
  const c = palette(book)
  const tf = fontFamily(book.format.fonts.title)
  const bf = fontFamily(book.format.fonts.body)
  let ch = H * 0.76
  let cw = ch / pageAspect(book)
  if (cw > W * 0.42) {
    cw = W * 0.42
    ch = cw * pageAspect(book)
  }
  const cx = W * 0.08
  const cy = (H - ch) / 2 + H * 0.02
  const pages = samplePages(book, 2)
  let ph = H * 0.6
  let pw = ph / pageAspect(book)
  // Both pages (the second shifted by 55 %) must fit between 53 % and 95 % of the width.
  if (pw * 1.55 > W * 0.42) {
    pw = (W * 0.42) / 1.55
    ph = pw * pageAspect(book)
  }
  const spots = [
    { x: W * 0.53, y: H * 0.26, r: -4 },
    { x: W * 0.53 + pw * 0.55, y: H * 0.2, r: 4 }
  ]
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs blurs={[22, 30]} />
      <Background book={book} W={W} H={H} />
      {pages.map((p, i) => {
        const s = spots[i]
        return (
          <g key={p.id} transform={`rotate(${s.r} ${s.x + pw / 2} ${s.y + ph / 2})`}>
            <Shadow x={s.x} y={s.y} w={pw} h={ph} blur={22} opacity={0.22} />
            <g transform={`translate(${s.x} ${s.y})`}>
              <PageAt book={book} page={p} w={pw} />
            </g>
          </g>
        )
      })}
      <Shadow x={cx} y={cy} w={cw + 22} h={ch} blur={30} opacity={0.35} />
      {[4, 3, 2, 1].map((i) => (
        <rect key={i} x={cx + i * 6} y={cy + i * 3} width={cw} height={ch} fill="#ffffff" stroke="#d9d9d9" strokeWidth={2} />
      ))}
      <g transform={`translate(${cx} ${cy})`}>
        <CoverSvg book={book} mode="print" part="front" pixelWidth={cw} />
      </g>
      <rect x={cx} y={cy} width={cw * 0.035} height={ch} fill="#000" opacity={0.12} />
      <Pill x={W * 0.53} y={H * 0.07} text={badge} size={H * 0.034} bg={c[1]} family={tf} maxRight={W * 0.96} />
      <text x={W * 0.53} y={H * 0.93} fontFamily={bf} fontSize={H * 0.03} fontWeight={600} fill={mix(c[0], '#ffffff', 0.1)}>
        {line}
      </text>
    </svg>
  )
}

function InteriorGrid({ book, W, H, heading }: { book: Book; W: number; H: number; heading: string }) {
  const c = palette(book)
  const tf = fontFamily(book.format.fonts.title)
  const pages = samplePages(book, 4)
  const n = Math.max(1, pages.length)
  let ph = H * 0.7
  let pw = ph / pageAspect(book)
  const gap = W * 0.025
  if (n * pw + (n - 1) * gap > W * 0.9) {
    pw = (W * 0.9 - (n - 1) * gap) / n
    ph = pw * pageAspect(book)
  }
  const x0 = (W - (n * pw + (n - 1) * gap)) / 2
  const headH = H * 0.13
  const blockTop = (H - (headH + ph)) / 2
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs blurs={[18]} />
      <Background book={book} W={W} H={H} />
      <text x={W / 2} y={blockTop + headH * 0.35} textAnchor="middle" dominantBaseline="central" fontFamily={tf} fontSize={H * 0.065} fontWeight={700} fill={c[0]}>
        {heading}
      </text>
      {pages.map((p, i) => {
        const x = x0 + i * (pw + gap)
        const y = blockTop + headH
        const r = i % 2 ? 1.5 : -1.5
        return (
          <g key={p.id} transform={`rotate(${r} ${x + pw / 2} ${y + ph / 2})`}>
            <Shadow x={x} y={y} w={pw} h={ph} blur={18} opacity={0.22} />
            <g transform={`translate(${x} ${y})`}>
              <PageAt book={book} page={p} w={pw} />
            </g>
          </g>
        )
      })}
    </svg>
  )
}

function Includes({ book, W, H, heading, lines }: { book: Book; W: number; H: number; heading: string; lines: string[] }) {
  const c = palette(book)
  const tf = fontFamily(book.format.fonts.title)
  const bf = fontFamily(book.format.fonts.body)
  const ch = H * 0.72
  const cw = ch / pageAspect(book)
  const cx = W * 0.08
  const cy = (H - ch) / 2
  const tx = cx + cw + W * 0.07
  const tw = W - tx - W * 0.06
  // Font size that makes every line fit between 22 % and 92 % of the height.
  const linesHeight = (s: number) => lines.reduce((acc, l) => acc + s * 1.25 * Math.max(1, Math.ceil(measureText(l, bf, s, 600) / (tw - s * 1.4))) + s * 0.75, 0)
  let size = H * 0.034
  while (size > H * 0.018 && linesHeight(size) > H * 0.7) size -= 2
  const kind = book.format.design?.ornament && book.format.design.ornament !== 'none' ? book.format.design.ornament : 'stars'
  let y = H * 0.24
  const items: ReactNode[] = []
  for (const [i, l] of lines.entries()) {
    items.push(<OrnamentShape key={`o${i}`} kind={kind} x={tx + size * 0.5} y={y + size * 0.62} size={size * 0.9} fill={c[1]} fill2={c[2]} />)
    items.push(<TextBlock key={`t${i}`} x={tx + size * 1.4} y={y} w={tw - size * 1.4} text={l} family={bf} size={size} weight={600} color={c[0]} lineHeight={1.25} />)
    y += size * 1.25 * Math.max(1, Math.ceil(measureText(l, bf, size, 600) / (tw - size * 1.4))) + size * 0.75
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs blurs={[26]} />
      <Background book={book} W={W} H={H} />
      <Shadow x={cx} y={cy} w={cw} h={ch} blur={26} opacity={0.3} />
      <g transform={`translate(${cx} ${cy})`}>
        <CoverSvg book={book} mode="print" part="front" pixelWidth={cw} />
      </g>
      <text x={tx} y={H * 0.14} dominantBaseline="central" fontFamily={tf} fontSize={H * 0.07} fontWeight={700} fill={c[0]}>
        {heading}
      </text>
      {items}
    </svg>
  )
}

/** One page on a soft background (landscape listing photo). */
function SinglePage({ book, page, W, H }: { book: Book; page: Page; W: number; H: number }) {
  const ph = H * 0.86
  const pw = ph / pageAspect(book)
  const x = (W - pw) / 2
  const y = (H - ph) / 2
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs blurs={[22]} />
      <Background book={book} W={W} H={H} />
      <Shadow x={x} y={y} w={pw} h={ph} blur={22} opacity={0.25} />
      <g transform={`translate(${x} ${y})`}>
        <PageAt book={book} page={page} w={pw} />
      </g>
    </svg>
  )
}

/** Amazon A+ "standard image header" module: 970 × 600. */
function APlus({ book, points }: { book: Book; points: string[] }) {
  const W = 970
  const H = 600
  const c = palette(book)
  const tf = fontFamily(book.format.fonts.title)
  const bf = fontFamily(book.format.fonts.body)
  const ch = 500
  const cw = ch / pageAspect(book)
  const cx = 40
  const cy = 50
  const tx = cx + cw + 40
  const tw = W - tx - 30
  const title = coverTexts(book).title
  const ts = fitFontSize(title, tf, 40, 18, tw, 110, 1.1, 700)
  const pages = samplePages(book, 3)
  const ph = 190
  const pw = ph / pageAspect(book)
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs blurs={[10, 14]} />
      <Background book={book} W={W} H={H} />
      <Shadow x={cx} y={cy} w={cw} h={ch} blur={14} opacity={0.3} />
      <g transform={`translate(${cx} ${cy})`}>
        <CoverSvg book={book} mode="print" part="front" pixelWidth={cw} />
      </g>
      <TextBlock x={tx} y={40} w={tw} h={110} valign="middle" text={title} family={tf} size={ts} weight={700} color={c[0]} lineHeight={1.1} />
      {points.slice(0, 3).map((p, i) => (
        <g key={i}>
          <circle cx={tx + 9} cy={180 + i * 40 + 11} r={7} fill={c[1]} />
          <text x={tx + 26} y={180 + i * 40 + 11} dominantBaseline="central" fontFamily={bf} fontSize={20} fontWeight={600} fill={c[0]}>
            {p}
          </text>
        </g>
      ))}
      {pages.map((p, i) => {
        const x = tx + i * (pw + 18)
        const y = H - ph - 40
        return (
          <g key={p.id}>
            <Shadow x={x} y={y} w={pw} h={ph} blur={10} opacity={0.22} />
            <g transform={`translate(${x} ${y})`}>
              <PageAt book={book} page={p} w={pw} />
            </g>
          </g>
        )
      })}
    </svg>
  )
}

// ------------------------------------------------------------------ Pinterest (vertical 2:3)
/** Pinterest's recommended pin size: 1000 × 1500 (2:3). */
export const PIN = { w: 1000, h: 1500 }

function PinTitle({ book, y, h, W }: { book: Book; y: number; h: number; W: number }) {
  const c = palette(book)
  const tf = fontFamily(book.format.fonts.title)
  const title = coverTexts(book).title
  const w = W * 0.86
  const size = fitFontSize(title, tf, 96, 44, w, h, 1.08, 700)
  return <TextBlock x={(W - w) / 2} y={y} w={w} h={h} valign="middle" align="center" text={title} family={tf} size={size} weight={700} color={c[0]} lineHeight={1.08} />
}

/** Big title, the front cover and the badge: the main pin of a book. */
function PinCover({ book, badge, line }: { book: Book; badge: string; line: string }) {
  const { w: W, h: H } = PIN
  const c = palette(book)
  const bf = fontFamily(book.format.fonts.body)
  let ch = H * 0.6
  let cw = ch / pageAspect(book)
  if (cw > W * 0.72) {
    cw = W * 0.72
    ch = cw * pageAspect(book)
  }
  const cx = (W - cw) / 2
  const cy = H * 0.235
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs blurs={[24]} />
      <Background book={book} W={W} H={H} />
      <PinTitle book={book} W={W} y={H * 0.035} h={H * 0.17} />
      <Shadow x={cx} y={cy} w={cw} h={ch} blur={24} opacity={0.32} />
      {[3, 2, 1].map((i) => (
        <rect key={i} x={cx + i * 5} y={cy + i * 3} width={cw} height={ch} fill="#ffffff" stroke="#d9d9d9" strokeWidth={2} />
      ))}
      <g transform={`translate(${cx} ${cy})`}>
        <CoverSvg book={book} mode="print" part="front" pixelWidth={cw} />
      </g>
      <rect x={cx} y={cy} width={cw * 0.035} height={ch} fill="#000" opacity={0.12} />
      <Pill x={W / 2} y={H * 0.875} text={badge} size={H * 0.03} bg={c[1]} family={bf} anchor="middle" maxRight={W * 0.95} />
      <text x={W / 2} y={H * 0.965} textAnchor="middle" fontFamily={bf} fontSize={H * 0.022} fontWeight={600} fill={mix(c[0], '#ffffff', 0.1)}>
        {line}
      </text>
    </svg>
  )
}

/** Four interior pages in a 2 × 2 grid under a heading. */
function PinInterior({ book, heading }: { book: Book; heading: string }) {
  const { w: W, h: H } = PIN
  const c = palette(book)
  const tf = fontFamily(book.format.fonts.title)
  const pages = samplePages(book, 4)
  const gap = W * 0.04
  let pw = (W * 0.86 - gap) / 2
  let ph = pw * pageAspect(book)
  const rows = pages.length > 2 ? 2 : 1
  if (rows * ph + (rows - 1) * gap > H * 0.72) {
    ph = (H * 0.72 - (rows - 1) * gap) / rows
    pw = ph / pageAspect(book)
  }
  const x0 = (W - (2 * pw + gap)) / 2
  const y0 = H * 0.17
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs blurs={[16]} />
      <Background book={book} W={W} H={H} />
      <text x={W / 2} y={H * 0.09} textAnchor="middle" dominantBaseline="central" fontFamily={tf} fontSize={H * 0.05} fontWeight={700} fill={c[0]}>
        {heading}
      </text>
      {pages.map((p, i) => {
        const x = x0 + (i % 2) * (pw + gap)
        const y = y0 + Math.floor(i / 2) * (ph + gap)
        const r = i % 2 ? 1.2 : -1.2
        return (
          <g key={p.id} transform={`rotate(${r} ${x + pw / 2} ${y + ph / 2})`}>
            <Shadow x={x} y={y} w={pw} h={ph} blur={16} opacity={0.22} />
            <g transform={`translate(${x} ${y})`}>
              <PageAt book={book} page={p} w={pw} />
            </g>
          </g>
        )
      })}
      <PinTitle book={book} W={W} y={H * 0.905} h={H * 0.08} />
    </svg>
  )
}

/** Cover on top and the "what's inside" list below. */
function PinIncludes({ book, heading, lines }: { book: Book; heading: string; lines: string[] }) {
  const { w: W, h: H } = PIN
  const c = palette(book)
  const tf = fontFamily(book.format.fonts.title)
  const bf = fontFamily(book.format.fonts.body)
  let ch = H * 0.43
  let cw = ch / pageAspect(book)
  if (cw > W * 0.6) {
    cw = W * 0.6
    ch = cw * pageAspect(book)
  }
  const cx = (W - cw) / 2
  const cy = H * 0.05
  const tx = W * 0.12
  const tw = W * 0.8
  const top = cy + ch + H * 0.1
  const lineH = (s: number, l: string) => s * 1.25 * Math.max(1, Math.ceil(measureText(l, bf, s, 600) / (tw - s * 1.4))) + s * 0.7
  let size = H * 0.034
  while (size > H * 0.02 && lines.reduce((a, l) => a + lineH(size, l), 0) > H - top - H * 0.04) size -= 2
  const kind = book.format.design?.ornament && book.format.design.ornament !== 'none' ? book.format.design.ornament : 'stars'
  let y = top
  const items: ReactNode[] = []
  for (const [i, l] of lines.entries()) {
    items.push(<OrnamentShape key={`o${i}`} kind={kind} x={tx + size * 0.5} y={y + size * 0.62} size={size * 0.9} fill={c[1]} fill2={c[2]} />)
    items.push(<TextBlock key={`t${i}`} x={tx + size * 1.4} y={y} w={tw - size * 1.4} text={l} family={bf} size={size} weight={600} color={c[0]} lineHeight={1.25} />)
    y += lineH(size, l)
  }
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
      <Defs blurs={[22]} />
      <Background book={book} W={W} H={H} />
      <Shadow x={cx} y={cy} w={cw} h={ch} blur={22} opacity={0.3} />
      <g transform={`translate(${cx} ${cy})`}>
        <CoverSvg book={book} mode="print" part="front" pixelWidth={cw} />
      </g>
      <text x={W / 2} y={cy + ch + H * 0.05} textAnchor="middle" dominantBaseline="central" fontFamily={tf} fontSize={H * 0.045} fontWeight={700} fill={c[0]}>
        {heading}
      </text>
      {items}
    </svg>
  )
}

// ------------------------------------------------------------------ rasterizing
const fontDataCache = new Map<string, string>()

async function toDataUrl(url: string): Promise<string> {
  const res = await fetch(url)
  const blob = await res.blob()
  return await new Promise((ok, ko) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result))
    r.onerror = () => ko(r.error)
    r.readAsDataURL(blob)
  })
}

/** @font-face rules with the font files inlined (SVG images cannot load external fonts). */
async function fontCss(book: Book): Promise<string> {
  const ids = new Set([...fontsUsed(book), 'nunito'])
  const fonts = useFonts.getState().fonts.filter((f) => ids.has(f.id) && f.commercialUse)
  const rules: string[] = []
  for (const f of fonts) {
    for (const [file, weight] of [
      [f.file, f.boldFile ? '400' : '100 900'],
      [f.boldFile, '700']
    ] as const) {
      if (!file) continue
      const key = file
      if (!fontDataCache.has(key)) fontDataCache.set(key, await toDataUrl(`estudio://res/fonts/${encodeURIComponent(file)}`))
      rules.push(`@font-face{font-family:'EL-${f.id}';src:url(${fontDataCache.get(key)});font-weight:${weight};}`)
    }
  }
  return rules.join('\n')
}

/** Book assets (imported images) referenced by estudio:// URLs, inlined as data URLs. */
async function inlineAssets(markup: string): Promise<string> {
  const urls = [...new Set([...markup.matchAll(/href="(estudio:\/\/[^"]+)"/g)].map((m) => m[1]))]
  for (const u of urls) {
    try {
      const data = await toDataUrl(u.replace(/&amp;/g, '&'))
      markup = markup.split(`"${u}"`).join(`"${data}"`)
    } catch {
      /* leave it: the image will be missing */
    }
  }
  return markup
}

async function rasterize(el: ReactElement, W: number, H: number, css: string): Promise<string> {
  let markup = renderToStaticMarkup(el)
  markup = markup.replace(/^<svg([^>]*)>/, (_m, attrs) => `<svg${attrs}><style>${css}</style>`)
  markup = await inlineAssets(markup)
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.width = W
    img.height = H
    await new Promise<void>((ok, ko) => {
      img.onload = () => ok()
      img.onerror = () => ko(new Error('No se pudo dibujar la imagen'))
      img.src = url
    })
    await img.decode().catch(() => undefined)
    await new Promise((r) => setTimeout(r, 60))
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, W, H)
    ctx.drawImage(img, 0, 0, W, H)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}

// ------------------------------------------------------------------ public API
export type MarketingKind = 'images' | 'etsy'

/**
 * Builds the images of a set:
 * - images: flat cover, mockup, interior, "what's inside", single pages and Amazon A+ banner;
 * - etsy: listing photos (4:3, 2700 × 2025) in upload order.
 */
export async function buildMarketingImages(book: Book, kind: MarketingKind, onProgress: (msg: string) => void = () => undefined): Promise<MarketingImage[]> {
  await ensureFontsLoaded(fontsUsed(book))
  const css = await fontCss(book)
  const t = coverTexts(book)
  const content = book.pages.filter((p) => p.role === 'content').length
  const trim = cmLabel(book.format.trimWidthPt, book.format.trimHeightPt)
  const singles = samplePages(book, 3)
  const jobs: { name: string; el: ReactElement; w: number; h: number }[] = []

  if (kind === 'etsy') {
    const lines = [
      ...t.backPoints.filter((p) => !/^Formato /.test(p)),
      'PDF en A4 (21 × 29,7 cm) y Carta (21,6 × 27,9 cm)',
      'Descarga inmediata: imprime en casa las veces que quieras',
      'Solo uso personal'
    ]
    jobs.push({ name: '01 Portada.png', el: <Mockup book={book} W={ETSY.w} H={ETSY.h} badge="Descarga digital · PDF imprimible" line={`${t.tagline || `${content} páginas`} · A4 y Carta`} />, ...ETSY })
    jobs.push({ name: '02 Interior.png', el: <InteriorGrid book={book} W={ETSY.w} H={ETSY.h} heading="Un vistazo al interior" />, ...ETSY })
    jobs.push({ name: '03 Qué incluye.png', el: <Includes book={book} W={ETSY.w} H={ETSY.h} heading="Qué incluye" lines={lines} />, ...ETSY })
    singles.forEach((p, i) => jobs.push({ name: `0${4 + i} Página de muestra ${i + 1}.png`, el: <SinglePage book={book} page={p} W={ETSY.w} H={ETSY.h} />, ...ETSY }))
  } else {
    const coverW = 1600
    const coverH = Math.round(coverW * pageAspect(book))
    const lines = [...t.backPoints, `${book.pages.length} páginas`, `Tamaño ${trim}`]
    jobs.push({ name: 'Portada.png', el: <CoverSvg book={book} mode="print" part="front" pixelWidth={coverW} />, w: coverW, h: coverH })
    jobs.push({ name: 'Montaje del libro.png', el: <Mockup book={book} W={ETSY.w} H={ETSY.h} badge={t.tagline || `${content} páginas`} line={`${book.pages.length} páginas · ${trim}`} />, ...ETSY })
    jobs.push({ name: 'Interior.png', el: <InteriorGrid book={book} W={ETSY.w} H={ETSY.h} heading="Un vistazo al interior" />, ...ETSY })
    jobs.push({ name: 'Qué incluye.png', el: <Includes book={book} W={ETSY.w} H={ETSY.h} heading="Qué incluye" lines={lines} />, ...ETSY })
    singles.forEach((p, i) => {
      const w = 1600
      jobs.push({ name: `Página de muestra ${i + 1}.png`, el: <PageAt book={book} page={p} w={w} />, w, h: Math.round((w * kdpGeometry(book.format, book.pages.length, p.index).height) / kdpGeometry(book.format, book.pages.length, p.index).width) })
    })
    jobs.push({ name: 'A+ Amazon 970x600.png', el: <APlus book={book} points={t.backPoints} />, w: 970, h: 600 })
    // Vertical pins for Pinterest (Publicaciones).
    jobs.push({ name: 'Pinterest 1 Portada.png', el: <PinCover book={book} badge={t.tagline || `${content} actividades`} line={`${book.pages.length} páginas · ${trim}`} />, ...PIN })
    jobs.push({ name: 'Pinterest 2 Interior.png', el: <PinInterior book={book} heading="Un vistazo al interior" />, ...PIN })
    jobs.push({ name: 'Pinterest 3 Qué incluye.png', el: <PinIncludes book={book} heading="Qué incluye" lines={t.backPoints.slice(0, 6)} />, ...PIN })
  }

  const out: MarketingImage[] = []
  for (const [i, j] of jobs.entries()) {
    onProgress(`Creando imágenes (${i + 1}/${jobs.length})…`)
    out.push({ name: j.name, dataUrl: await rasterize(j.el, j.w, j.h, css) })
  }
  return out
}
