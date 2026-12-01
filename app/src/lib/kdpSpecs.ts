/**
 * KDP print specifications — SINGLE SOURCE OF TRUTH for the frontend.
 * Mirror: backend/app/core/kdp_specs.py (keep both in sync).
 *
 * ⚠️ VERIFICAR estas cifras en la guía oficial de KDP antes de publicar
 * (https://kdp.amazon.com/help/topic/G201834180 y páginas relacionadas).
 * Amazon puede cambiarlas sin aviso.
 */

export const PT_PER_IN = 72
export const MM_PER_IN = 25.4

export interface TrimSize {
  id: string
  label: string
  widthIn: number
  heightIn: number
}

export const KDP_TRIMS: TrimSize[] = [
  { id: '6x9', label: '6 × 9 in (15,24 × 22,86 cm)', widthIn: 6, heightIn: 9 },
  { id: '8x10', label: '8 × 10 in (20,32 × 25,4 cm)', widthIn: 8, heightIn: 10 },
  { id: '8.25x11', label: '8,25 × 11 in (20,96 × 27,94 cm)', widthIn: 8.25, heightIn: 11 },
  { id: '8.5x11', label: '8,5 × 11 in (21,59 × 27,94 cm)', widthIn: 8.5, heightIn: 11 },
  { id: '8.5x8.5', label: '8,5 × 8,5 in (21,59 × 21,59 cm)', widthIn: 8.5, heightIn: 8.5 },
  { id: 'a4', label: 'A4 · 8,27 × 11,69 in (21 × 29,7 cm)', widthIn: 8.27, heightIn: 11.69 }
]

export const KDP = {
  /** Bleed added at top, bottom and outside edge (inches). */
  bleedIn: 0.125,
  minPages: 24,
  maxPages: 828,
  /** Inside (gutter) margin by page count. VERIFICAR en la guía de KDP. */
  gutterTable: [
    { minPages: 24, maxPages: 150, inches: 0.375 },
    { minPages: 151, maxPages: 300, inches: 0.5 },
    { minPages: 301, maxPages: 500, inches: 0.625 },
    { minPages: 501, maxPages: 700, inches: 0.75 },
    { minPages: 701, maxPages: 828, inches: 0.875 }
  ],
  /** Outside / top / bottom minimum margins (inches). VERIFICAR. */
  outsideMinNoBleedIn: 0.25,
  outsideMinBleedIn: 0.375,
  /** Paper thickness per page (inches) for spine width. VERIFICAR. */
  paperThicknessIn: { white: 0.002252, cream: 0.0025, color: 0.002347 } as Record<'white' | 'cream' | 'color', number>,
  /** Cover bleed on each outer edge (inches). VERIFICAR. */
  coverBleedIn: 0.125,
  /** Cover: text kept this far inside the trim (inches). VERIFICAR. */
  coverSafeIn: 0.125,
  /** Spine text only from this page count; and this far from the folds (inches). VERIFICAR. */
  spineTextMinPages: 100,
  spineMarginIn: 0.0625,
  /** Barcode area KDP prints on the back cover, bottom right (inches). VERIFICAR. */
  barcodeWIn: 2,
  barcodeHIn: 1.2,
  barcodeMarginIn: 0.25,
  /** Custom trim limits (inches). VERIFICAR. */
  customMinIn: { w: 4, h: 6 },
  customMaxIn: { w: 8.5, h: 11.69 }
} as const

/** Print quality minimums (section 15 of the briefing). */
export const PRINT_MIN = {
  linePt: 0.5,
  textPt: 7,
  dpi: 300
} as const

/** Printable (Etsy / Gumroad) paper sizes, in points. */
export const PRINTABLE_SIZES = {
  a4: { id: 'a4', label: 'A4', widthPt: 595.28, heightPt: 841.89 },
  letter: { id: 'letter', label: 'Carta (Letter)', widthPt: 612, heightPt: 792 }
} as const
export type PrintableSizeId = keyof typeof PRINTABLE_SIZES

/** Minimum gutter (inches) for a given page count. */
export function gutterMinIn(pageCount: number): number {
  const n = Math.max(KDP.minPages, pageCount)
  for (const row of KDP.gutterTable) if (n <= row.maxPages) return row.inches
  return KDP.gutterTable[KDP.gutterTable.length - 1].inches
}

export function outsideMinIn(bleed: boolean): number {
  return bleed ? KDP.outsideMinBleedIn : KDP.outsideMinNoBleedIn
}

export interface CoverDims {
  spineIn: number
  totalWidthIn: number
  totalHeightIn: number
}

/** Spine width and full-cover size. total = bleed + back + spine + front + bleed. */
export function coverDimensions(
  trimWIn: number,
  trimHIn: number,
  pages: number,
  paper: 'white' | 'cream' | 'color'
): CoverDims {
  const spineIn = pages * KDP.paperThicknessIn[paper]
  return {
    spineIn,
    totalWidthIn: KDP.coverBleedIn + trimWIn + spineIn + trimWIn + KDP.coverBleedIn,
    totalHeightIn: KDP.coverBleedIn + trimHIn + KDP.coverBleedIn
  }
}

export const inToPt = (v: number) => v * PT_PER_IN
export const ptToIn = (v: number) => v / PT_PER_IN
export const mmToPt = (v: number) => (v / MM_PER_IN) * PT_PER_IN
export const ptToMm = (v: number) => (v / PT_PER_IN) * MM_PER_IN
