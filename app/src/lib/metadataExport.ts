import { coverDimensions, KDP_TRIMS, ptToIn } from './kdpSpecs'
import { kdpPageSize } from './geometry'
import type { Book } from './model'

export function trimLabel(b: Book): string {
  const t = KDP_TRIMS.find((x) => x.id === b.format.trimId)
  if (t) return t.id
  return `${ptToIn(b.format.trimWidthPt).toFixed(2)}x${ptToIn(b.format.trimHeightPt).toFixed(2)}`
}

export function safeFileName(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^\w\s-]+/g, '')
      .trim()
      .replace(/\s+/g, '_')
      .slice(0, 80) || 'libro'
  )
}

/** Windows-safe but readable name (keeps spaces and accents): "Mandalas zen". */
export function exportFolderName(title: string): string {
  const clean = title
    .replace(/[<>:"/\\|?*\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 70)
    .replace(/[. ]+$/, '')
  return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(clean) || !clean ? 'Libro' : clean
}

export function exportFileNames(b: Book) {
  const t = exportFolderName(b.metadata.kdp.title || 'Libro sin título')
  return {
    kdp: `${t} - Interior KDP (${trimLabel(b)}).pdf`,
    cover: `${t} - Portada KDP (${trimLabel(b)}).pdf`,
    a4: `${t} - Imprimible A4.pdf`,
    letter: `${t} - Imprimible Carta.pdf`,
    metaTxt: `${t} - Ficha.txt`,
    metaJson: `${t} - Ficha.json`
  }
}

export function metadataJson(b: Book, pageCount: number) {
  const k = b.metadata.kdp
  const paper = k.inkType === 'color' ? 'color' : k.paperType
  const cover = coverDimensions(ptToIn(b.format.trimWidthPt), ptToIn(b.format.trimHeightPt), pageCount, paper)
  const size = kdpPageSize(b.format)
  return {
    kdp: {
      ...k,
      keywords: k.keywords.filter((x) => x.trim()),
      trim: trimLabel(b),
      bleed: b.format.bleed,
      interiorPageSizeIn: { width: +ptToIn(size.width).toFixed(4), height: +ptToIn(size.height).toFixed(4) },
      pageCount,
      containsAI: b.containsAI,
      cover: {
        spineIn: +cover.spineIn.toFixed(4),
        totalWidthIn: +cover.totalWidthIn.toFixed(4),
        totalHeightIn: +cover.totalHeightIn.toFixed(4)
      }
    },
    etsy: { ...b.metadata.etsy, tags: b.metadata.etsy.tags.filter((x) => x.trim()) },
    generatedAt: new Date().toISOString()
  }
}

export function metadataText(b: Book, pageCount: number): string {
  const m = metadataJson(b, pageCount)
  const k = m.kdp
  const lines = [
    '=== FICHA KDP ===',
    `Título: ${k.title}`,
    `Subtítulo: ${k.subtitle}`,
    `Serie: ${k.series}${k.volume ? ` (volumen ${k.volume})` : ''}`,
    `Autor: ${k.author}`,
    `Idioma: ${k.language}`,
    `Rango de edad: ${k.ageRange}`,
    '',
    'Descripción:',
    k.description,
    '',
    'Palabras clave:',
    ...k.keywords.map((x, i) => `  ${i + 1}. ${x}`),
    '',
    `Categorías sugeridas: ${k.categories}`,
    `Papel: ${k.paperType === 'cream' ? 'crema' : 'blanco'} · Tinta: ${k.inkType === 'color' ? 'color' : 'blanco y negro'}`,
    `Tamaño: ${k.trim}${k.bleed ? ' con sangrado' : ' sin sangrado'} · Páginas: ${k.pageCount}`,
    `Portada: lomo ${k.cover.spineIn} in · total ${k.cover.totalWidthIn} × ${k.cover.totalHeightIn} in`,
    `Contiene contenido generado con IA: ${k.containsAI ? 'SÍ — decláralo en KDP' : 'No'}`,
    `Notas de precio: ${k.priceNotes}`,
    '',
    '=== FICHA ETSY / GUMROAD ===',
    `Título: ${m.etsy.title}`,
    `Etiquetas: ${m.etsy.tags.join(', ')}`,
    '',
    'Descripción:',
    m.etsy.description,
    ''
  ]
  return lines.join('\r\n')
}
