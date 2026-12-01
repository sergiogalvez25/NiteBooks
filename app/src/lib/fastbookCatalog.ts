/**
 * Fast Books catalogue kept in the library (<library>/resources/fastbooks.json): books the user
 * uploads and the ids of archived entries (bundled or uploaded) so they no longer show up.
 */
import { parseFastBook, type FastBookContext } from './fastbook'
import type { BookType } from './model'

export interface CatalogItem {
  id: string
  type: BookType
  title: string
  subtitle: string
  age: string
  template: string
  nota: string
  /** Fast Book JSON text. */
  text: string
  /** true for books uploaded by the user. */
  own?: boolean
  addedAt?: string
}

export interface FastCatalogState {
  archived: string[]
  books: CatalogItem[]
}

export const EMPTY_CATALOG: FastCatalogState = { archived: [], books: [] }

export function normalizeCatalogState(raw: unknown): FastCatalogState {
  const o = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as any) : {}
  return {
    archived: Array.isArray(o.archived) ? o.archived.filter((x: unknown) => typeof x === 'string') : [],
    books: Array.isArray(o.books) ? o.books.filter((b: any) => b && typeof b.id === 'string' && typeof b.text === 'string') : []
  }
}

function slug(s: string): string {
  return (
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'libro'
  )
}

export interface UploadResult {
  added: CatalogItem[]
  errors: string[]
}

/**
 * Reads an uploaded file: one Fast Book, a list of them, or { "books": [...] }. Each book is
 * validated; invalid ones are reported and skipped. Ids are unique against `existingIds`.
 */
export function parseCatalogUpload(text: string, ctx: FastBookContext, existingIds: string[] = [], now = new Date().toISOString()): UploadResult {
  let raw: any
  try {
    raw = JSON.parse(text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, ''))
  } catch (e: any) {
    return { added: [], errors: [`El archivo no es JSON válido: ${e?.message ?? e}`] }
  }
  const list: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.books) ? raw.books : [raw]
  const used = new Set(existingIds)
  const added: CatalogItem[] = []
  const errors: string[] = []
  list.forEach((doc, i) => {
    const one = JSON.stringify(doc, null, 2)
    const r = parseFastBook(one, ctx)
    const label = doc?.book?.title ? `«${doc.book.title}»` : `libro ${i + 1}`
    if (!r.ok || !r.spec) {
      errors.push(`${label}: ${r.errors[0] ?? 'no es un Fast Book válido.'}`)
      return
    }
    const base = `mi-${slug(r.spec.meta.title)}`
    let id = base
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`
    used.add(id)
    added.push({
      id,
      type: r.spec.type,
      title: r.spec.meta.title,
      subtitle: r.spec.meta.subtitle,
      age: r.spec.meta.ageRange || '—',
      template: r.spec.format.template?.id.replace(/^tpl-/, '') ?? '',
      nota: typeof doc.nota === 'string' && doc.nota ? doc.nota : `${r.summary?.totalPages ?? '?'} páginas · subido por ti`,
      text: one,
      own: true,
      addedAt: now
    })
  })
  return { added, errors }
}
