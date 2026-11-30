/**
 * Handwriting worksheet layout (pure; measured with an injected text-measure function).
 * Row structure: model in solid ink → traced copies (dashed or grey, optionally fading)
 * → free space to write alone.
 */
import type { StrokePattern } from './strokes'

export type GuideType = 'montessori' | 'double' | 'grid' | 'single'
export type Exercise = 'prewriting' | 'letters' | 'syllables' | 'words' | 'phrases' | 'numbers'

export interface FontMetricsLite {
  unitsPerEm: number
  xHeight: number
  capHeight: number
  ascender: number
  descender: number
}

export const DEFAULT_METRICS: FontMetricsLite = { unitsPerEm: 1000, xHeight: 500, capHeight: 700, ascender: 950, descender: -250 }

export interface GuideLine {
  y: number
  kind: 'top' | 'x' | 'base' | 'bottom'
}

export interface GuideGeometry {
  lines: GuideLine[]
  baseline: number
  xTop: number
  fontSize: number
  /** Grid guide: square size. */
  gridStep?: number
}

/** Guide lines (relative to the row top) and the font size that fits the guide's x-height band. */
export function guideGeometry(guide: GuideType, rowH: number, m: FontMetricsLite = DEFAULT_METRICS): GuideGeometry {
  const xh = (m.xHeight || m.unitsPerEm * 0.5) / m.unitsPerEm
  const cap = (m.capHeight || m.unitsPerEm * 0.7) / m.unitsPerEm
  switch (guide) {
    case 'montessori': {
      const s = rowH / 3
      return {
        lines: [
          { y: 0, kind: 'top' },
          { y: s, kind: 'x' },
          { y: 2 * s, kind: 'base' },
          { y: 3 * s, kind: 'bottom' }
        ],
        baseline: 2 * s,
        xTop: s,
        fontSize: s / xh
      }
    }
    case 'double': {
      const xTop = rowH * 0.32
      const base = rowH * 0.66
      return {
        lines: [
          { y: xTop, kind: 'x' },
          { y: base, kind: 'base' }
        ],
        baseline: base,
        xTop,
        fontSize: (base - xTop) / xh
      }
    }
    case 'grid': {
      const s = rowH / 4
      return {
        lines: [0, 1, 2, 3, 4].map((i) => ({ y: i * s, kind: i === 3 ? 'base' : i === 2 ? 'x' : i === 0 ? 'top' : i === 4 ? 'bottom' : 'x' })) as GuideLine[],
        baseline: 3 * s,
        xTop: 2 * s,
        fontSize: s / xh,
        gridStep: s
      }
    }
    default: {
      const base = rowH * 0.74
      return { lines: [{ y: base, kind: 'base' }], baseline: base, xTop: base - rowH * 0.3, fontSize: (rowH * 0.55) / cap }
    }
  }
}

export interface RowItem {
  text: string
  x: number
  width: number
  role: 'model' | 'trace'
  opacity: number
  /** Font scale (phrases that need to shrink to fit). */
  scale: number
}

export interface StrokeSeg {
  pattern: StrokePattern
  x: number
  width: number
  role: 'model' | 'trace'
  opacity: number
}

export interface WorksheetRow {
  y: number
  height: number
  items: RowItem[]
  strokes: StrokeSeg[]
  free: { x: number; width: number } | null
}

export interface LayoutInput {
  exercise: Exercise
  entries: string[]
  strokes: StrokePattern[]
  width: number
  height: number
  rowH: number
  rowGap: number
  copies: number
  fade: boolean
  freeSpace: boolean
  guide: GuideType
  metrics?: FontMetricsLite
  measure: (text: string, sizePt: number) => number
}

export interface WorksheetLayout {
  rows: WorksheetRow[]
  guide: GuideGeometry
  fontSize: number
  warnings: string[]
}

const MAX_OPACITY = 0.9
const MIN_OPACITY = 0.22

export function fadeOpacity(i: number, n: number, fade: boolean): number {
  if (!fade || n <= 1) return MAX_OPACITY
  return MAX_OPACITY - ((MAX_OPACITY - MIN_OPACITY) * i) / (n - 1)
}

/** Fraction of each row kept free at the end when "free space" is on. */
export const FREE_FRACTION = 0.28

/** Split `total` rows among `n` items as evenly as possible (first items get the extra rows). */
export function distribute(total: number, n: number): number[] {
  if (n <= 0) return []
  const base = Math.floor(total / n)
  const extra = total - base * n
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0))
}

export function layoutWorksheet(inp: LayoutInput): WorksheetLayout {
  const guide = guideGeometry(inp.guide, inp.rowH, inp.metrics)
  const fs = guide.fontSize
  const warnings: string[] = []
  const totalRows = Math.max(0, Math.floor((inp.height + inp.rowGap) / (inp.rowH + inp.rowGap)))
  const rowY = (i: number) => i * (inp.rowH + inp.rowGap)
  const limit = inp.freeSpace ? inp.width * (1 - FREE_FRACTION) : inp.width
  const gap = Math.max(fs * 0.6, 8)
  const rows: WorksheetRow[] = []
  const pushRow = (items: RowItem[], strokes: StrokeSeg[] = []) => {
    const used = Math.max(0, ...items.map((it) => it.x + it.width), ...strokes.map((s) => s.x + s.width))
    const freeX = items.length || strokes.length ? used + gap : 0
    rows.push({
      y: rowY(rows.length),
      height: inp.rowH,
      items,
      strokes,
      free: inp.freeSpace && inp.width - freeX > gap ? { x: freeX, width: inp.width - freeX } : null
    })
  }
  if (totalRows === 0) return { rows, guide, fontSize: fs, warnings: ['No cabe ninguna fila: reduce la altura de la pauta.'] }

  if (inp.exercise === 'prewriting') {
    const pats = inp.strokes.length ? inp.strokes : (['waves'] as StrokePattern[])
    if (pats.length > totalRows) warnings.push(`Solo caben ${totalRows} trazos en la página.`)
    const shownPats = pats.slice(0, totalRows)
    const counts = distribute(totalRows, shownPats.length)
    for (const [pi, pat] of shownPats.entries()) {
      const per = counts[pi]
      for (let k = 0; k < per && rows.length < totalRows; k++) {
        const modelW = k === 0 ? Math.min(inp.rowH * 2.4, inp.width * 0.25) : 0
        const segs: StrokeSeg[] = []
        if (modelW) segs.push({ pattern: pat, x: 0, width: modelW, role: 'model', opacity: 1 })
        const tx = modelW ? modelW + gap : 0
        if (limit - tx > inp.rowH) segs.push({ pattern: pat, x: tx, width: limit - tx, role: 'trace', opacity: fadeOpacity(k, per, inp.fade) })
        pushRow([], segs)
      }
    }
    return { rows, guide, fontSize: fs, warnings }
  }

  const entries = inp.entries.filter((e) => e.trim())
  if (!entries.length) return { rows, guide, fontSize: fs, warnings: ['No hay contenido para esta ficha.'] }

  if (inp.exercise === 'phrases') {
    const free = inp.freeSpace ? 1 : 0
    let copies = inp.copies
    while (copies > 0 && entries.length * (1 + copies + free) > totalRows) copies--
    const block = 1 + copies + free
    const fit = Math.max(1, Math.floor(totalRows / block))
    if (entries.length > fit) warnings.push(`Solo caben ${fit} frase(s) en la página; el resto no se muestra.`)
    if (copies < inp.copies) warnings.push(`Se han reducido las copias a ${copies} para que quepan las frases.`)
    for (const text of entries.slice(0, fit)) {
      const w = inp.measure(text, fs)
      const scale = Math.min(1, (inp.width * 0.98) / Math.max(1, w))
      if (scale < 0.75) warnings.push(`La frase «${text.slice(0, 24)}…» es larga y se ha reducido.`)
      pushRow([{ text, x: 0, width: w * scale, role: 'model', opacity: 1, scale }])
      for (let i = 0; i < copies; i++) pushRow([{ text, x: 0, width: w * scale, role: 'trace', opacity: fadeOpacity(i, copies, inp.fade), scale }])
      // Free row: empty guide to write alone.
      if (free) rows.push({ y: rowY(rows.length), height: inp.rowH, items: [], strokes: [], free: { x: 0, width: inp.width } })
    }
    return { rows, guide, fontSize: fs, warnings }
  }

  // letters / syllables / numbers / words
  const shown = entries.slice(0, totalRows)
  if (entries.length > totalRows) warnings.push(`Solo caben ${totalRows} elemento(s); el resto no se muestra.`)
  const counts = distribute(totalRows, shown.length)
  for (const [ti, text] of shown.entries()) {
    const per = counts[ti]
    const w = inp.measure(text, fs)
    let traceIndex = 0
    const totalTraces = Math.max(1, inp.copies + (per - 1) * Math.max(1, Math.floor(limit / (w + gap))))
    for (let k = 0; k < per; k++) {
      const isFreeRow = inp.freeSpace && per >= 3 && k === per - 1
      if (isFreeRow) {
        rows.push({ y: rowY(rows.length), height: inp.rowH, items: [], strokes: [], free: { x: 0, width: inp.width } })
        continue
      }
      const items: RowItem[] = []
      let x = 0
      if (k === 0) {
        items.push({ text, x, width: w, role: 'model', opacity: 1, scale: 1 })
        x += w + gap
      }
      let copiesInRow = 0
      while (x + w <= limit + 0.01 && (k > 0 || copiesInRow < inp.copies)) {
        items.push({ text, x, width: w, role: 'trace', opacity: fadeOpacity(traceIndex, totalTraces, inp.fade), scale: 1 })
        traceIndex++
        copiesInRow++
        x += w + gap
      }
      pushRow(items)
    }
  }
  return { rows, guide, fontSize: fs, warnings }
}
