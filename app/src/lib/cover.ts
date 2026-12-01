/**
 * Generated KDP cover: geometry of the wraparound (bleed + back + spine + front + bleed)
 * and the automatic texts (front badge, back bullet points). Units: pt.
 */
import { KDP, KDP_TRIMS, coverDimensions, inToPt, ptToIn } from './kdpSpecs'
import { KINDS } from './kinds'
import { defaultCoverDesign, type Book, type CoverDesign } from './model'
import type { Rect } from './geometry'

export interface CoverGeometry {
  width: number
  height: number
  bleed: number
  spine: number
  /** Trim boxes of the back cover, the spine and the front cover. */
  back: Rect
  spineRect: Rect
  front: Rect
  /** Inset from the trim for text and important art. */
  safe: number
  barcode: Rect
  spineText: boolean
  pageCount: number
}

export function coverPaper(book: Book): 'white' | 'cream' | 'color' {
  return book.metadata.kdp.inkType === 'color' ? 'color' : book.metadata.kdp.paperType
}

export function coverGeometry(book: Book, pageCount = book.pages.length): CoverGeometry {
  const f = book.format
  const dims = coverDimensions(ptToIn(f.trimWidthPt), ptToIn(f.trimHeightPt), pageCount, coverPaper(book))
  const bleed = inToPt(KDP.coverBleedIn)
  const spine = inToPt(dims.spineIn)
  const w = f.trimWidthPt
  const h = f.trimHeightPt
  const back = { x: bleed, y: bleed, w, h }
  const spineRect = { x: bleed + w, y: bleed, w: spine, h }
  const front = { x: bleed + w + spine, y: bleed, w, h }
  const bw = inToPt(KDP.barcodeWIn)
  const bh = inToPt(KDP.barcodeHIn)
  const bm = inToPt(KDP.barcodeMarginIn)
  const design = book.cover.generator ?? defaultCoverDesign()
  return {
    width: inToPt(dims.totalWidthIn),
    height: inToPt(dims.totalHeightIn),
    bleed,
    spine,
    back,
    spineRect,
    front,
    safe: Math.max(inToPt(KDP.coverSafeIn), Math.min(w, h) * 0.06),
    barcode: { x: back.x + w - bm - bw, y: back.y + h - bm - bh, w: bw, h: bh },
    spineText: design.spineText && pageCount >= KDP.spineTextMinPages && spine - 2 * inToPt(KDP.spineMarginIn) >= 7,
    pageCount
  }
}

function plural(kind: string, n: number): string {
  const k = KINDS[kind as keyof typeof KINDS]
  if (!k) return kind
  return (n === 1 ? k.label : k.plural).toLowerCase()
}

function contentCount(book: Book): { kind: string; count: number }[] {
  return book.plan.items.filter((i) => i.count > 0).map((i) => ({ kind: i.kind, count: i.count }))
}

/** Front badge: "100 sopas de letras", "60 pasatiempos", "40 fichas de caligrafía"… */
export function autoTagline(book: Book): string {
  const items = contentCount(book)
  const total = items.reduce((s, i) => s + i.count, 0)
  if (!total) return ''
  if (book.type === 'handwriting') return `${total} fichas para practicar`
  if (book.type === 'coloring') return `${total} dibujos para colorear`
  if (items.length === 1) return `${total} ${plural(items[0].kind, total)}`
  return `${total} pasatiempos`
}

/** Back bullet points from the plan and format. */
export function autoBackPoints(book: Book): string[] {
  const out = contentCount(book).map((i) => `${i.count} ${plural(i.kind, i.count)}`)
  if (book.type === 'puzzles' && book.plan.solutionsMode !== 'none') out.push('Soluciones incluidas')
  if (book.pages.some((p) => p.params?.largePrint)) out.push('Letra grande, fácil de leer')
  if (book.type === 'coloring' && book.plan.singleSided) out.push('Dibujos impresos a una cara')
  const trim = KDP_TRIMS.find((t) => t.id === book.format.trimId)
  if (trim) out.push(`Formato ${trim.label.replace(/\s*\(.*\)/, '')}`)
  return out.slice(0, 6)
}

const DEFAULT_BACK: Record<Book['type'], string> = {
  puzzles: 'Horas de entretenimiento para ejercitar la mente: pasatiempos variados, con instrucciones claras y soluciones al final.',
  handwriting: 'Fichas pensadas para practicar la escritura paso a paso, con pautas claras y modelos para repasar.',
  coloring: 'Dibujos originales para colorear y relajarse, impresos con líneas nítidas y espacio de sobra.'
}

export function coverTexts(book: Book, design: CoverDesign = book.cover.generator ?? defaultCoverDesign()) {
  const k = book.metadata.kdp
  return {
    title: k.title.trim() || 'Libro sin título',
    subtitle: k.subtitle.trim(),
    author: design.showAuthor === false ? '' : k.author.trim(),
    tagline: design.tagline.trim() || autoTagline(book),
    backText: design.backText.trim() || k.description.trim() || DEFAULT_BACK[book.type],
    backPoints: design.backPoints.filter((p) => p.trim()).length ? design.backPoints.filter((p) => p.trim()) : autoBackPoints(book)
  }
}
