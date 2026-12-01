/**
 * Design templates (resources/templates.json): partial book formats with a name, the book
 * types they suit and tags. Bundled ones carry `builtin: true`; the user's own are full formats
 * saved from the Format step.
 */
import { defaultCoverDesign, type Book, type BookFormat, type BookType, type CoverDesign, type CoverLayout } from './model'
import { deepMerge } from './migrations'

export interface DesignTemplate {
  id: string
  name: string
  description?: string
  bookTypes?: BookType[]
  tags?: string[]
  builtin?: boolean
  format: Record<string, any>
  /** Front-cover composition that goes with the template. */
  cover?: { layout?: CoverLayout; background?: CoverDesign['background'] }
}

/** Fields a bundled template never touches (they depend on the book, not on the look). */
const PAGE_SETUP = ['trimId', 'trimWidthPt', 'trimHeightPt', 'bleed', 'margins'] as const

/**
 * Apply a template to a format. Bundled templates keep the book's size, bleed and margins;
 * the user's own templates restore everything they saved. `colorMode` overrides the template.
 */
export function applyTemplate(base: BookFormat, t: DesignTemplate, colorMode?: BookFormat['colorMode'], bookType?: BookType): BookFormat {
  const over: Record<string, any> = { ...t.format }
  if (t.builtin) for (const k of PAGE_SETUP) delete over[k]
  // Coloring pages usually have no title: keep the book's own header switch.
  if (t.builtin && bookType === 'coloring' && over.header) over.header = { ...over.header, show: base.header.show }
  const out = deepMerge(base, over)
  out.palette = Array.isArray(over.palette) ? [...over.palette] : base.palette
  if (colorMode) out.colorMode = colorMode
  out.design = { ...out.design, templateId: t.id }
  return out
}

/** The template's cover composition applied to the book's cover design (kept enabled). */
export function applyTemplateCover(cover: Book['cover'], t: DesignTemplate): Book['cover'] {
  if (!t.cover) return cover
  const base = cover.generator ?? defaultCoverDesign()
  return { ...cover, generator: { ...base, enabled: true, layout: t.cover.layout ?? base.layout, background: t.cover.background ?? base.background } }
}

export function templatesFor(list: DesignTemplate[], type: BookType | 'all'): DesignTemplate[] {
  return type === 'all' ? list : list.filter((t) => !t.bookTypes?.length || t.bookTypes.includes(type))
}

export async function loadTemplates(): Promise<DesignTemplate[]> {
  const t = await window.api.resources.readJson<DesignTemplate[]>('templates.json')
  return Array.isArray(t) ? t.filter((x) => x && x.id && x.format) : []
}
