import { useEffect, useState } from 'react'

/** Tracks async asset loads so the print page can wait until everything is ready. */
let pending = 0
const waiters: (() => void)[] = []

export function beginLoad(): () => void {
  pending++
  let done = false
  return () => {
    if (done) return
    done = true
    pending--
    if (pending === 0) waiters.splice(0).forEach((w) => w())
  }
}

export function whenAssetsSettled(): Promise<void> {
  if (pending === 0) return Promise.resolve()
  return new Promise((r) => waiters.push(r))
}

export interface ParsedSvg {
  viewBox: [number, number, number, number]
  inner: string
}

const svgCache = new Map<string, ParsedSvg | null>()
const svgInflight = new Map<string, Promise<ParsedSvg | null>>()

export function parseSvg(text: string): ParsedSvg | null {
  const doc = new DOMParser().parseFromString(text, 'image/svg+xml')
  const svg = doc.documentElement
  if (!svg || svg.nodeName.toLowerCase() !== 'svg') return null
  // Strip scripts and event handlers: assets are data, never code.
  svg.querySelectorAll('script, foreignObject').forEach((n) => n.remove())
  svg.querySelectorAll('*').forEach((el) => {
    for (const a of Array.from(el.attributes)) if (a.name.toLowerCase().startsWith('on')) el.removeAttribute(a.name)
  })
  let vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number)
  if (vb.length !== 4 || vb.some((n) => Number.isNaN(n))) {
    const w = parseFloat(svg.getAttribute('width') || '100')
    const h = parseFloat(svg.getAttribute('height') || '100')
    vb = [0, 0, w, h]
  }
  return { viewBox: vb as ParsedSvg['viewBox'], inner: svg.innerHTML }
}

export function loadSvg(url: string): Promise<ParsedSvg | null> {
  if (svgCache.has(url)) return Promise.resolve(svgCache.get(url)!)
  if (svgInflight.has(url)) return svgInflight.get(url)!
  const end = beginLoad()
  const p = fetch(url)
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((t) => parseSvg(t))
    .catch(() => null)
    .then((v) => {
      svgCache.set(url, v)
      svgInflight.delete(url)
      end()
      return v
    })
  svgInflight.set(url, p)
  return p
}

export function invalidateSvg(url: string) {
  svgCache.delete(url)
}

/** React hook: parsed SVG (inline-able) from a URL. */
export function useSvg(url: string | null | undefined): ParsedSvg | null | undefined {
  const [v, setV] = useState<ParsedSvg | null | undefined>(() => (url && svgCache.has(url) ? svgCache.get(url) : undefined))
  useEffect(() => {
    if (!url) return
    let alive = true
    if (svgCache.has(url)) setV(svgCache.get(url))
    else loadSvg(url).then((r) => alive && setV(r))
    return () => {
      alive = false
    }
  }, [url])
  return url ? v : null
}

/** Track a raster <image> load for print readiness. */
export function trackImage(url: string): Promise<{ w: number; h: number } | null> {
  const end = beginLoad()
  return new Promise((resolve) => {
    const img = new Image()
    img.onload = () => {
      end()
      resolve({ w: img.naturalWidth, h: img.naturalHeight })
    }
    img.onerror = () => {
      end()
      resolve(null)
    }
    img.src = url
  })
}

export function bookAssetUrl(bookId: string, rel: string): string {
  return `estudio://book/${bookId}/${rel.split('/').map(encodeURIComponent).join('/')}`
}

export function resAssetUrl(rel: string): string {
  return `estudio://res/${rel.split('/').map(encodeURIComponent).join('/')}`
}
