import { useEffect } from 'react'
import { create } from 'zustand'

export interface FontInfo {
  id: string
  family: string
  file: string
  boldFile?: string | null
  license: string
  licenseFile?: string
  url?: string
  commercialUse: boolean
  category?: string
  handwriting?: boolean
  builtin?: boolean
  metrics?: { unitsPerEm: number; ascender: number; descender: number; xHeight: number; capHeight: number }
}

interface FontsState {
  fonts: FontInfo[]
  loaded: boolean
  load(): Promise<void>
  save(fonts: FontInfo[]): Promise<void>
}

export const useFonts = create<FontsState>((set) => ({
  fonts: [],
  loaded: false,
  async load() {
    const fonts = await window.api.resources.readJson<FontInfo[]>('fonts/fonts.json')
    set({ fonts: Array.isArray(fonts) ? fonts : [], loaded: true })
  },
  async save(fonts) {
    await window.api.resources.writeJson('fonts/fonts.json', fonts)
    set({ fonts })
  }
}))

export const FALLBACK_STACK = "'Segoe UI', Arial, sans-serif"

/** CSS font-family for a font id. Non-commercial fonts are never used. */
export function fontFamily(id: string | undefined): string {
  const f = useFonts.getState().fonts.find((x) => x.id === id)
  if (!f || !f.commercialUse) return `'EL-nunito', ${FALLBACK_STACK}`
  return `'EL-${f.id}', ${FALLBACK_STACK}`
}

export function fontInfo(id: string | undefined): FontInfo | undefined {
  return useFonts.getState().fonts.find((x) => x.id === id)
}

export function commercialFonts(): FontInfo[] {
  return useFonts.getState().fonts.filter((f) => f.commercialUse)
}

function cssFor(fonts: FontInfo[]): string {
  return fonts
    .filter((f) => f.commercialUse)
    .map((f) => {
      const regular = `@font-face{font-family:'EL-${f.id}';src:url('estudio://res/fonts/${encodeURIComponent(f.file)}');font-weight:${f.boldFile ? '400' : '100 900'};font-display:block;}`
      const bold = f.boldFile
        ? `@font-face{font-family:'EL-${f.id}';src:url('estudio://res/fonts/${encodeURIComponent(f.boldFile)}');font-weight:700;font-display:block;}`
        : ''
      return regular + bold
    })
    .join('\n')
}

/** Injects @font-face rules for the library fonts. */
export function FontFaces() {
  const { fonts, loaded, load } = useFonts()
  useEffect(() => {
    if (!loaded) void load()
  }, [loaded, load])
  return <style data-testid="font-faces">{cssFor(fonts)}</style>
}

/** Bumps when web fonts finish loading so text measured with canvas is re-laid out. */
const useFontsVersionStore = create<{ v: number }>(() => ({ v: 0 }))
if (typeof document !== 'undefined' && document.fonts) {
  document.fonts.addEventListener('loadingdone', () => useFontsVersionStore.setState((s) => ({ v: s.v + 1 })))
}
export function useFontsVersion(): number {
  return useFontsVersionStore((s) => s.v)
}

/** Make sure the given fonts are loaded (used before printing). */
export async function ensureFontsLoaded(ids: string[]): Promise<string[]> {
  const fonts = useFonts.getState().fonts.filter((f) => ids.includes(f.id) && f.commercialUse)
  await Promise.all(
    fonts.flatMap((f) => [
      document.fonts.load(`400 16px 'EL-${f.id}'`),
      document.fonts.load(`700 16px 'EL-${f.id}'`)
    ])
  ).catch(() => undefined)
  await document.fonts.ready
  return fonts.map((f) => f.family)
}
