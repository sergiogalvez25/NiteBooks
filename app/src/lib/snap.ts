import type { Rect } from './geometry'

export interface SnapResult {
  x: number
  y: number
  /** Guide positions that were matched (for drawing). */
  vertical: number[]
  horizontal: number[]
}

/**
 * Snap a box to candidate lines. Edges (start, center, end) of the box are compared
 * against candidates; the closest within `threshold` wins per axis.
 */
export function snapBox(box: Rect, vLines: number[], hLines: number[], threshold: number): SnapResult {
  const res: SnapResult = { x: box.x, y: box.y, vertical: [], horizontal: [] }
  const xs = [box.x, box.x + box.w / 2, box.x + box.w]
  const ys = [box.y, box.y + box.h / 2, box.y + box.h]
  let best = threshold + 1
  for (const line of vLines)
    for (let i = 0; i < 3; i++) {
      const d = Math.abs(xs[i] - line)
      if (d <= threshold && d < best) {
        best = d
        res.x = box.x + (line - xs[i])
        res.vertical = [line]
      }
    }
  best = threshold + 1
  for (const line of hLines)
    for (let i = 0; i < 3; i++) {
      const d = Math.abs(ys[i] - line)
      if (d <= threshold && d < best) {
        best = d
        res.y = box.y + (line - ys[i])
        res.horizontal = [line]
      }
    }
  return res
}

/** Candidate snap lines (relative to the live area) from areas and other elements. */
export function snapLines(areas: Rect[], others: Rect[]): { v: number[]; h: number[] } {
  const v: number[] = []
  const h: number[] = []
  for (const r of [...areas, ...others]) {
    v.push(r.x, r.x + r.w / 2, r.x + r.w)
    h.push(r.y, r.y + r.h / 2, r.y + r.h)
  }
  return { v, h }
}
