import { PRINT_MIN } from './kdpSpecs'
import { elementBounds, rectInside, contentArea, type PageGeometry } from './geometry'
import type { Book, Page, PageElement } from './model'

export interface QualityWarning {
  level: 'warning' | 'error'
  message: string
  elementId?: string
}

/** Effective DPI of a raster image placed at w×h pt. */
export function effectiveDpi(naturalW: number, naturalH: number, wPt: number, hPt: number): number {
  if (!wPt || !hPt) return Infinity
  return Math.min(naturalW / (wPt / 72), naturalH / (hPt / 72))
}

function elName(e: PageElement): string {
  return e.name || { puzzle: 'Contenido', text: 'Texto', image: 'Imagen', svg: 'SVG', shape: 'Forma' }[e.type]
}

export function pageWarnings(book: Book, page: Page, geom: PageGeometry): QualityWarning[] {
  const out: QualityWarning[] = []
  const f = book.format
  const liveRect = { x: 0, y: 0, w: geom.live.w, h: geom.live.h }
  const content = contentArea(f, geom.live, page)
  if (content.w < 72 || content.h < 72) out.push({ level: 'error', message: 'El área de contenido es demasiado pequeña: reduce los márgenes, la cabecera o el marco.' })

  for (const e of page.elements) {
    if (e.props?.hidden) continue
    const r = e.props?.autoFit ? content : elementBounds(e)
    if (!rectInside(r, liveRect, 0.5)) out.push({ level: 'warning', message: `«${elName(e)}» se sale del área segura.`, elementId: e.id })
    if (e.type === 'text' && (e.props.sizePt ?? 14) < PRINT_MIN.textPt)
      out.push({ level: 'warning', message: `Texto de ${e.props.sizePt} pt: por debajo de ${PRINT_MIN.textPt} pt puede no leerse bien impreso.`, elementId: e.id })
    if (e.type === 'shape' && (e.props.strokeWidth ?? 1) < PRINT_MIN.linePt)
      out.push({ level: 'warning', message: `Línea de ${e.props.strokeWidth} pt: el mínimo recomendado es ${PRINT_MIN.linePt} pt.`, elementId: e.id })
    if (e.type === 'image' && e.props.naturalW && e.props.naturalH) {
      const dpi = effectiveDpi(e.props.naturalW, e.props.naturalH, e.w, e.h)
      if (dpi < PRINT_MIN.dpi) out.push({ level: 'warning', message: `Imagen a ${Math.round(dpi)} ppp a este tamaño (mínimo ${PRINT_MIN.dpi} ppp). Redúcela o usa una de más resolución.`, elementId: e.id })
    }
  }
  if (f.frame.style !== 'none' && f.frame.widthPt < PRINT_MIN.linePt) out.push({ level: 'warning', message: `El marco mide ${f.frame.widthPt} pt; el mínimo es ${PRINT_MIN.linePt} pt.` })
  if (f.header.show && f.header.sizePt < PRINT_MIN.textPt) out.push({ level: 'warning', message: 'La cabecera es menor de 7 pt.' })
  if (f.pageNumbers.show && f.pageNumbers.sizePt < PRINT_MIN.textPt) out.push({ level: 'warning', message: 'Los números de página son menores de 7 pt.' })
  if (page.kind === 'cover_image' && page.params?.file) {
    const p = page.params
    const full = p.fit !== 'margins'
    const box = full ? { w: geom.width, h: geom.height } : geom.live
    if (p.naturalW && p.naturalH) {
      // "slice" scales up to cover the box; "meet" fits inside it.
      const s = full ? Math.max(box.w / p.naturalW, box.h / p.naturalH) : Math.min(box.w / p.naturalW, box.h / p.naturalH)
      const dpi = 72 / s
      if (dpi < PRINT_MIN.dpi) out.push({ level: 'warning', message: `La portada queda a ${Math.round(dpi)} ppp (mínimo ${PRINT_MIN.dpi}). Usa una imagen de más resolución.` })
    }
    if (full && !f.bleed) out.push({ level: 'warning', message: 'Portada a página completa sin sangrado: al cortar puede quedar un borde blanco. Activa el sangrado en «Formato».' })
  }
  for (const w of page.generated?.warnings ?? []) out.push({ level: 'warning', message: String(w) })
  return out
}
