import { describe, it, expect } from 'vitest'
import { normKey, pickWords, pickClues, pickPhrases, extractUsage } from './lexicon'
import type { LexiconEntry } from '@/shared/api'

const E = (w: string, l: 1 | 2 | 3 = 1, short = [`corta ${w}`], long = [`larga ${w}`]): LexiconEntry => ({ w, l, short, long })
const entries = ['perro', 'gato', 'vaca', 'oveja', 'cabra', 'cerdo', 'pato', 'león', 'tigre', 'oso', 'lobo', 'zorro'].map((w) => E(w))

describe('lexicon helpers', () => {
  it('normalizes like the generators (keeps Ñ)', () => {
    expect(normKey('León')).toBe('LEON')
    expect(normKey('araña')).toBe('ARAÑA')
    expect(normKey('pingüino')).toBe('PINGUINO')
  })

  it('prefers unused words and is deterministic', () => {
    const usage = { PERRO: 3, GATO: 2, VACA: 1 }
    const a = pickWords(entries, { want: 4, maxLevel: 3, usage, seed: 7 })
    expect(a).not.toContain('perro')
    expect(a).not.toContain('gato')
    expect(pickWords(entries, { want: 4, maxLevel: 3, usage, seed: 7 })).toEqual(a)
    // when everything is used, least-used come first
    const all = Object.fromEntries(entries.map((e, i) => [normKey(e.w), i + 1]))
    const b = pickWords(entries, { want: 3, maxLevel: 3, usage: all, seed: 1 })
    expect(b[0]).toBe('perro')
  })

  it('filters by level and length', () => {
    const mixed = [E('sol', 1), E('ornitorrinco', 3), E('casa', 2)]
    expect(pickWords(mixed, { want: 5, maxLevel: 1, usage: {}, seed: 1 })).toEqual(['sol'])
    expect(pickWords(mixed, { want: 5, maxLevel: 3, usage: {}, seed: 1, maxLen: 6 }).sort()).toEqual(['casa', 'sol'])
  })

  it('picks the least-used clue of each word', () => {
    const e = [E('perro', 1, ['Ladra'], ['Amigo fiel', 'Mascota que ladra'])]
    const c = pickClues(e, { kind: 'long', maxLevel: 3, wordUsage: { PERRO: 4 }, clueUsage: { 'Amigo fiel': 2 }, seed: 3 })
    expect(c).toEqual([{ word: 'perro', clue: 'Mascota que ladra', uses: 4 }])
    expect(pickClues(e, { kind: 'short', maxLevel: 3, wordUsage: {}, clueUsage: {}, seed: 3 })[0].clue).toBe('Ladra')
  })

  it('extracts usage from generated pages', () => {
    expect(extractUsage('wordsearch', { items: [{ words: ['LEÓN', 'GATO'] }] }).words).toEqual(['LEON', 'GATO'])
    const cw = extractUsage('crossword', { items: [{ across: [{ word: 'SOL', clue: 'Astro' }], down: [{ word: 'MAR', clue: 'Agua' }] }] })
    expect(cw).toEqual({ words: ['SOL', 'MAR'], clues: ['Astro', 'Agua'] })
  })

  it('picks least-used phrases of the chosen length and records them', () => {
    const bank = [
      { id: 1, t: 'El sol brilla.', l: 1 },
      { id: 2, t: 'La luna sale.', l: 1 },
      { id: 3, t: 'Hay muchos pájaros en el parque.', l: 3 },
      { id: 4, t: 'Me gusta el pan.', l: 1 }
    ]
    const a = pickPhrases(bank, { want: 2, level: 1, usage: { 'El sol brilla.': 1 }, seed: 5 })
    expect(a).toHaveLength(2)
    expect(a.every((p) => p.l === 1)).toBe(true)
    expect(a.map((p) => p.t)).not.toContain('El sol brilla.')
    expect(pickPhrases(bank, { want: 2, level: 1, usage: {}, seed: 5 })).toEqual(pickPhrases(bank, { want: 2, level: 1, usage: {}, seed: 5 }))
    expect(extractUsage('handwriting', { items: [{ exercise: 'phrases', entries: ['El sol brilla.'] }] }).clues).toEqual(['El sol brilla.'])
  })
})
