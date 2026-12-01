import { SCHEMA_VERSION, defaultCoverDesign, defaultFormat, defaultMetadata, defaultPlan, type Book, type BookType } from './model'

type Migration = (raw: any) => any

/**
 * Migrations indexed by the version they upgrade FROM.
 * v0 → v1: documents written before schemaVersion existed (early drafts):
 *   - `title` at the top level moves to metadata.kdp.title
 *   - missing plan/format/metadata/exports/cover get defaults
 */
const MIGRATIONS: Record<number, Migration> = {
  0: (raw) => {
    const type: BookType = raw.type ?? 'puzzles'
    const title = raw.title ?? raw.metadata?.kdp?.title ?? 'Libro sin título'
    const out = { ...raw }
    delete out.title
    out.type = type
    out.plan = { ...defaultPlan(type), ...(raw.plan ?? {}) }
    out.format = deepMerge(defaultFormat(type), raw.format ?? {})
    out.metadata = deepMerge(defaultMetadata(title), raw.metadata ?? {})
    out.cover = { file: null, notes: '', generator: null, ...(raw.cover ?? {}) }
    out.exports = raw.exports ?? []
    out.containsAI = !!raw.containsAI
    out.pages = (raw.pages ?? []).map((p: any, i: number) => ({
      role: 'content',
      status: 'pending',
      params: {},
      seed: 1,
      generated: null,
      elements: [],
      overrides: {},
      key: p.key ?? `${p.kind ?? 'page'}#${i + 1}`,
      ...p,
      index: i + 1
    }))
    out.wizardStep = raw.wizardStep ?? 1
    out.status = raw.status ?? 'draft'
    out.schemaVersion = 1
    return out
  }
}

export class SchemaTooNewError extends Error {
  constructor(v: number) {
    super(`El libro usa la versión de esquema ${v}, más nueva que la que entiende esta app (${SCHEMA_VERSION}).`)
  }
}

export function migrateBook(raw: any): Book {
  let doc = raw
  let v: number = typeof doc.schemaVersion === 'number' ? doc.schemaVersion : 0
  if (v > SCHEMA_VERSION) throw new SchemaTooNewError(v)
  while (v < SCHEMA_VERSION) {
    const m = MIGRATIONS[v]
    if (!m) throw new Error(`Falta la migración desde la versión ${v}`)
    doc = m(doc)
    v = doc.schemaVersion
  }
  // Fill fields added within v1 without bumping the version.
  doc.plan = { ...defaultPlan(doc.type), ...doc.plan }
  doc.format = deepMerge(defaultFormat(doc.type), doc.format)
  doc.metadata = deepMerge(defaultMetadata(doc.metadata?.kdp?.title ?? ''), doc.metadata)
  doc.exports = doc.exports ?? []
  doc.wizardStep = doc.wizardStep ?? 1
  doc.cover = { file: null, notes: '', generator: null, ...(doc.cover ?? {}) }
  if (doc.cover.generator) doc.cover.generator = { ...defaultCoverDesign(), ...doc.cover.generator }
  return doc as Book
}

function isObj(v: unknown): v is Record<string, any> {
  return !!v && typeof v === 'object' && !Array.isArray(v)
}

export function deepMerge<T>(base: T, over: any): T {
  if (!isObj(base) || !isObj(over)) return (over === undefined ? base : over) as T
  const out: any = { ...base }
  for (const k of Object.keys(over)) {
    out[k] = isObj((base as any)[k]) && isObj(over[k]) ? deepMerge((base as any)[k], over[k]) : over[k]
  }
  return out
}
