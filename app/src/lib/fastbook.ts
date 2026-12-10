/**
 * Fast Books: a JSON document ("fastbook/1") that describes a whole book — metadata,
 * format and template, plan, every section of puzzles with its parameters, extra pages and
 * cover. This module parses and validates it (errors in Spanish) and turns it into a Book
 * whose pages are ready to be generated. Guide: resources/fastbooks/guia-fastbook.md.
 */
import { KDP, KDP_TRIMS, inToPt } from './kdpSpecs'
import { KINDS, contentKindsFor, defaultParams } from './kinds'
import { buildPages } from './plan'
import { deepMerge } from './migrations'
import { applyTemplate, applyTemplateCover, type DesignTemplate } from './templates'
import { MANDALA_STYLE_IDS } from './mandalaStyles'
import {
  createBook,
  defaultCoverDesign,
  type Book,
  type BookType,
  type ContentKind,
  type CoverDesign,
  type ExtraPageOption,
  type Page,
  type Plan
} from './model'

export const FASTBOOK_VERSION = 'fastbook/1'

export interface FastSection {
  kind: ContentKind
  count: number
  perPage: number
  params: Record<string, any>
  pages: Record<string, any>[]
}

export interface FastBook {
  type: BookType
  meta: {
    title: string
    subtitle: string
    author: string
    series: string
    volume: string
    description: string
    keywords: string[]
    categories: string
    language: string
    ageRange: string
    paperType: 'white' | 'cream'
    priceNotes: string
    etsy: { title: string; tags: string[]; description: string }
  }
  format: {
    trim: { id: string; widthPt: number; heightPt: number }
    bleed: boolean
    template: DesignTemplate | null
    colorMode: 'bw' | 'color'
    marginsIn: Partial<Record<'inside' | 'outside' | 'top' | 'bottom', number>>
    overrides: Record<string, any>
  }
  plan: Omit<Plan, 'items'>
  sections: FastSection[]
  extras: Record<string, Record<string, any>>
  cover: CoverDesign | null
  seed: number | null
}

export interface FastBookContext {
  templates: DesignTemplate[]
  /** Lexicon theme ids (animales, mar…). */
  themes: string[]
  /** Commercial font ids. */
  fonts: string[]
  /** Words per lexicon theme (to warn when a theme would run out). */
  themeWords?: Record<string, number>
}

export interface FastBookSummary {
  title: string
  type: BookType
  trim: string
  template: string
  colorMode: 'bw' | 'color'
  totalPages: number
  sections: { kind: ContentKind; label: string; count: number; pages: number }[]
  extras: string[]
  cover: boolean
}

export interface FastBookResult {
  ok: boolean
  errors: string[]
  warnings: string[]
  spec?: FastBook
  summary?: FastBookSummary
}

const TYPES: BookType[] = ['puzzles', 'handwriting', 'coloring']
const EXTRAS: ExtraPageOption[] = ['cover_image', 'belongs_to', 'title_page', 'copyright', 'instructions', 'blank_to_even']
const DIFF = ['easy', 'medium', 'hard', 'expert']
const MAZE_SIZES: Record<string, { rows: number; cols: number; rings: number }> = {
  easy: { rows: 10, cols: 8, rings: 6 },
  medium: { rows: 18, cols: 14, rings: 10 },
  hard: { rows: 26, cols: 20, rings: 14 },
  expert: { rows: 34, cols: 26, rings: 18 }
}
const LARGE_PRINT: Partial<Record<ContentKind, Record<string, number>>> = {
  wordsearch: { rows: 12, cols: 12, wordCount: 10 },
  crossword: { maxSize: 11, wordCount: 9 },
  arrowword: { rows: 8, cols: 7 }
}
/** Allowed values of the main enumerated parameters, per kind. */
const ENUMS: Partial<Record<ContentKind, Record<string, readonly (string | number)[]>>> = {
  sudoku: { difficulty: DIFF, size: [4, 6, 9] },
  maze: { difficulty: DIFF, shape: ['rect', 'circular'], algorithm: ['backtracker', 'prim'] },
  kakuro: { difficulty: DIFF },
  handwriting: {
    exercise: ['prewriting', 'letters', 'syllables', 'words', 'phrases', 'numbers'],
    guide: ['montessori', 'double', 'grid', 'single'],
    case: ['lower', 'upper', 'both'],
    traceStyle: ['dashed', 'gray'],
    phraseLevel: [1, 2, 3]
  },
  coloring: { source: ['mandala', 'pattern', 'christmas'] }
}
/** Kinds whose `source` is a lexicon theme (for coloring it is the drawing source). */
const WORD_KINDS: ContentKind[] = ['wordsearch', 'crossword', 'arrowword', 'handwriting']
/** Friendly keys accepted besides the app's own parameter names. */
const ALIASES = ['source', 'level', 'largePrint', 'difficulty']

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v)
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : v == null ? d : String(v))

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim()
}

/** Value of a parameter for the i-th of n pages: plain, {cycle:[…]} or {progression:[…]}. */
export function resolveValue(v: any, i: number, n: number): any {
  if (isObj(v) && Array.isArray(v.cycle) && v.cycle.length) return v.cycle[i % v.cycle.length]
  if (isObj(v) && Array.isArray(v.progression) && v.progression.length) {
    const len = v.progression.length
    return v.progression[Math.min(len - 1, Math.floor((i * len) / Math.max(1, n)))]
  }
  if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolveValue(x, i, n)]))
  return v
}

function hashSeed(seed: number, key: string): number {
  let h = 2166136261 ^ seed
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 2_000_000_000) + 1
}

// ------------------------------------------------------------------ parsing
export function parseFastBook(text: string, ctx: FastBookContext): FastBookResult {
  const errors: string[] = []
  const warnings: string[] = []
  let raw: any
  try {
    // Tolerate a fenced code block pasted from a chat.
    const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '')
    raw = JSON.parse(clean)
  } catch (e: any) {
    return { ok: false, errors: [`El archivo no es JSON válido: ${e?.message ?? e}`], warnings }
  }
  if (!isObj(raw)) return { ok: false, errors: ['El documento debe ser un objeto JSON { … }.'], warnings }
  if (raw.nitebooks !== FASTBOOK_VERSION) {
    if (raw.nitebooks) warnings.push(`Versión «${raw.nitebooks}» desconocida; se lee como ${FASTBOOK_VERSION}.`)
    else warnings.push(`Falta "nitebooks": "${FASTBOOK_VERSION}". Se asume esa versión.`)
  }
  const type = raw.type as BookType
  if (!TYPES.includes(type)) {
    errors.push(`"type" debe ser uno de: ${TYPES.join(', ')}.`)
    return { ok: false, errors, warnings }
  }

  // ---- metadata
  const b = isObj(raw.book) ? raw.book : {}
  const title = str(b.title).trim()
  if (!title) errors.push('Falta "book.title" (el título del libro).')
  const keywords = Array.isArray(b.keywords) ? b.keywords.map((k: any) => str(k).trim()).filter(Boolean) : []
  if (keywords.length > 7) warnings.push('KDP admite 7 palabras clave: se usan las 7 primeras.')
  for (const k of keywords) if (k.length > 50) warnings.push(`Palabra clave de más de 50 caracteres: «${k.slice(0, 30)}…».`)
  const etsy = isObj(b.etsy) ? b.etsy : {}
  const tags = Array.isArray(etsy.tags) ? etsy.tags.map((t: any) => str(t).trim()).filter(Boolean) : []
  if (tags.length > 13) warnings.push('Etsy admite 13 etiquetas: se usan las 13 primeras.')
  const paperType = b.paperType === 'cream' ? 'cream' : 'white'
  const meta: FastBook['meta'] = {
    title,
    subtitle: str(b.subtitle),
    author: str(b.author),
    series: str(b.series),
    volume: str(b.volume),
    description: str(b.description),
    keywords: keywords.slice(0, 7),
    categories: str(b.categories),
    language: str(b.language, 'Español') || 'Español',
    ageRange: str(b.ageRange),
    paperType,
    priceNotes: str(b.priceNotes),
    etsy: { title: str(etsy.title), tags: tags.slice(0, 13), description: str(etsy.description) }
  }
  if (meta.description.length > 4000) warnings.push('La descripción supera los 4000 caracteres de KDP.')

  // ---- format
  const f = isObj(raw.format) ? raw.format : {}
  let trim = KDP_TRIMS.find((t) => t.id === '8.5x11')!
  let trimOut = { id: trim.id, widthPt: inToPt(trim.widthIn), heightPt: inToPt(trim.heightIn) }
  if (typeof f.trim === 'string') {
    const t = KDP_TRIMS.find((x) => x.id === f.trim.replace(/\s/g, '').toLowerCase())
    if (!t) errors.push(`"format.trim" «${f.trim}» no es un tamaño KDP. Usa uno de: ${KDP_TRIMS.map((x) => x.id).join(', ')} o { "widthIn": …, "heightIn": … }.`)
    else {
      trim = t
      trimOut = { id: t.id, widthPt: inToPt(t.widthIn), heightPt: inToPt(t.heightIn) }
    }
  } else if (isObj(f.trim)) {
    const w = Number(f.trim.widthIn)
    const h = Number(f.trim.heightIn)
    if (!(w >= KDP.customMinIn.w && w <= KDP.customMaxIn.w && h >= KDP.customMinIn.h && h <= KDP.customMaxIn.h))
      errors.push(`Tamaño personalizado fuera de los límites de KDP (${KDP.customMinIn.w}–${KDP.customMaxIn.w} × ${KDP.customMinIn.h}–${KDP.customMaxIn.h} in).`)
    else trimOut = { id: 'custom', widthPt: inToPt(w), heightPt: inToPt(h) }
  } else if (f.trim !== undefined) errors.push('"format.trim" debe ser un texto (por ejemplo "8.5x11") o { "widthIn", "heightIn" }.')

  let template: DesignTemplate | null = null
  if (f.template !== undefined && f.template !== null && f.template !== '') {
    const want = norm(str(f.template))
    template = ctx.templates.find((t) => norm(t.id) === want || norm(t.id) === `tpl-${want}` || norm(t.name) === want) ?? null
    if (!template) errors.push(`La plantilla «${f.template}» no existe. Algunas: ${ctx.templates.slice(0, 8).map((t) => t.id).join(', ')}…`)
    else if (template.bookTypes?.length && !template.bookTypes.includes(type)) warnings.push(`La plantilla «${template.name}» está pensada para otro tipo de libro; se aplica igualmente.`)
  }
  const colorMode = f.colorMode === 'color' ? 'color' : 'bw'
  if (f.colorMode && !['bw', 'color'].includes(f.colorMode)) errors.push('"format.colorMode" debe ser "bw" o "color".')
  if (colorMode === 'color') warnings.push('Interior a color: la impresión en KDP es bastante más cara.')
  const marginsIn: FastBook['format']['marginsIn'] = {}
  if (isObj(f.margins))
    for (const k of ['inside', 'outside', 'top', 'bottom'] as const) {
      const v = f.margins[`${k}In`] ?? f.margins[k]
      if (v === undefined) continue
      if (typeof v !== 'number' || v < 0 || v > 2) errors.push(`"format.margins.${k}In" debe ser un número de pulgadas entre 0 y 2.`)
      else marginsIn[k] = v
    }
  const overrides = isObj(f.overrides) ? f.overrides : {}
  for (const key of ['title', 'body'] as const) {
    const id = overrides.fonts?.[key]
    if (id && !ctx.fonts.includes(id)) errors.push(`La fuente «${id}» no existe o no tiene licencia comercial. Disponibles: ${ctx.fonts.join(', ')}.`)
  }

  // ---- plan
  const p = isObj(raw.plan) ? raw.plan : {}
  const order = p.order ?? p.orderMode ?? 'blocks'
  if (!['blocks', 'interleaved'].includes(order)) errors.push('"plan.order" debe ser "blocks" o "interleaved".')
  const solutions = p.solutions ?? p.solutionsMode ?? (type === 'puzzles' ? 'end' : 'none')
  if (!['end', 'after_each_block', 'none'].includes(solutions)) errors.push('"plan.solutions" debe ser "end", "after_each_block" o "none".')
  const extras: ExtraPageOption[] = Array.isArray(p.extras) ? p.extras : ['title_page', 'copyright', 'blank_to_even']
  for (const x of extras) if (!EXTRAS.includes(x)) errors.push(`Página extra desconocida: «${x}». Opciones: ${EXTRAS.join(', ')}.`)
  if (extras.includes('cover_image')) warnings.push('"cover_image" necesita una imagen importada a mano; la página quedará pendiente.')
  const plan: FastBook['plan'] = {
    orderMode: order === 'interleaved' ? 'interleaved' : 'blocks',
    solutionsMode: type === 'puzzles' ? solutions : 'none',
    extraPages: extras.filter((x) => EXTRAS.includes(x)),
    solutionsPerPage: Math.max(1, Math.min(9, Number(p.solutionsPerPage ?? 4) || 4)),
    singleSided: p.singleSided ?? type === 'coloring',
    backStyle: p.backStyle === 'soft_pattern' ? 'soft_pattern' : 'blank'
  }

  // ---- sections
  const sections: FastSection[] = []
  const allowedKinds = contentKindsFor(type)
  if (!Array.isArray(raw.sections) || !raw.sections.length) errors.push('Falta "sections": la lista de bloques de contenido (al menos uno).')
  const perPageByKind = new Map<ContentKind, number>()
  for (const [si, s] of (Array.isArray(raw.sections) ? raw.sections : []).entries()) {
    const where = `sections[${si}]`
    if (!isObj(s)) {
      errors.push(`${where} debe ser un objeto.`)
      continue
    }
    const kind = s.kind as ContentKind
    if (!allowedKinds.includes(kind)) {
      errors.push(`${where}.kind «${s.kind}» no vale para un libro «${type}». Opciones: ${allowedKinds.join(', ')}.`)
      continue
    }
    const count = Number(s.count)
    if (!Number.isInteger(count) || count < 1 || count > 500) {
      errors.push(`${where}.count debe ser un número entero entre 1 y 500.`)
      continue
    }
    const perPage = Math.max(1, Math.min(type === 'puzzles' ? 4 : 1, Number(s.perPage ?? 1) || 1))
    if (perPageByKind.has(kind) && perPageByKind.get(kind) !== perPage) errors.push(`${where}: todas las secciones de «${kind}» deben tener el mismo "perPage".`)
    perPageByKind.set(kind, perPage)
    const params = isObj(s.params) ? s.params : {}
    const known = new Set([...Object.keys(defaultParams(kind)), ...ALIASES, 'phraseCount', 'phraseLevel', 'extraEntries', 'words', 'entries', 'autoIndex', 'maxItems'])
    for (const k of Object.keys(params)) if (!known.has(k)) warnings.push(`${where}.params.${k} no se reconoce y se ignora.`)
    // enum checks (also inside cycle/progression lists)
    for (const [k, allowed] of Object.entries(ENUMS[kind] ?? {})) {
      const v = params[k]
      if (v === undefined) continue
      const vals = isObj(v) ? v.cycle ?? v.progression ?? [] : [v]
      for (const x of vals) if (!allowed.includes(x)) errors.push(`${where}.params.${k} = «${x}» no es válido. Opciones: ${allowed.join(', ')}.`)
    }
    if (kind === 'coloring' && isObj(params.mandala) && params.mandala.style !== undefined) {
      const v = params.mandala.style
      const vals = isObj(v) ? v.cycle ?? v.progression ?? [] : [v]
      for (const x of vals) if (!MANDALA_STYLE_IDS.includes(x)) errors.push(`${where}.params.mandala.style = «${x}» no es válido. Opciones: ${MANDALA_STYLE_IDS.join(', ')}.`)
    }
    if (kind === 'coloring' && params.source === 'import') errors.push(`${where}: Fast Books no puede importar imágenes; usa "mandala", "pattern" o "christmas".`)
    if (kind === 'differences') warnings.push('Encuentra las diferencias necesita objetos SVG en Recursos marcados para «diferencias».')
    // word / clue sources
    const srcVals = params.source === undefined || !WORD_KINDS.includes(kind) ? [] : isObj(params.source) ? params.source.cycle ?? params.source.progression ?? [] : [params.source]
    for (const sv of srcVals) {
      const id = str(sv).replace(/^lex:/, '')
      if (id === '*' || id === '' || id === 'mix') continue
      if (!ctx.themes.includes(id)) errors.push(`${where}.params.source: el tema «${sv}» no existe en el léxico. Temas: ${ctx.themes.join(', ')}.`)
    }
    const pages = Array.isArray(s.pages) ? s.pages.filter(isObj) : []
    const nPages = Math.ceil(count / perPage)
    if (pages.length > nPages) warnings.push(`${where}.pages tiene ${pages.length} entradas para ${nPages} páginas; sobran.`)
    sections.push({ kind, count, perPage, params, pages })
  }

  // ---- extras content and cover
  const extrasContent: FastBook['extras'] = {}
  if (isObj(raw.extras)) for (const [k, v] of Object.entries(raw.extras)) if (isObj(v)) extrasContent[k] = v
  let cover: CoverDesign | null = null
  const c = raw.cover
  if (c === false) cover = null
  else {
    const base: CoverDesign = { ...defaultCoverDesign(), ...(template?.cover ?? {}) }
    const o = isObj(c) ? c : {}
    if (o.layout && !['band', 'frame', 'split', 'centered', 'stripes', 'arch'].includes(o.layout)) errors.push('"cover.layout" debe ser band, frame, split, centered, stripes o arch.')
    if (o.background && !['light', 'accent', 'dark'].includes(o.background)) errors.push('"cover.background" debe ser light, accent o dark.')
    if (o.art && !['content', 'none'].includes(o.art)) errors.push('"cover.art" debe ser "content" o "none".')
    cover = {
      ...base,
      enabled: o.enabled !== false,
      layout: o.layout ?? base.layout,
      background: o.background ?? base.background,
      art: o.art ?? 'content',
      tagline: str(o.tagline),
      backText: str(o.backText),
      backPoints: Array.isArray(o.backPoints) ? o.backPoints.map((x: any) => str(x)).filter(Boolean) : [],
      spineText: o.spineText !== false,
      showAuthor: o.showAuthor !== false
    }
  }
  const seed = Number.isInteger(raw.seed) ? Number(raw.seed) : null

  const spec: FastBook = {
    type,
    meta,
    format: { trim: trimOut, bleed: !!f.bleed, template, colorMode, marginsIn, overrides },
    plan,
    sections,
    extras: extrasContent,
    cover,
    seed
  }
  if (errors.length) return { ok: false, errors, warnings }

  // Themes that would run out of words (they would repeat inside the book).
  if (ctx.themeWords) {
    const demand = new Map<string, number>()
    for (const s of sections) {
      if (s.kind !== 'wordsearch' && s.kind !== 'handwriting') continue
      const n = Math.ceil(s.count / s.perPage)
      for (let i = 0; i < n; i++) {
        const pp = sectionPageParams(s.kind, s, i, n, Math.min(s.perPage, s.count - i * s.perPage))
        if (s.kind === 'handwriting' && (pp.exercise !== 'words' || String(pp.content ?? '').trim())) continue
        if (s.kind === 'wordsearch' && pp.words?.length) continue
        const id = String(pp.wordlistId ?? '').replace(/^lex:/, '')
        if (!id) continue
        const per = s.kind === 'wordsearch' ? Number(pp.wordCount ?? 15) * (pp.puzzleCount ?? 1) : Number(pp.maxItems ?? 8)
        demand.set(id, (demand.get(id) ?? 0) + per)
      }
    }
    for (const [id, want] of demand) {
      const have = ctx.themeWords[id] ?? 0
      if (have && want > have) warnings.push(`El tema «${id}» tiene ${have} palabras y el libro pide unas ${want}: habrá palabras repetidas. Alterna más temas ("cycle") o pide menos palabras.`)
    }
  }

  // Dry run: build the pages to know the page count.
  const dry = buildFastBook(emptyBook(type, title), spec)
  const total = dry.pages.length
  if (total < KDP.minPages) warnings.push(`El libro tendrá ${total} páginas; KDP pide al menos ${KDP.minPages}. Sirve para imprimibles, o añade más contenido.`)
  if (total > KDP.maxPages) errors.push(`El libro tendría ${total} páginas; KDP admite como máximo ${KDP.maxPages}.`)
  const summary: FastBookSummary = {
    title,
    type,
    trim: trimOut.id === 'custom' ? 'Personalizado' : trim.label,
    template: template?.name ?? 'Sin plantilla (formato por defecto)',
    colorMode,
    totalPages: total,
    sections: sections.map((s) => ({ kind: s.kind, label: KINDS[s.kind].plural, count: s.count, pages: Math.ceil(s.count / s.perPage) })),
    extras: plan.extraPages,
    cover: !!cover?.enabled
  }
  return { ok: errors.length === 0, errors, warnings, spec, summary }
}

function emptyBook(type: BookType, title: string): Book {
  return createBook(type, title)
}

// ------------------------------------------------------------------ building
/** Page params of a section page: defaults, section params (resolved per page), aliases, page overrides. */
export function sectionPageParams(kind: ContentKind, section: FastSection, i: number, n: number, puzzleCount: number): Record<string, any> {
  const resolved: Record<string, any> = {}
  for (const [k, v] of Object.entries(section.params)) resolved[k] = resolveValue(v, i, n)
  Object.assign(resolved, section.pages[i] ?? {})
  const out: Record<string, any> = { ...defaultParams(kind), puzzleCount }
  // Large print presets first, explicit values win.
  if (resolved.largePrint === true && LARGE_PRINT[kind]) Object.assign(out, LARGE_PRINT[kind])
  if (kind === 'maze' && resolved.difficulty && MAZE_SIZES[resolved.difficulty]) Object.assign(out, MAZE_SIZES[resolved.difficulty])
  for (const [k, v] of Object.entries(resolved)) {
    if (k === 'source' && WORD_KINDS.includes(kind)) continue
    if (k === 'content' && Array.isArray(v)) out.content = v.join('\n')
    else if (k === 'words' && Array.isArray(v)) out.words = v.map((w) => str(w).trim()).filter(Boolean)
    else if (k === 'entries' && Array.isArray(v)) out.extraEntries = v.map((e) => (isObj(e) ? `${e.word};${e.clue}` : str(e))).join('\n')
    else if (isObj(v) && isObj(out[k])) out[k] = { ...out[k], ...v }
    else out[k] = v
  }
  if (resolved.source !== undefined && WORD_KINDS.includes(kind)) {
    const id = str(resolved.source).replace(/^lex:/, '')
    const any = id === '*' || id === '' || id === 'mix'
    if (kind === 'crossword' || kind === 'arrowword') out.clueListId = any ? 'lex:*' : `lex:${id}`
    else out.wordlistId = any ? '' : `lex:${id}`
  }
  return out
}

/** Apply a parsed spec to a (new) book: metadata, format, template, plan, pages, extras, cover. */
export function buildFastBook(base: Book, spec: FastBook): Book {
  const book: Book = structuredClone(base)
  const m = spec.meta
  book.metadata.kdp = {
    ...book.metadata.kdp,
    title: m.title,
    subtitle: m.subtitle,
    series: m.series,
    volume: m.volume,
    author: m.author,
    description: m.description,
    keywords: [...m.keywords, ...Array.from({ length: 7 }, () => '')].slice(0, 7),
    categories: m.categories,
    language: m.language,
    ageRange: m.ageRange,
    paperType: m.paperType,
    inkType: spec.format.colorMode === 'color' ? 'color' : 'bw',
    priceNotes: m.priceNotes
  }
  book.metadata.etsy = { title: m.etsy.title || m.title, tags: [...m.etsy.tags, ...Array.from({ length: 13 }, () => '')].slice(0, 13), description: m.etsy.description || m.description }

  // Format: size, template look, colour mode, margins, advanced overrides.
  let format = { ...book.format, trimId: spec.format.trim.id, trimWidthPt: spec.format.trim.widthPt, trimHeightPt: spec.format.trim.heightPt, bleed: spec.format.bleed }
  if (spec.format.template) format = applyTemplate(format, spec.format.template, spec.format.colorMode, spec.type)
  format.colorMode = spec.format.colorMode
  const mi = spec.format.marginsIn
  format.margins = {
    insidePt: mi.inside !== undefined ? inToPt(mi.inside) : format.margins.insidePt,
    outsidePt: mi.outside !== undefined ? inToPt(mi.outside) : format.margins.outsidePt,
    topPt: mi.top !== undefined ? inToPt(mi.top) : format.margins.topPt,
    bottomPt: mi.bottom !== undefined ? inToPt(mi.bottom) : format.margins.bottomPt
  }
  book.format = deepMerge(format, spec.format.overrides)

  // Cover
  book.cover = spec.format.template ? applyTemplateCover(book.cover, spec.format.template) : book.cover
  book.cover = { ...book.cover, generator: spec.cover ? { ...spec.cover } : null }

  // Plan from sections (kinds in order of first appearance; same kind = one run of pages).
  const items: Plan['items'] = []
  for (const s of spec.sections) {
    const it = items.find((x) => x.kind === s.kind)
    if (it) it.count += s.count
    else items.push({ kind: s.kind, count: s.count, perPage: s.perPage })
  }
  book.plan = { ...spec.plan, items }
  book.pages = buildPages({ ...book, pages: [] }, book.plan)

  // Content pages: each section takes the next pages of its kind.
  const byKind = new Map<ContentKind, Page[]>()
  for (const p of book.pages) if (p.role === 'content') byKind.set(p.kind as ContentKind, [...(byKind.get(p.kind as ContentKind) ?? []), p])
  const cursor = new Map<ContentKind, number>()
  for (const s of spec.sections) {
    const list = (byKind.get(s.kind) ?? []).sort((a, b) => (a.number ?? 0) - (b.number ?? 0))
    const start = cursor.get(s.kind) ?? 0
    const n = Math.ceil(s.count / s.perPage)
    for (let i = 0; i < n; i++) {
      const page = list[start + i]
      if (!page) break
      page.params = sectionPageParams(s.kind, s, i, n, page.params.puzzleCount ?? 1)
      // Automatic letters/syllables start again in each section (a, b, c… after the warm-up pages).
      if (s.kind === 'handwriting' && page.params.autoIndex === undefined) page.params.autoIndex = i + 1
      if (spec.seed !== null) page.seed = hashSeed(spec.seed, page.key)
    }
    cursor.set(s.kind, start + n)
  }

  // Extra pages: title page defaults to the book data; then the spec's texts.
  for (const p of book.pages) {
    if (p.kind === 'title_page') p.params = { ...p.params, title: m.title, subtitle: m.subtitle, author: m.author }
    const x = spec.extras[p.kind]
    if (x && p.role === 'extra') p.params = { ...p.params, ...x }
  }
  book.wizardStep = 3
  return book
}
