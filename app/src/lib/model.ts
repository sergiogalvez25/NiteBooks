/**
 * Book document model (book.json). Units are typographic points (pt).
 * Shared by the Electron main process (storage) and the renderer.
 */
import { KDP_TRIMS, inToPt } from './kdpSpecs'

export const SCHEMA_VERSION = 1

export type BookType = 'puzzles' | 'handwriting' | 'coloring'
export type BookStatus = 'draft' | 'in_progress' | 'complete' | 'exported'
export type PuzzleKind = 'wordsearch' | 'sudoku' | 'crossword' | 'arrowword' | 'maze' | 'kakuro' | 'differences'
export type ContentKind = PuzzleKind | 'handwriting' | 'coloring'
export type ExtraKind = 'cover_image' | 'title_page' | 'copyright' | 'instructions' | 'belongs_to' | 'blank' | 'coloring_back'
export type PageKind = ContentKind | ExtraKind | 'solutions'
export type PageRole = 'content' | 'solution' | 'extra'
export type PageStatus = 'pending' | 'generated' | 'confirmed'
export type ElementType = 'puzzle' | 'text' | 'image' | 'svg' | 'shape'
export type OrderMode = 'blocks' | 'interleaved' | 'manual'
export type SolutionsMode = 'end' | 'after_each_block' | 'none'
export type ExtraPageOption = 'cover_image' | 'title_page' | 'copyright' | 'instructions' | 'belongs_to' | 'blank_to_even'

export interface PlanItem {
  kind: ContentKind
  count: number
  /** Puzzles per page (default 1). */
  perPage: number
}

export interface Plan {
  items: PlanItem[]
  orderMode: OrderMode
  solutionsMode: SolutionsMode
  extraPages: ExtraPageOption[]
  /** Solutions drawn per solution page. */
  solutionsPerPage: number
  /** Coloring books: insert a blank/soft back page after each drawing. */
  singleSided: boolean
  /** Pattern for coloring back pages. */
  backStyle: 'blank' | 'soft_pattern'
}

export type FrameStyle =
  | 'none'
  | 'simple'
  | 'double'
  | 'rounded'
  | 'decorative'
  | 'dashed'
  | 'dotted'
  | 'stitched'
  | 'thick_thin'
  | 'wavy'
  | 'scallop'
  | 'corners'
export type PageNumberPosition = 'bottom-center' | 'bottom-outside' | 'top-outside'
export type PageNumberStyle = 'plain' | 'dashes' | 'circle' | 'page_n' | 'pill' | 'badge'
/** How the page title (header) is drawn. */
export type HeaderStyle = 'plain' | 'underline' | 'banner' | 'pill' | 'ribbon' | 'tab' | 'flourish'
/** Small decorative motif in the corners, beside the title and on the title page. */
export type Ornament = 'none' | 'stars' | 'hearts' | 'flowers' | 'leaves' | 'bubbles' | 'sparkles' | 'paws' | 'suns' | 'snow' | 'geo' | 'notes'
/** Soft colour behind the page furniture (never behind the puzzle itself). */
export type Backdrop = 'none' | 'header' | 'card'

export interface BookDesign {
  header: HeaderStyle
  ornament: Ornament
  backdrop: Backdrop
  /** Title colour: ink (palette[0]) or accent (palette[1]). */
  titleColor: 'ink' | 'accent'
  /** Last template applied (informative). */
  templateId?: string
}

export interface BookFormat {
  trimId: string
  trimWidthPt: number
  trimHeightPt: number
  bleed: boolean
  /** Requested margins; effective margins are never below the KDP minimums. */
  margins: { insidePt: number; outsidePt: number; topPt: number; bottomPt: number }
  frame: { style: FrameStyle; widthPt: number; color: string; paddingPt: number }
  colorMode: 'bw' | 'color'
  palette: string[]
  fonts: { title: string; body: string }
  pageNumbers: {
    show: boolean
    position: PageNumberPosition
    style: PageNumberStyle
    /** First physical page that shows a number. The number shown is the physical page index. */
    startPage: number
    hideOnExtras: boolean
    sizePt: number
  }
  header: { show: boolean; showTheme: boolean; sizePt: number; align: 'center' | 'left' }
  footer: { show: boolean; text: string; sizePt: number }
  /** Look of the page furniture (templates set it). Palette: [ink, accent, accent 2, light]. */
  design: BookDesign
}

/** Composition of the generated KDP cover (front). */
export type CoverLayout = 'band' | 'frame' | 'split' | 'centered' | 'stripes' | 'arch'

/** Generated wraparound cover (back + spine + front) drawn with the book's palette and fonts. */
export interface CoverDesign {
  enabled: boolean
  layout: CoverLayout
  /** Main background: light tint, accent colour or dark ink. */
  background: 'light' | 'accent' | 'dark'
  /** Front art: preview of the first generated page, the imported cover image, or nothing. */
  art: 'content' | 'image' | 'none'
  /** Badge on the front ("100 sopas de letras"). Empty = automatic from the plan. */
  tagline: string
  /** Back cover text. Empty = the KDP description. */
  backText: string
  /** Bullet points on the back. Empty = automatic from the plan. */
  backPoints: string[]
  /** Title and author on the spine (only with enough pages). */
  spineText: boolean
  /** Author name printed in the book (cover, spine, title page, copyright). It always stays in the KDP listing. */
  showAuthor: boolean
}

export function defaultCoverDesign(): CoverDesign {
  return { enabled: true, layout: 'band', background: 'light', art: 'content', tagline: '', backText: '', backPoints: [], spineText: true, showAuthor: true }
}

export interface PageElement {
  id: string
  type: ElementType
  /** Position relative to the live (safe) area's top-left corner, in pt. */
  x: number
  y: number
  w: number
  h: number
  rotation: number
  locked: boolean
  name?: string
  props: Record<string, any>
}

export interface PageOverrides {
  header?: { hidden?: boolean; text?: string; theme?: string }
  footer?: { hidden?: boolean; text?: string }
  pageNumber?: { hidden?: boolean }
  frame?: { hidden?: boolean }
}

export interface SolutionRef {
  pageId: string
  /** Index of the puzzle inside the page (perPage > 1). */
  item: number
}

export interface Page {
  id: string
  index: number
  role: PageRole
  status: PageStatus
  kind: PageKind
  /** Stable key used to keep pages when the plan changes. */
  key: string
  /** Puzzle number of the first puzzle on the page (per kind). */
  number?: number
  params: Record<string, any>
  seed: number
  generated: any | null
  elements: PageElement[]
  overrides: PageOverrides
  /** Solution pages: which puzzles they show. */
  solutionRefs?: SolutionRef[]
}

export interface ExportRecord {
  id: string
  at: string
  target: 'kdp' | 'cover' | 'a4' | 'letter' | 'metadata'
  file: string
  pages: number
  ok: boolean
  warnings: string[]
}

export interface BookMetadata {
  kdp: {
    title: string
    subtitle: string
    series: string
    volume: string
    author: string
    description: string
    keywords: string[]
    categories: string
    language: string
    ageRange: string
    paperType: 'white' | 'cream'
    inkType: 'bw' | 'color'
    priceNotes: string
  }
  etsy: { title: string; tags: string[]; description: string }
}

export interface Book {
  schemaVersion: number
  id: string
  type: BookType
  status: BookStatus
  createdAt: string
  updatedAt: string
  plan: Plan
  format: BookFormat
  pages: Page[]
  metadata: BookMetadata
  cover: { file: string | null; notes: string; generator: CoverDesign | null }
  containsAI: boolean
  exports: ExportRecord[]
  /** Wizard step last visited (1–6). */
  wizardStep: number
  /** Where the book is already on sale: date it was marked as uploaded (null = not uploaded). */
  publishing?: BookPublishing
  /** Archived books leave the main grid (still in the library, not in the trash). */
  archivedAt?: string | null
}

export interface BookPublishing {
  kdp: string | null
  etsy: string | null
  /** Product page of the book in each store (used by the Pinterest pins that promote it). */
  links?: Partial<Record<PublishChannel, string>>
}

export type PublishChannel = 'kdp' | 'etsy'

/** Store link of a book for a pin: Etsy first (where the series are sold), then Amazon. */
export function bookStoreLink(b: Pick<LibraryEntry, 'publishing'> | undefined): string {
  const l = b?.publishing?.links ?? {}
  return (b?.publishing?.etsy && l.etsy) || (b?.publishing?.kdp && l.kdp) || l.etsy || l.kdp || ''
}
export interface SeriesGroup<T> {
  /** '' = books without a series. */
  series: string
  books: T[]
}

/** Books grouped by series (A–Z, books without a series last), each series by volume then title. */
export function groupBySeries<T extends Pick<LibraryEntry, 'series' | 'volume' | 'title'>>(books: T[]): SeriesGroup<T>[] {
  const map = new Map<string, T[]>()
  for (const b of books) {
    const k = b.series?.trim() ?? ''
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(b)
  }
  const vol = (b: T) => {
    const n = parseFloat(b.volume ?? '')
    return Number.isFinite(n) ? n : Infinity
  }
  return [...map.entries()]
    .sort(([a], [b]) => (!a ? 1 : !b ? -1 : a.localeCompare(b, 'es')))
    .map(([series, list]) => ({ series, books: list.sort((a, b) => vol(a) - vol(b) || a.title.localeCompare(b.title, 'es')) }))
}

export type PubFilter = 'all' | 'kdp' | 'etsy' | 'any' | 'none'

export function matchesPublishing(b: Pick<LibraryEntry, 'publishing'>, f: PubFilter): boolean {
  const kdp = !!b.publishing?.kdp
  const etsy = !!b.publishing?.etsy
  return f === 'all' || (f === 'kdp' && kdp) || (f === 'etsy' && etsy) || (f === 'any' && (kdp || etsy)) || (f === 'none' && !kdp && !etsy)
}

export const PUBLISH_CHANNEL_LABEL: Record<PublishChannel, string> = { kdp: 'KDP', etsy: 'Etsy' }

/** Marks changed from the library (they do not touch the content nor «Modificado»). */
export interface BookMarks {
  kdp?: boolean
  etsy?: boolean
  archived?: boolean
  /** Store links to set (empty string = remove). */
  links?: Partial<Record<PublishChannel, string>>
}

export function applyBookMarks(b: Book, marks: BookMarks, now = new Date().toISOString()): Book {
  const pub: BookPublishing = { kdp: null, etsy: null, ...(b.publishing ?? {}) }
  for (const ch of ['kdp', 'etsy'] as const) if (marks[ch] !== undefined) pub[ch] = marks[ch] ? pub[ch] ?? now : null
  if (marks.links) {
    const links = { ...(pub.links ?? {}) }
    for (const ch of ['kdp', 'etsy'] as const) {
      const v = marks.links[ch]
      if (v === undefined) continue
      if (v.trim()) links[ch] = v.trim()
      else delete links[ch]
    }
    pub.links = links
  }
  const archivedAt = marks.archived === undefined ? b.archivedAt ?? null : marks.archived ? b.archivedAt ?? now : null
  return { ...b, publishing: pub, archivedAt }
}

/** Lightweight entry in library.json. */
export interface LibraryEntry {
  id: string
  type: BookType
  title: string
  status: BookStatus
  confirmed: number
  total: number
  createdAt: string
  updatedAt: string
  hasThumb: boolean
  coverFile: string | null
  trashedAt?: string | null
  /** Dates the book was marked as uploaded to each store. */
  publishing?: BookPublishing
  archivedAt?: string | null
  /** Series name and volume (from the KDP metadata), to group books by series. */
  series?: string
  volume?: string
}

export const BOOK_TYPE_LABEL: Record<BookType, string> = {
  puzzles: 'Pasatiempos',
  handwriting: 'Caligrafía',
  coloring: 'Colorear'
}

export const STATUS_LABEL: Record<BookStatus, string> = {
  draft: 'Borrador',
  in_progress: 'En curso',
  complete: 'Completo',
  exported: 'Exportado'
}

export const PAGE_STATUS_LABEL: Record<PageStatus, string> = {
  pending: 'Pendiente',
  generated: 'Generada',
  confirmed: 'Confirmada'
}

export const EXTRA_OPTION_LABEL: Record<ExtraPageOption, string> = {
  cover_image: 'Portada (imagen propia)',
  belongs_to: 'Este libro pertenece a…',
  title_page: 'Portadilla',
  copyright: 'Página de copyright',
  instructions: 'Instrucciones',
  blank_to_even: 'Página en blanco para cuadrar (par)'
}

export function uid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') return globalThis.crypto.randomUUID()
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16)
  })
}

export function newSeed(): number {
  return Math.floor(Math.random() * 2_000_000_000) + 1
}

export function defaultFormat(type: BookType): BookFormat {
  const trim = KDP_TRIMS.find((t) => t.id === (type === 'puzzles' ? '8.5x11' : '8.5x11'))!
  return {
    trimId: trim.id,
    trimWidthPt: inToPt(trim.widthIn),
    trimHeightPt: inToPt(trim.heightIn),
    bleed: false,
    margins: { insidePt: inToPt(0.5), outsidePt: inToPt(0.5), topPt: inToPt(0.5), bottomPt: inToPt(0.5) },
    frame: { style: 'none', widthPt: 1, color: '#000000', paddingPt: 8 },
    colorMode: 'bw',
    palette: ['#000000', '#555555', '#999999', '#dddddd'],
    fonts: { title: 'fredoka', body: 'nunito' },
    pageNumbers: { show: true, position: 'bottom-center', style: 'plain', startPage: 1, hideOnExtras: true, sizePt: 10 },
    header: { show: type !== 'coloring', showTheme: true, sizePt: 22, align: 'center' },
    footer: { show: false, text: '', sizePt: 9 },
    design: { header: 'plain', ornament: 'none', backdrop: 'none', titleColor: 'ink' }
  }
}

export function defaultPlan(type: BookType): Plan {
  const items: PlanItem[] =
    type === 'puzzles'
      ? [
          { kind: 'wordsearch', count: 12, perPage: 1 },
          { kind: 'sudoku', count: 6, perPage: 1 }
        ]
      : type === 'handwriting'
        ? [{ kind: 'handwriting', count: 22, perPage: 1 }]
        : [{ kind: 'coloring', count: 11, perPage: 1 }]
  return {
    items,
    orderMode: 'blocks',
    solutionsMode: type === 'puzzles' ? 'end' : 'none',
    extraPages: ['title_page', 'copyright', 'blank_to_even'],
    solutionsPerPage: 4,
    singleSided: type === 'coloring',
    backStyle: 'blank'
  }
}

export function defaultMetadata(title: string): BookMetadata {
  return {
    kdp: {
      title,
      subtitle: '',
      series: '',
      volume: '',
      author: '',
      description: '',
      keywords: ['', '', '', '', '', '', ''],
      categories: '',
      language: 'Español',
      ageRange: '',
      paperType: 'white',
      inkType: 'bw',
      priceNotes: ''
    },
    etsy: { title, tags: Array.from({ length: 13 }, () => ''), description: '' }
  }
}

export function createBook(type: BookType, title: string, now = new Date().toISOString()): Book {
  return {
    schemaVersion: SCHEMA_VERSION,
    id: uid(),
    type,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    plan: defaultPlan(type),
    format: defaultFormat(type),
    pages: [],
    metadata: defaultMetadata(title),
    cover: { file: null, notes: '', generator: null },
    containsAI: false,
    exports: [],
    wizardStep: 1
  }
}

export function bookTitle(b: Book): string {
  return b.metadata?.kdp?.title?.trim() || 'Libro sin título'
}

export function toLibraryEntry(b: Book, extra: { hasThumb: boolean }): LibraryEntry {
  const total = b.pages.length
  return {
    id: b.id,
    type: b.type,
    title: bookTitle(b),
    status: b.status,
    confirmed: b.pages.filter((p) => p.status === 'confirmed').length,
    total,
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    hasThumb: extra.hasThumb,
    coverFile: b.cover?.file ?? null,
    publishing: { kdp: b.publishing?.kdp ?? null, etsy: b.publishing?.etsy ?? null, links: { ...(b.publishing?.links ?? {}) } },
    archivedAt: b.archivedAt ?? null,
    series: b.metadata?.kdp?.series?.trim() ?? '',
    volume: b.metadata?.kdp?.volume?.trim() ?? ''
  }
}

/** The book contains AI content if a generated item or a cover image is marked as AI. */
export function computeContainsAI(b: Book): boolean {
  return b.pages.some((p) => p.generated?.containsAI === true || (p.kind === 'cover_image' && p.params?.aiGenerated === true))
}

/** True when some page uses phrases from the Tatoeba bank (needs a credit line). */
export function usesTatoeba(b: Book): boolean {
  return b.pages.some((p) => (p.generated?.items ?? []).some((it: any) => it?.source === 'tatoeba'))
}

/** Status derived from page progress unless the book was exported/completed. */
export function deriveStatus(b: Book): BookStatus {
  if (b.status === 'exported' || b.status === 'complete') return b.status
  const content = b.pages.filter((p) => p.role === 'content')
  if (content.length === 0) return 'draft'
  return content.some((p) => p.status !== 'pending') ? 'in_progress' : 'draft'
}

/** Deep clone a book for duplication, with fresh ids. */
export function duplicateBook(b: Book, now = new Date().toISOString()): Book {
  const copy: Book = JSON.parse(JSON.stringify(b))
  const idMap = new Map<string, string>()
  copy.id = uid()
  copy.createdAt = now
  copy.updatedAt = now
  copy.status = copy.pages.some((p) => p.status !== 'pending') ? 'in_progress' : 'draft'
  copy.exports = []
  // a copy is a new book: not on sale anywhere yet, and visible in the grid
  copy.publishing = { kdp: null, etsy: null }
  copy.archivedAt = null
  copy.metadata.kdp.title = `${bookTitle(b)} (copia)`
  for (const p of copy.pages) {
    const nid = uid()
    idMap.set(p.id, nid)
    p.id = nid
    for (const e of p.elements) e.id = uid()
  }
  for (const p of copy.pages) {
    if (p.solutionRefs) p.solutionRefs = p.solutionRefs.map((r) => ({ ...r, pageId: idMap.get(r.pageId) ?? r.pageId }))
    if (p.key.startsWith('back:')) p.key = `back:${idMap.get(p.key.slice(5)) ?? p.key.slice(5)}`
  }
  return copy
}
