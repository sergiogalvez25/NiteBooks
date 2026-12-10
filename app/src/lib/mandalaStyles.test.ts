import { describe, expect, it } from 'vitest'
import { MANDALA_STYLES, MANDALA_STYLE_IDS, MANDALA_STYLE_OPTIONS, isClassicMandala, mandalaUsageKeys } from './mandalaStyles'
import { extractUsage } from './lexicon'

describe('mandala styles', () => {
  it('loads the catalogue with the pseudo-styles around it', () => {
    expect(MANDALA_STYLES.length).toBeGreaterThanOrEqual(8)
    expect(MANDALA_STYLE_IDS[0]).toBe('variado')
    expect(MANDALA_STYLE_IDS.at(-1)).toBe('clasico')
    expect(new Set(MANDALA_STYLE_IDS).size).toBe(MANDALA_STYLE_IDS.length)
    expect(MANDALA_STYLE_OPTIONS.map((o) => o.value)).toEqual(MANDALA_STYLE_IDS)
    for (const s of MANDALA_STYLES) expect(s.name && s.description).toBeTruthy()
  })

  it('treats books without a style as classic', () => {
    expect(isClassicMandala(undefined)).toBe(true)
    expect(isClassicMandala({ style: 'clasico' })).toBe(true)
    expect(isClassicMandala({ style: 'variado' })).toBe(false)
  })

  it('records style and pieces in the usage ledger', () => {
    const item = { source: 'mandala', style: 'celta', pieces: ['rope', 'chain', 'rope'] }
    expect(mandalaUsageKeys(item)).toEqual(['mandala-style:celta', 'mandala:rope', 'mandala:chain'])
    expect(mandalaUsageKeys({ source: 'mandala', paths: [] })).toEqual([])
    expect(extractUsage('coloring', { items: [item] }).clues).toContain('mandala:chain')
  })
})
