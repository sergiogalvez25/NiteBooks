// Styled mandala catalogue (resources/mandalas/estilos.json), bundled at build time and sent to
// the backend with each request (the packaged backend has no resource files of its own).
import raw from '../../../resources/mandalas/estilos.json?raw'

export interface MandalaStyle {
  id: string
  name: string
  description: string
  axes: number[]
  pieces: Record<string, number>
  [k: string]: unknown
}

export const MANDALA_STYLES: MandalaStyle[] = JSON.parse(raw).styles

/** Pseudo-styles: «Variado» cycles through every style page by page, «Clásico» is the original generator. */
export const MANDALA_STYLE_IDS = ['variado', ...MANDALA_STYLES.map((s) => s.id), 'clasico']

export const MANDALA_STYLE_OPTIONS = [
  { value: 'variado', label: 'Variado (cambia en cada página)' },
  ...MANDALA_STYLES.map((s) => ({ value: s.id, label: s.name })),
  { value: 'clasico', label: 'Clásico (generador anterior)' }
]

/** Old books have no style: they keep the classic generator. */
export function isClassicMandala(m: { style?: string } | undefined): boolean {
  return !m?.style || m.style === 'clasico'
}

/** Ledger keys for a generated mandala (clues bucket): its style and every piece it used. */
export function mandalaUsageKeys(item: any): string[] {
  if (!item || item.source !== 'mandala' || !item.style) return []
  return [`mandala-style:${item.style}`, ...[...new Set<string>(item.pieces ?? [])].map((p) => `mandala:${p}`)]
}
