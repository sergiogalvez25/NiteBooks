import { describe, it, expect } from 'vitest'
import { createBook, uid } from './model'
import { buildPages } from './plan'
import { kdpGeometry } from './geometry'
import { pageWarnings, effectiveDpi } from './quality'

describe('quality warnings', () => {
  const book = createBook('puzzles', 'Q')
  book.pages = buildPages(book)
  const page = book.pages.find((p) => p.role === 'content')!
  const geom = kdpGeometry(book.format, book.pages.length, page.index)

  it('no warnings for a default page', () => {
    expect(pageWarnings(book, page, geom)).toEqual([])
  })

  it('flags elements outside the safe area, small text and low dpi images', () => {
    const p = {
      ...page,
      elements: [
        ...page.elements,
        { id: uid(), type: 'text' as const, x: -20, y: 0, w: 100, h: 20, rotation: 0, locked: false, props: { text: 'hola', sizePt: 6 } },
        { id: uid(), type: 'image' as const, x: 0, y: 0, w: 288, h: 288, rotation: 0, locked: false, props: { src: 'a.png', naturalW: 600, naturalH: 600 } },
        { id: uid(), type: 'shape' as const, x: 0, y: 0, w: 50, h: 50, rotation: 0, locked: false, props: { shape: 'rect', strokeWidth: 0.25 } }
      ]
    }
    const msgs = pageWarnings(book, p, geom).map((w) => w.message)
    expect(msgs.some((m) => m.includes('se sale del área segura'))).toBe(true)
    expect(msgs.some((m) => m.includes('6 pt'))).toBe(true)
    expect(msgs.some((m) => m.includes('150 ppp'))).toBe(true)
    expect(msgs.some((m) => m.includes('0.25 pt'))).toBe(true)
  })

  it('effective dpi', () => {
    expect(effectiveDpi(3000, 3000, 720, 720)).toBe(300)
    expect(effectiveDpi(1000, 2000, 72, 72)).toBe(1000)
  })
})
