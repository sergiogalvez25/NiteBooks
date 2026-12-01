/**
 * Page furniture driven by `format.design` and `format.palette`: frames, headers, corner
 * ornaments, soft backdrops and page-number badges. Shared by the editor and the PDF export.
 * Palette roles: [0] ink, [1] accent, [2] second accent, [3] light. In black-and-white mode
 * every colour becomes its grey equivalent.
 */
import type { ReactNode } from 'react'
import type { BookFormat, Ornament } from '@/lib/model'
import { frameBand } from '@/lib/geometry'
import { INK, lw } from './context'
import { measureText } from './text'

// ------------------------------------------------------------------ colour
function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '')
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function toHex([r, g, b]: number[]): string {
  return `#${[r, g, b].map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
}

export function grey(hex: string): string {
  const c = rgb(hex)
  if (!c) return INK
  const g = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]
  return toHex([g, g, g])
}

/** Mix `a` towards `b` (t = 0 → a, 1 → b). */
export function mix(a: string, b: string, t: number): string {
  const x = rgb(a)
  const y = rgb(b)
  if (!x || !y) return a
  return toHex(x.map((v, i) => v + (y[i] - v) * t))
}

export function luminance(hex: string): number {
  const c = rgb(hex)
  if (!c) return 0
  const lin = c.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]
}

export function contrast(a: string, b: string): number {
  const [l1, l2] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (l1 + 0.05) / (l2 + 0.05)
}

const FALLBACK = ['#111111', '#555555', '#999999', '#dddddd']

/** Palette colour `i`, grey in black-and-white mode. */
export function tone(format: BookFormat, i: number): string {
  const c = format.palette?.[i] || FALLBACK[i]
  return format.colorMode === 'color' ? c : grey(c)
}

/** Very light version of a palette colour (backgrounds). */
export function tint(format: BookFormat, i = 3, amount = 0.55): string {
  return mix(tone(format, i), '#ffffff', amount)
}

/** Readable text colour on a background. */
export function textOn(bg: string): string {
  return contrast(bg, '#ffffff') >= contrast(bg, INK) ? '#ffffff' : INK
}

/** Colour of titles: ink or accent, darkened if it would not read on white. */
export function titleInk(format: BookFormat): string {
  const want = format.design?.titleColor === 'accent' ? tone(format, 1) : tone(format, 0)
  let c = want
  for (let i = 0; i < 6 && contrast(c, '#ffffff') < 3; i++) c = mix(c, INK, 0.25)
  return c
}

/** Darkest colour usable for lines (frames, ribbons). */
export function lineInk(format: BookFormat): string {
  return format.colorMode === 'color' ? format.frame.color : format.frame.color === '#000000' ? INK : grey(format.frame.color)
}

// ------------------------------------------------------------------ ornaments
function starPoints(n: number, outer: number, inner: number): string {
  const pts: string[] = []
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? inner : outer
    const a = (Math.PI * i) / n - Math.PI / 2
    pts.push(`${(Math.cos(a) * r).toFixed(3)},${(Math.sin(a) * r).toFixed(3)}`)
  }
  return pts.join(' ')
}

/** One motif centred on (x, y), `size` pt wide. Drawn in a unit box scaled to size/2. */
export function OrnamentShape({ kind, x, y, size, fill, fill2, rotate = 0 }: { kind: Ornament; x: number; y: number; size: number; fill: string; fill2: string; rotate?: number }) {
  if (kind === 'none') return null
  const s = size / 2
  const sw = lw(0.7) / s // stroke width in unit coordinates (≥ 0.5 pt once scaled)
  let body: ReactNode = null
  switch (kind) {
    case 'stars':
      body = <polygon points={starPoints(5, 1, 0.45)} fill={fill} />
      break
    case 'sparkles':
      body = (
        <g fill={fill}>
          <path d="M0 -1 Q0.12 -0.12 1 0 Q0.12 0.12 0 1 Q-0.12 0.12 -1 0 Q-0.12 -0.12 0 -1Z" />
          <circle cx={0.72} cy={-0.72} r={0.14} fill={fill2} />
        </g>
      )
      break
    case 'hearts':
      body = <path d="M0 0.9 C-0.9 0.28 -1 -0.35 -0.62 -0.72 C-0.32 -0.98 0 -0.75 0 -0.45 C0 -0.75 0.32 -0.98 0.62 -0.72 C1 -0.35 0.9 0.28 0 0.9Z" fill={fill} />
      break
    case 'flowers':
      body = (
        <g>
          {[0, 1, 2, 3, 4].map((i) => {
            const a = (Math.PI * 2 * i) / 5 - Math.PI / 2
            return <circle key={i} cx={Math.cos(a) * 0.52} cy={Math.sin(a) * 0.52} r={0.42} fill={fill} />
          })}
          <circle r={0.3} fill={fill2} />
        </g>
      )
      break
    case 'leaves':
      body = (
        <g>
          <path d="M-0.85 0.85 C-0.9 -0.2 -0.2 -0.9 0.9 -0.9 C0.9 0.2 0.2 0.9 -0.85 0.85Z" fill={fill} />
          <path d="M-0.85 0.85 L0.5 -0.5" stroke={fill2} strokeWidth={sw} fill="none" strokeLinecap="round" />
        </g>
      )
      break
    case 'bubbles':
      body = (
        <g fill="none" stroke={fill} strokeWidth={sw * 1.4}>
          <circle cx={-0.3} cy={0.3} r={0.6} />
          <circle cx={0.55} cy={-0.45} r={0.35} stroke={fill2} />
          <circle cx={0.2} cy={0.85} r={0.15} />
        </g>
      )
      break
    case 'paws':
      body = (
        <g fill={fill}>
          <ellipse cx={0} cy={0.35} rx={0.5} ry={0.42} />
          <ellipse cx={-0.68} cy={-0.18} rx={0.2} ry={0.27} />
          <ellipse cx={-0.27} cy={-0.62} rx={0.2} ry={0.27} />
          <ellipse cx={0.27} cy={-0.62} rx={0.2} ry={0.27} />
          <ellipse cx={0.68} cy={-0.18} rx={0.2} ry={0.27} />
        </g>
      )
      break
    case 'suns':
      body = (
        <g>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const a = (Math.PI * i) / 4
            return <line key={i} x1={Math.cos(a) * 0.62} y1={Math.sin(a) * 0.62} x2={Math.cos(a) * 0.98} y2={Math.sin(a) * 0.98} stroke={fill2} strokeWidth={sw * 1.6} strokeLinecap="round" />
          })}
          <circle r={0.45} fill={fill} />
        </g>
      )
      break
    case 'snow':
      body = (
        <g stroke={fill} strokeWidth={sw * 1.4} strokeLinecap="round" fill="none">
          {[0, 1, 2].map((i) => {
            const a = (Math.PI * i) / 3
            const c = Math.cos(a)
            const sn = Math.sin(a)
            return <line key={i} x1={-c * 0.95} y1={-sn * 0.95} x2={c * 0.95} y2={sn * 0.95} />
          })}
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (Math.PI * i) / 3
            const bx = Math.cos(a) * 0.6
            const by = Math.sin(a) * 0.6
            return <path key={`t${i}`} d={`M${bx + Math.cos(a + 2.2) * 0.25} ${by + Math.sin(a + 2.2) * 0.25} L${bx} ${by} L${bx + Math.cos(a - 2.2) * 0.25} ${by + Math.sin(a - 2.2) * 0.25}`} />
          })}
        </g>
      )
      break
    case 'geo':
      body = (
        <g>
          <polygon points="0,-0.95 0.85,0.6 -0.85,0.6" fill={fill} />
          <circle cx={0.55} cy={0.55} r={0.32} fill={fill2} />
        </g>
      )
      break
    case 'notes':
      body = (
        <g fill={fill}>
          <ellipse cx={-0.35} cy={0.62} rx={0.36} ry={0.26} transform="rotate(-20 -0.35 0.62)" />
          <rect x={-0.05} y={-0.9} width={0.16} height={1.5} />
          <path d="M0.11 -0.9 C0.5 -0.7 0.75 -0.45 0.6 -0.05 C0.6 -0.35 0.4 -0.5 0.11 -0.55Z" fill={fill2} />
        </g>
      )
      break
  }
  return <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${s})`}>{body}</g>
}

/** Four corner motifs on the frame corners (or the live-area corners without a frame). */
export function CornerOrnaments({ format, w, h, halo }: { format: BookFormat; w: number; h: number; halo: string }) {
  const kind = format.design?.ornament ?? 'none'
  if (kind === 'none') return null
  const size = 16
  const frameOn = format.frame.style !== 'none'
  const c = frameOn ? Math.max(frameBand(format) / 2, 2) : size / 2 + 1
  const pts: [number, number, number][] = [
    [c, c, -12],
    [w - c, c, 12],
    [c, h - c, 12],
    [w - c, h - c, -12]
  ]
  const a = tone(format, 1)
  const b = tone(format, 2)
  return (
    <g>
      {pts.map(([x, y, r], i) => (
        <g key={i}>
          {frameOn && <circle cx={x} cy={y} r={size * 0.62} fill={halo} />}
          <OrnamentShape kind={kind} x={x} y={y} size={size} fill={i % 2 ? b : a} fill2={i % 2 ? a : b} rotate={r} />
        </g>
      ))}
    </g>
  )
}

// ------------------------------------------------------------------ frames
function wavePath(x0: number, y0: number, x1: number, y1: number, amp: number, len: number): string {
  // Clockwise rectangle with a sine wave on every side.
  const sides: [number, number, number, number][] = [
    [x0, y0, x1, y0],
    [x1, y0, x1, y1],
    [x1, y1, x0, y1],
    [x0, y1, x0, y0]
  ]
  let d = ''
  for (const [ax, ay, bx, by] of sides) {
    const L = Math.hypot(bx - ax, by - ay)
    const n = Math.max(2, Math.round(L / len))
    const nx = -(by - ay) / L
    const ny = (bx - ax) / L
    const steps = n * 8
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      const o = Math.sin(t * n * Math.PI * 2) * amp
      const px = ax + (bx - ax) * t + nx * o
      const py = ay + (by - ay) * t + ny * o
      d += `${d ? 'L' : 'M'}${px.toFixed(2)} ${py.toFixed(2)}`
    }
  }
  return d + 'Z'
}

function scallopPath(x0: number, y0: number, x1: number, y1: number, r: number): string {
  const sides: [number, number, number, number][] = [
    [x0, y0, x1, y0],
    [x1, y0, x1, y1],
    [x1, y1, x0, y1],
    [x0, y1, x0, y0]
  ]
  let d = `M${x0} ${y0}`
  for (const [ax, ay, bx, by] of sides) {
    const L = Math.hypot(bx - ax, by - ay)
    const n = Math.max(2, Math.round(L / (2 * r)))
    const seg = L / n
    for (let i = 1; i <= n; i++) {
      const px = ax + ((bx - ax) * i) / n
      const py = ay + ((by - ay) * i) / n
      d += `A${(seg / 2).toFixed(2)} ${(seg / 2).toFixed(2)} 0 0 1 ${px.toFixed(2)} ${py.toFixed(2)}`
    }
  }
  return d + 'Z'
}

export function Frame({ format, w, h, fill }: { format: BookFormat; w: number; h: number; fill?: string }) {
  const f = format.frame
  const sw = lw(f.widthPt)
  const color = lineInk(format)
  const inset = sw / 2
  const bg = fill ?? 'none'
  switch (f.style) {
    case 'simple':
      return <rect x={inset} y={inset} width={w - sw} height={h - sw} fill={bg} stroke={color} strokeWidth={sw} />
    case 'rounded':
      return <rect x={inset} y={inset} width={w - sw} height={h - sw} rx={14} fill={bg} stroke={color} strokeWidth={sw} />
    case 'dashed':
      return <rect x={inset} y={inset} width={w - sw} height={h - sw} rx={6} fill={bg} stroke={color} strokeWidth={sw} strokeDasharray={`${sw * 4 + 3} ${sw * 3 + 3}`} />
    case 'dotted': {
      const d = Math.max(sw * 1.8, 1.2)
      return <rect x={d / 2} y={d / 2} width={w - d} height={h - d} rx={8} fill={bg} stroke={color} strokeWidth={d} strokeDasharray={`0 ${d * 2.6}`} strokeLinecap="round" />
    }
    case 'stitched':
      return (
        <g stroke={color}>
          <rect x={inset} y={inset} width={w - sw} height={h - sw} rx={12} fill={bg} strokeWidth={sw} />
          <rect x={inset + 5} y={inset + 5} width={w - sw - 10} height={h - sw - 10} rx={8} fill="none" strokeWidth={lw(sw * 0.6)} strokeDasharray="4 3" />
        </g>
      )
    case 'double': {
      const gap = sw * 3
      return (
        <g fill="none" stroke={color}>
          <rect x={inset} y={inset} width={w - sw} height={h - sw} strokeWidth={sw} fill={bg} />
          <rect x={inset + gap} y={inset + gap} width={w - sw - 2 * gap} height={h - sw - 2 * gap} strokeWidth={Math.max(0.5, sw * 0.6)} />
        </g>
      )
    }
    case 'thick_thin': {
      const t = sw * 2
      const gap = sw * 3
      return (
        <g fill="none" stroke={color}>
          <rect x={t / 2} y={t / 2} width={w - t} height={h - t} strokeWidth={t} fill={bg} />
          <rect x={gap + sw} y={gap + sw} width={w - 2 * (gap + sw)} height={h - 2 * (gap + sw)} strokeWidth={lw(sw * 0.5)} />
        </g>
      )
    }
    case 'wavy': {
      const amp = 3
      const o = amp + sw / 2 + 0.5
      return <path d={wavePath(o, o, w - o, h - o, amp, 16)} fill={bg} stroke={color} strokeWidth={sw} strokeLinejoin="round" />
    }
    case 'scallop': {
      const r = 4
      const o = r + sw / 2
      return <path d={scallopPath(o, o, w - o, h - o, r)} fill={bg} stroke={color} strokeWidth={sw} strokeLinejoin="round" />
    }
    case 'corners': {
      const L = Math.min(w, h) * 0.12
      const a = tone(format, 1)
      return (
        <g fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round">
          {bg !== 'none' && <rect x={inset} y={inset} width={w - sw} height={h - sw} rx={6} fill={bg} stroke="none" />}
          <path d={`M${inset} ${L}V${inset}H${L} M${w - L} ${inset}H${w - inset}V${L} M${w - inset} ${h - L}V${h - inset}H${w - L} M${L} ${h - inset}H${inset}V${h - L}`} />
          {[
            [L + 6, inset],
            [w - L - 6, inset],
            [L + 6, h - inset],
            [w - L - 6, h - inset]
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={Math.max(1.4, sw)} fill={a} stroke="none" />
          ))}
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
          <rect x={inset + 5} y={inset + 5} width={w - sw - 10} height={h - sw - 10} rx={6} strokeWidth={sw} fill={bg} />
          <rect x={inset + 10} y={inset + 10} width={w - sw - 20} height={h - sw - 20} rx={4} strokeWidth={0.5} strokeDasharray="2 3" />
          {corners.map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <rect x={-c / 2 + (i % 2 ? -4 : 4)} y={-c / 2 + (i < 2 ? 4 : -4)} width={c} height={c} transform={`rotate(45 ${i % 2 ? -4 : 4} ${i < 2 ? 4 : -4})`} fill="white" strokeWidth={sw} />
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

// ------------------------------------------------------------------ header
export interface HeaderBox {
  /** Live-area width. */
  w: number
  /** Inset from the live-area edge (frame + padding). */
  pad: number
}

/** Page title (and theme) drawn in the header band with the template's style. */
export function HeaderTitle({ format, box, title, theme, titleFamily, bodyFamily }: { format: BookFormat; box: HeaderBox; title: string; theme: string; titleFamily: string; bodyFamily: string }) {
  const style = format.design?.header ?? 'plain'
  if (!title.trim()) return null
  const size = format.header.sizePt
  const align = format.header.align
  const { w, pad } = box
  const center = align === 'center'
  const accentC = tone(format, 1)
  const ink = titleInk(format)
  const tw = measureText(title, titleFamily, size, 700)
  const nodes: ReactNode[] = []
  let textColor = ink
  let boxH = size * 1.25
  let textY = pad
  let textX = center ? w / 2 : pad + 4
  const anchor = center ? 'middle' : 'start'

  if (style === 'banner' || style === 'ribbon' || style === 'pill' || style === 'tab') {
    const padY = style === 'banner' || style === 'ribbon' ? 6 : 5
    boxH = size * 1.25 + padY * 2
    textY = pad + padY
    const room = w - 2 * pad - (style === 'ribbon' ? size * 2 : 0)
    const bw = style === 'banner' ? w - 2 * pad : Math.min(room, tw + size * 1.8)
    const bx = style === 'banner' ? pad : center ? (w - bw) / 2 : pad + (style === 'ribbon' ? size : 0)
    if (!center && style !== 'banner') textX = bx + size * 0.9
    if (style === 'tab') {
      const fillC = tint(format, 3, 0.25)
      textColor = contrast(ink, fillC) >= 3 ? ink : textOn(fillC)
      nodes.push(<path key="tab" d={`M${bx} ${pad + boxH}V${pad + 8}Q${bx} ${pad} ${bx + 8} ${pad}H${bx + bw - 8}Q${bx + bw} ${pad} ${bx + bw} ${pad + 8}V${pad + boxH}Z`} fill={fillC} />)
      nodes.push(<line key="tabl" x1={pad} x2={w - pad} y1={pad + boxH} y2={pad + boxH} stroke={accentC} strokeWidth={lw(1.6)} />)
    } else {
      textColor = textOn(accentC)
      if (style === 'ribbon') {
        const tail = size * 0.9
        const dark = mix(accentC, INK, 0.3)
        nodes.push(
          <g key="tails" fill={dark}>
            <path d={`M${bx - tail} ${pad + 4}H${bx + 6}V${pad + boxH + 4}H${bx - tail}L${bx - tail * 0.55} ${pad + 4 + boxH / 2}Z`} />
            <path d={`M${bx + bw + tail} ${pad + 4}H${bx + bw - 6}V${pad + boxH + 4}H${bx + bw + tail}L${bx + bw + tail * 0.55} ${pad + 4 + boxH / 2}Z`} />
          </g>
        )
      }
      nodes.push(<rect key="box" x={bx} y={pad} width={bw} height={boxH} rx={style === 'pill' ? boxH / 2 : style === 'banner' ? 6 : 2} fill={accentC} />)
    }
  }

  nodes.push(
    <text key="t" x={textX} y={textY} fontFamily={titleFamily} fontSize={size} fontWeight={700} fill={textColor} textAnchor={anchor} dominantBaseline="text-before-edge">
      {title}
    </text>
  )

  const half = tw / 2
  const midY = textY + size * 0.62
  if (style === 'underline') {
    const uy = textY + size * 1.22 + 2
    const x1 = center ? w / 2 - half - 6 : textX
    const x2 = center ? w / 2 + half + 6 : textX + tw + 12
    nodes.push(<line key="u" x1={x1} x2={x2} y1={uy} y2={uy} stroke={accentC} strokeWidth={lw(2)} strokeLinecap="round" />)
    nodes.push(<line key="u2" x1={x1 + 10} x2={x2 - 10} y1={uy + 3.5} y2={uy + 3.5} stroke={tone(format, 2)} strokeWidth={lw(1)} strokeLinecap="round" />)
    boxH += 5
  }
  if (style === 'flourish' && center) {
    const gap = size * 0.8
    const l1 = pad + 6
    const l2 = w / 2 - half - gap
    const r1 = w / 2 + half + gap
    const r2 = w - pad - 6
    if (l2 - l1 > 12) {
      nodes.push(
        <g key="fl" stroke={accentC} strokeWidth={lw(1)} fill={accentC}>
          <line x1={l1 + 6} x2={l2} y1={midY} y2={midY} />
          <line x1={r1} x2={r2 - 6} y1={midY} y2={midY} />
          <rect x={l1 - 2.5} y={midY - 2.5} width={5} height={5} transform={`rotate(45 ${l1} ${midY})`} stroke="none" />
          <rect x={r2 - 2.5} y={midY - 2.5} width={5} height={5} transform={`rotate(45 ${r2} ${midY})`} stroke="none" />
          <circle cx={l2 + gap * 0.45} cy={midY} r={1.6} stroke="none" />
          <circle cx={r1 - gap * 0.45} cy={midY} r={1.6} stroke="none" />
        </g>
      )
    }
  }
  // Motifs beside the title (styles without a box)
  const orn = format.design?.ornament ?? 'none'
  if (orn !== 'none' && center && (style === 'plain' || style === 'underline')) {
    const os = Math.min(size * 0.75, 16)
    const dx = half + os * 0.9 + 4
    if (w / 2 - dx - os / 2 > pad + 8) {
      nodes.push(<OrnamentShape key="o1" kind={orn} x={w / 2 - dx} y={midY} size={os} fill={tone(format, 1)} fill2={tone(format, 2)} rotate={-10} />)
      nodes.push(<OrnamentShape key="o2" kind={orn} x={w / 2 + dx} y={midY} size={os} fill={tone(format, 2)} fill2={tone(format, 1)} rotate={10} />)
    }
  }
  if (theme) {
    const themeX = center ? w / 2 : pad + 4
    nodes.push(
      <text key="th" x={themeX} y={pad + boxH + 3} fontFamily={bodyFamily} fontSize={size * 0.5} fill={mix(tone(format, 0), '#ffffff', 0.15)} textAnchor={anchor} dominantBaseline="text-before-edge">
        {theme}
      </text>
    )
  }
  return <g data-header-style={style}>{nodes}</g>
}

// ------------------------------------------------------------------ page number
export function PageNumberMark({ format, x, y, anchor, label, family }: { format: BookFormat; x: number; y: number; anchor: 'middle' | 'start' | 'end'; label: string; family: string }) {
  const size = format.pageNumbers.sizePt
  const style = format.pageNumbers.style
  const accentC = tone(format, 1)
  if (style === 'circle' || style === 'badge') {
    const cx = anchor === 'middle' ? x : anchor === 'end' ? x - size : x + size
    const filled = style === 'badge'
    return (
      <g>
        <circle cx={cx} cy={y} r={size * 0.95} fill={filled ? accentC : 'none'} stroke={filled ? 'none' : format.colorMode === 'color' ? accentC : INK} strokeWidth={lw(0.6)} />
        <text x={cx} y={y} fontFamily={family} fontSize={size} fill={filled ? textOn(accentC) : INK} textAnchor="middle" dominantBaseline="central">
          {label}
        </text>
      </g>
    )
  }
  if (style === 'pill') {
    const tw = measureText(label, family, size, 700)
    const pw = tw + size * 1.4
    const ph = size * 1.5
    const px = anchor === 'middle' ? x - pw / 2 : anchor === 'end' ? x - pw : x
    return (
      <g>
        <rect x={px} y={y - ph / 2} width={pw} height={ph} rx={ph / 2} fill={accentC} />
        <text x={px + pw / 2} y={y} fontFamily={family} fontSize={size} fontWeight={700} fill={textOn(accentC)} textAnchor="middle" dominantBaseline="central">
          {label}
        </text>
      </g>
    )
  }
  return (
    <text x={x} y={y} fontFamily={family} fontSize={size} fill={INK} textAnchor={anchor} dominantBaseline="central">
      {label}
    </text>
  )
}
