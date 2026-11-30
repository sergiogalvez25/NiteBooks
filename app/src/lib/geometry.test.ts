import { describe, it, expect } from 'vitest'
import { gutterMinIn, outsideMinIn, coverDimensions, KDP, inToPt, mmToPt, ptToMm } from './kdpSpecs'
import { kdpGeometry, effectiveMargins, printableDesignGeometry, printablePlacement, contentArea, elementBounds, fitRect } from './geometry'
import { defaultFormat, createBook } from './model'

describe('KDP specs', () => {
  it('gutter depends on page count', () => {
    expect(gutterMinIn(24)).toBe(0.375)
    expect(gutterMinIn(150)).toBe(0.375)
    expect(gutterMinIn(151)).toBe(0.5)
    expect(gutterMinIn(300)).toBe(0.5)
    expect(gutterMinIn(301)).toBe(0.625)
    expect(gutterMinIn(501)).toBe(0.75)
    expect(gutterMinIn(701)).toBe(0.875)
    expect(gutterMinIn(828)).toBe(0.875)
    expect(gutterMinIn(10)).toBe(0.375)
  })
  it('outside margin depends on bleed', () => {
    expect(outsideMinIn(false)).toBe(0.25)
    expect(outsideMinIn(true)).toBe(0.375)
  })
  it('spine and cover dimensions', () => {
    const c = coverDimensions(8.5, 11, 100, 'white')
    expect(c.spineIn).toBeCloseTo(0.2252, 6)
    expect(c.totalWidthIn).toBeCloseTo(0.125 + 8.5 + 0.2252 + 8.5 + 0.125, 6)
    expect(c.totalHeightIn).toBeCloseTo(11.25, 6)
    expect(coverDimensions(6, 9, 200, 'cream').spineIn).toBeCloseTo(0.5, 6)
    expect(coverDimensions(6, 9, 100, 'color').spineIn).toBeCloseTo(0.2347, 6)
  })
  it('unit conversions', () => {
    expect(inToPt(1)).toBe(72)
    expect(ptToMm(mmToPt(10))).toBeCloseTo(10, 9)
  })
})

describe('page geometry', () => {
  const f = { ...defaultFormat('puzzles'), margins: { insidePt: 0, outsidePt: 0, topPt: 0, bottomPt: 0 } }

  it('never goes below KDP minimums', () => {
    const m = effectiveMargins(f, 100)
    expect(m.inside).toBe(inToPt(0.375))
    expect(m.outside).toBe(inToPt(0.25))
    const m2 = effectiveMargins({ ...f, bleed: true }, 400)
    expect(m2.inside).toBe(inToPt(0.625))
    expect(m2.top).toBe(inToPt(0.375))
  })

  it('allows larger margins', () => {
    const m = effectiveMargins({ ...f, margins: { insidePt: 60, outsidePt: 40, topPt: 50, bottomPt: 45 } }, 100)
    expect(m).toEqual({ inside: 60, outside: 40, top: 50, bottom: 45 })
  })

  it('alternates gutter between recto and verso', () => {
    const odd = kdpGeometry(f, 100, 1)
    const even = kdpGeometry(f, 100, 2)
    expect(odd.isRecto).toBe(true)
    expect(even.isRecto).toBe(false)
    expect(odd.live.x).toBe(inToPt(0.375)) // gutter on the left
    expect(even.live.x).toBe(inToPt(0.25)) // outside on the left
    expect(odd.live.w).toBe(even.live.w)
    expect(even.live.x + even.live.w).toBeCloseTo(even.width - inToPt(0.375), 9)
  })

  it('adds bleed on top, bottom and outside only', () => {
    const fb = { ...f, bleed: true }
    const g = kdpGeometry(fb, 100, 1)
    expect(g.width).toBeCloseTo(inToPt(8.5 + KDP.bleedIn), 9)
    expect(g.height).toBeCloseTo(inToPt(11 + 2 * KDP.bleedIn), 9)
    expect(g.trim.x).toBe(0)
    expect(kdpGeometry(fb, 100, 2).trim.x).toBeCloseTo(inToPt(0.125), 9)
  })

  it('printable geometry keeps the live area size with symmetric margins', () => {
    const k = kdpGeometry(f, 100, 1)
    const p = printableDesignGeometry(f, 100)
    expect(p.live.w).toBeCloseTo(k.live.w, 9)
    expect(p.live.h).toBeCloseTo(k.live.h, 9)
    expect(p.live.x).toBeCloseTo(p.width - p.live.x - p.live.w, 9)
    const pl = printablePlacement(f, 'a4')
    expect(pl.scale).toBeLessThanOrEqual(1)
    expect(f.trimWidthPt * pl.scale).toBeLessThanOrEqual(595.28 + 1e-9)
    expect(f.trimHeightPt * pl.scale).toBeLessThanOrEqual(841.89 + 1e-9)
  })

  it('content area reserves header and footer bands', () => {
    const b = createBook('puzzles', 'x')
    const live = kdpGeometry(b.format, 24, 1).live
    const page: any = { role: 'content', overrides: {} }
    const ca = contentArea(b.format, live, page)
    expect(ca.y).toBeGreaterThan(0)
    expect(ca.y + ca.h).toBeLessThan(live.h)
    const extra: any = { role: 'extra', overrides: {} }
    expect(contentArea(b.format, live, extra).y).toBe(0)
  })

  it('element bounds with rotation and fitRect', () => {
    const r = elementBounds({ x: 0, y: 0, w: 10, h: 20, rotation: 90 })
    expect(r.w).toBeCloseTo(20, 6)
    expect(r.h).toBeCloseTo(10, 6)
    const fit = fitRect({ x: 0, y: 0, w: 100, h: 50 }, 1)
    expect(fit).toEqual({ x: 25, y: 0, w: 50, h: 50 })
  })
})
