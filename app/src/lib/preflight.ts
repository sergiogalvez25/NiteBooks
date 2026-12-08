import { KDP } from './kdpSpecs'
import { effectiveMargins, kdpGeometry, minMargins } from './geometry'
import { pageWarnings } from './quality'
import type { Book } from './model'
import { crosswordRepeats, repeatsSummary } from './repeats'

export type CheckLevel = 'ok' | 'warning' | 'error'

export interface PreflightCheck {
  id: string
  label: string
  level: CheckLevel
  detail?: string
  pages?: number[]
}

export interface FontLicense {
  id: string
  family: string
  commercialUse: boolean
}

/** Font ids referenced anywhere in the book. */
export function fontsUsed(book: Book): string[] {
  const ids = new Set<string>([book.format.fonts.title, book.format.fonts.body])
  for (const p of book.pages) {
    if (p.params?.fontId) ids.add(p.params.fontId)
    for (const e of p.elements) if (e.type === 'text' && e.props.fontId) ids.add(e.props.fontId)
  }
  return [...ids]
}

export function preflight(book: Book, fonts: FontLicense[]): PreflightCheck[] {
  const checks: PreflightCheck[] = []
  const total = book.pages.length

  const pending = book.pages.filter((p) => p.status !== 'confirmed')
  checks.push({
    id: 'confirmed',
    label: 'Todas las páginas confirmadas',
    level: pending.length ? 'error' : 'ok',
    detail: pending.length ? `${pending.length} página(s) sin confirmar.` : undefined,
    pages: pending.map((p) => p.index)
  })

  const countIssues: string[] = []
  if (total < KDP.minPages) countIssues.push(`mínimo ${KDP.minPages} (hay ${total})`)
  if (total > KDP.maxPages) countIssues.push(`máximo ${KDP.maxPages}`)
  if (total % 2) countIssues.push('el total debe ser par')
  checks.push({ id: 'count', label: `Número de páginas (${total})`, level: countIssues.length ? 'error' : 'ok', detail: countIssues.join('; ') || undefined })

  const m = effectiveMargins(book.format, total)
  const min = minMargins(book.format, total)
  const marginOk = m.inside >= min.inside && m.outside >= min.outside && m.top >= min.top && m.bottom >= min.bottom
  const outside: number[] = []
  const lowRes: number[] = []
  const other: number[] = []
  for (const p of book.pages) {
    const ws = pageWarnings(book, p, kdpGeometry(book.format, total, p.index))
    if (ws.some((w) => w.message.includes('área segura'))) outside.push(p.index)
    if (ws.some((w) => w.message.includes('ppp'))) lowRes.push(p.index)
    if (ws.some((w) => !w.message.includes('área segura') && !w.message.includes('ppp'))) other.push(p.index)
  }
  checks.push({
    id: 'margins',
    label: 'Márgenes y área segura',
    level: !marginOk ? 'error' : outside.length ? 'warning' : 'ok',
    detail: !marginOk ? 'Algún margen está por debajo del mínimo de KDP.' : outside.length ? `Elementos fuera del área segura en ${outside.length} página(s).` : undefined,
    pages: outside
  })

  const used = fontsUsed(book)
  const bad = used.filter((id) => !fonts.find((f) => f.id === id)?.commercialUse)
  checks.push({
    id: 'fonts',
    label: 'Fuentes con licencia comercial',
    level: bad.length ? 'error' : 'ok',
    detail: bad.length ? `Sin licencia comercial registrada: ${bad.join(', ')}` : `${used.length} fuente(s) en uso, todas aptas.`
  })

  checks.push({
    id: 'dpi',
    label: 'Resolución de imágenes (≥ 300 ppp)',
    level: lowRes.length ? 'warning' : 'ok',
    detail: lowRes.length ? `Imágenes por debajo de 300 ppp en ${lowRes.length} página(s).` : undefined,
    pages: lowRes
  })

  if (other.length) checks.push({ id: 'quality', label: 'Otros avisos de calidad', level: 'warning', detail: `Revisa ${other.length} página(s).`, pages: other })

  if (book.pages.some((p) => p.kind === 'crossword' && p.generated)) {
    const reps = crosswordRepeats(book)
    checks.push({
      id: 'repeats',
      label: 'Palabras repetidas en los crucigramas',
      level: reps.length ? 'warning' : 'ok',
      detail: reps.length ? `${reps.length} palabra(s) salen en más de un crucigrama: ${repeatsSummary(reps)}.` : 'Ninguna respuesta se repite.',
      pages: [...new Set(reps.flatMap((r) => r.pages))].sort((a, b) => a - b)
    })
  }

  const k = book.metadata.kdp
  const missing = [!k.title.trim() && 'título', !k.author.trim() && 'autor'].filter(Boolean)
  checks.push({ id: 'metadata', label: 'Ficha del libro', level: missing.length ? 'warning' : 'ok', detail: missing.length ? `Falta: ${missing.join(', ')}.` : undefined })

  if (book.containsAI) checks.push({ id: 'ai', label: 'Contenido generado con IA', level: 'warning', detail: 'Recuerda declararlo al publicar en KDP.' })
  return checks
}
