import type { Rect } from '@/lib/geometry'

/** Split a rect into a grid of n cells. */
export function gridCells(rect: Rect, n: number, gap = 14): Rect[] {
  if (n <= 1) return [rect]
  const cols = n === 2 ? 1 : n <= 6 ? 2 : 3
  const rows = Math.ceil(n / cols)
  const cw = (rect.w - gap * (cols - 1)) / cols
  const ch = (rect.h - gap * (rows - 1)) / rows
  const cells: Rect[] = []
  for (let i = 0; i < n; i++) {
    const c = i % cols
    const r = Math.floor(i / cols)
    cells.push({ x: rect.x + c * (cw + gap), y: rect.y + r * (ch + gap), w: cw, h: ch })
  }
  return cells
}

/** Largest square-cell size for a cols×rows grid inside w×h. */
export function cellSize(w: number, h: number, cols: number, rows: number): number {
  return Math.min(w / cols, h / rows)
}
