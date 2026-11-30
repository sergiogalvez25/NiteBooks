import { describe, it, expect } from 'vitest'
import { snapBox, snapLines } from './snap'

describe('snap', () => {
  it('snaps the left edge to a guide within the threshold', () => {
    const r = snapBox({ x: 3, y: 50, w: 20, h: 10 }, [0, 100], [], 5)
    expect(r.x).toBe(0)
    expect(r.vertical).toEqual([0])
    expect(r.y).toBe(50)
  })
  it('snaps the center', () => {
    const r = snapBox({ x: 38, y: 0, w: 20, h: 10 }, [50], [0], 5)
    expect(r.x).toBe(40)
    expect(r.y).toBe(0)
  })
  it('ignores guides beyond the threshold', () => {
    const r = snapBox({ x: 30, y: 30, w: 10, h: 10 }, [0], [0], 5)
    expect(r).toEqual({ x: 30, y: 30, vertical: [], horizontal: [] })
  })
  it('builds lines from areas', () => {
    const l = snapLines([{ x: 0, y: 0, w: 100, h: 200 }], [])
    expect(l.v).toEqual([0, 50, 100])
    expect(l.h).toEqual([0, 100, 200])
  })
})
