/** Pre-writing stroke patterns as SVG path data within [x0, x0+width] × [top, bottom]. */
export type StrokePattern = 'lines' | 'waves' | 'loops' | 'zigzag' | 'spirals' | 'arcs'

export const STROKE_LABEL: Record<StrokePattern, string> = {
  lines: 'Líneas',
  waves: 'Ondas',
  loops: 'Bucles',
  zigzag: 'Zigzag',
  spirals: 'Espirales',
  arcs: 'Arcos'
}

const f = (v: number) => (Math.round(v * 100) / 100).toString()

export function strokePath(pattern: StrokePattern, x0: number, width: number, top: number, bottom: number): string {
  const h = bottom - top
  const mid = (top + bottom) / 2
  const end = x0 + width
  const p = Math.max(6, h * 0.9)
  const parts: string[] = []
  switch (pattern) {
    case 'lines': {
      const step = p * 0.55
      for (let x = x0 + step / 2; x <= end - step / 4; x += step) parts.push(`M${f(x)} ${f(top + h * 0.1)}L${f(x)} ${f(bottom - h * 0.1)}`)
      break
    }
    case 'zigzag': {
      const amp = h * 0.38
      let x = x0
      let up = true
      parts.push(`M${f(x)} ${f(mid + amp)}`)
      while (x + p / 2 <= end + 0.01) {
        x += p / 2
        parts.push(`L${f(x)} ${f(up ? mid - amp : mid + amp)}`)
        up = !up
      }
      break
    }
    case 'waves': {
      const amp = h * 0.35
      let x = x0
      let up = true
      parts.push(`M${f(x)} ${f(mid)}`)
      while (x + p / 2 <= end + 0.01) {
        parts.push(`Q${f(x + p / 4)} ${f(up ? mid - amp * 2 : mid + amp * 2)} ${f(x + p / 2)} ${f(mid)}`)
        x += p / 2
        up = !up
      }
      break
    }
    case 'arcs': {
      const r = Math.min(p / 2, h * 0.38)
      let x = x0
      parts.push(`M${f(x)} ${f(mid - r / 2)}`)
      while (x + 2 * r <= end + 0.01) {
        parts.push(`A${f(r)} ${f(r)} 0 0 0 ${f(x + 2 * r)} ${f(mid - r / 2)}`)
        x += 2 * r
      }
      break
    }
    case 'loops': {
      // Prolate cycloid: x = a·t − b·sin t, y = c·cos t (b > a makes loops).
      const a = p / (2 * Math.PI)
      const b = a * 1.9
      const c = h * 0.36
      const tEnd = (width - b) / a
      const steps = Math.max(20, Math.ceil(tEnd * 6))
      for (let i = 0; i <= steps; i++) {
        const t = (tEnd * i) / steps
        const x = x0 + b + a * t - b * Math.sin(t)
        const y = mid + c * Math.cos(t)
        parts.push(`${i === 0 ? 'M' : 'L'}${f(Math.min(end, Math.max(x0, x)))} ${f(y)}`)
      }
      break
    }
    case 'spirals': {
      const R = h * 0.36
      const step = R * 2.6
      for (let cx = x0 + R + 1; cx + R <= end; cx += step) {
        const turns = 2.2
        const n = 48
        for (let i = 0; i <= n; i++) {
          const t = (i / n) * turns * 2 * Math.PI
          const r = (R * i) / n
          parts.push(`${i === 0 ? 'M' : 'L'}${f(cx + r * Math.cos(t))} ${f(mid + r * Math.sin(t))}`)
        }
      }
      break
    }
  }
  return parts.join('')
}
