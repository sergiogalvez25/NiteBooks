import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { applyTemplate, templatesFor, type DesignTemplate } from './templates'
import { defaultFormat } from './model'
import { framePad } from './geometry'
import { contrast, grey, textOn, titleInk, tone } from '@/render/design'
import { inToPt } from './kdpSpecs'

const RES = join(__dirname, '..', '..', '..', 'resources')
const templates: DesignTemplate[] = JSON.parse(readFileSync(join(RES, 'templates.json'), 'utf-8'))
const fonts: { id: string; commercialUse: boolean }[] = JSON.parse(readFileSync(join(RES, 'fonts', 'fonts.json'), 'utf-8'))

const FRAMES = ['none', 'simple', 'double', 'rounded', 'decorative', 'dashed', 'dotted', 'stitched', 'thick_thin', 'wavy', 'scallop', 'corners']
const HEADERS = ['plain', 'underline', 'banner', 'pill', 'ribbon', 'tab', 'flourish']
const ORNAMENTS = ['none', 'stars', 'hearts', 'flowers', 'leaves', 'bubbles', 'sparkles', 'paws', 'suns', 'snow', 'geo', 'notes']
const NUMBERS = ['plain', 'dashes', 'circle', 'page_n', 'pill', 'badge']

describe('bundled design templates', () => {
  it('has between 30 and 50 templates, at least 15 per book type, unique ids', () => {
    expect(templates.length).toBeGreaterThanOrEqual(30)
    expect(templates.length).toBeLessThanOrEqual(50)
    for (const t of ['puzzles', 'handwriting', 'coloring'] as const) expect(templatesFor(templates, t).length).toBeGreaterThanOrEqual(15)
    expect(new Set(templates.map((t) => t.id)).size).toBe(templates.length)
  })

  it('uses only commercial fonts and valid design values', () => {
    const ok = new Set(fonts.filter((f) => f.commercialUse).map((f) => f.id))
    for (const t of templates) {
      const f = t.format
      expect(t.builtin, t.id).toBe(true)
      expect(ok.has(f.fonts.title), `${t.id} title font`).toBe(true)
      expect(ok.has(f.fonts.body), `${t.id} body font`).toBe(true)
      expect(FRAMES).toContain(f.frame.style)
      expect(HEADERS).toContain(f.design.header)
      expect(ORNAMENTS).toContain(f.design.ornament)
      expect(NUMBERS).toContain(f.pageNumbers.style)
      expect(f.frame.widthPt).toBeGreaterThanOrEqual(0.5)
      expect(f.palette).toHaveLength(4)
      for (const c of f.palette) expect(c).toMatch(/^#[0-9a-f]{6}$/i)
      expect(f.trimId).toBeUndefined()
      expect(f.margins).toBeUndefined()
    }
  })

  it('keeps titles and badges readable in colour and in black and white', () => {
    for (const t of templates)
      for (const colorMode of ['color', 'bw'] as const) {
        const f = applyTemplate(defaultFormat('puzzles'), t, colorMode)
        expect(contrast(titleInk(f), '#ffffff'), `${t.id} ${colorMode} title`).toBeGreaterThanOrEqual(3)
        const accent = tone(f, 1)
        expect(contrast(textOn(accent), accent), `${t.id} ${colorMode} text on accent`).toBeGreaterThanOrEqual(2.5)
      }
  })

  it('applies the look but keeps size, bleed and margins', () => {
    const base = { ...defaultFormat('coloring'), trimId: '8.5x8.5', trimWidthPt: inToPt(8.5), trimHeightPt: inToPt(8.5), bleed: true }
    const t = templates.find((x) => x.id === 'tpl-galaxia')!
    const out = applyTemplate(base, t, 'bw')
    expect(out.trimId).toBe('8.5x8.5')
    expect(out.bleed).toBe(true)
    expect(out.margins).toEqual(base.margins)
    expect(out.frame.style).toBe('dotted')
    expect(out.design.ornament).toBe('stars')
    expect(out.design.templateId).toBe('tpl-galaxia')
    expect(out.colorMode).toBe('bw')
    expect(grey('#ff0000')).toMatch(/^#([0-9a-f]{2})\1\1$/)
  })

  it('does not switch on an empty header in coloring books', () => {
    const t = templates.find((x) => x.id === 'tpl-noche-estrellada')!
    expect(applyTemplate(defaultFormat('coloring'), t, 'color', 'coloring').header.show).toBe(false)
    expect(applyTemplate(defaultFormat('puzzles'), t, 'color', 'puzzles').header.show).toBe(true)
  })

  it('reserves room for corner ornaments and decorated frames', () => {
    const f = defaultFormat('puzzles')
    expect(framePad(f, null)).toBe(0)
    expect(framePad({ ...f, design: { ...f.design, ornament: 'stars' } }, null)).toBeGreaterThanOrEqual(18)
    const wavy = { ...f, frame: { ...f.frame, style: 'wavy' as const, widthPt: 1, paddingPt: 8 } }
    expect(framePad(wavy, null)).toBeGreaterThan(8 + 1)
  })
})
