let ctx: CanvasRenderingContext2D | null = null

function context(): CanvasRenderingContext2D | null {
  if (ctx) return ctx
  if (typeof document === 'undefined') return null
  ctx = document.createElement('canvas').getContext('2d')
  return ctx
}

/** Width of a string in pt for the given CSS font family and size. */
export function measureText(text: string, family: string, sizePt: number, weight: number | string = 400): number {
  const c = context()
  if (!c) return text.length * sizePt * 0.55
  c.font = `${weight} ${sizePt}px ${family}`
  return c.measureText(text).width
}

/** Greedy word wrap, honouring explicit newlines. */
export function wrapText(text: string, family: string, sizePt: number, maxWidth: number, weight: number | string = 400): string[] {
  const out: string[] = []
  for (const para of text.split(/\r?\n/)) {
    if (!para.trim()) {
      out.push('')
      continue
    }
    const words = para.split(/\s+/)
    let line = ''
    for (const w of words) {
      const candidate = line ? `${line} ${w}` : w
      if (measureText(candidate, family, sizePt, weight) <= maxWidth || !line) line = candidate
      else {
        out.push(line)
        line = w
      }
    }
    if (line) out.push(line)
  }
  return out
}

/** Largest font size (≤ max) that fits the text in a box. */
export function fitFontSize(text: string, family: string, maxSize: number, minSize: number, w: number, h: number, lineHeight = 1.25, weight: number | string = 400): number {
  let size = maxSize
  while (size > minSize) {
    const lines = wrapText(text, family, size, w, weight)
    const fitsW = lines.every((l) => measureText(l, family, size, weight) <= w + 0.5)
    if (fitsW && lines.length * size * lineHeight <= h) return size
    size -= 0.5
  }
  return minSize
}
