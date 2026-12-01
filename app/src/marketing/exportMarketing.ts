import type { Book } from '@/lib/model'
import type { ExportResultDTO } from '@/shared/api'
import { buildMarketingImages } from './images'

export interface MarketingOptions {
  /** Sample images: cover, mockups, interior, single pages, Amazon A+ banner. */
  images: boolean
  /** Etsy pack: printable PDFs (A4 + Letter) + listing photos + "Ficha Etsy.txt". */
  etsy: boolean
}

/** Builds and saves the sales material. Run after the PDF export (the Etsy pack copies the printables). */
export async function exportMarketing(book: Book, opts: MarketingOptions, onProgress: (msg: string) => void): Promise<ExportResultDTO['files']> {
  const files: ExportResultDTO['files'] = []
  for (const kind of ['images', 'etsy'] as const) {
    if (!opts[kind]) continue
    const imgs = await buildMarketingImages(book, kind, onProgress)
    onProgress(kind === 'etsy' ? 'Preparando el pack de Etsy…' : 'Guardando las imágenes…')
    files.push(...(await window.api.exporter.pack(book.id, kind, imgs)))
  }
  onProgress('')
  return files
}

export const PACK_LABEL = {
  images: 'Imágenes de muestra (Amazon, redes y A+)',
  etsy: 'Pack para Etsy (PDF A4 y Carta + fotos del anuncio + ficha)'
} as const
