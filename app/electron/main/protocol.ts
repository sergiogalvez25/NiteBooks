import { protocol, net } from 'electron'
import { pathToFileURL } from 'node:url'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { getSettings } from './settings'
import { safeJoin } from './library'

/**
 * estudio://res/<path>          → <library>/resources/<path>
 * estudio://book/<id>/<path>    → <library>/books/<id>/<path>
 * estudio://export/<path>       → <library>/Exportados/<path> (sales images for Publicaciones)
 */
export function registerAssetProtocol(): void {
  protocol.handle('estudio', async (req) => {
    try {
      const url = new URL(req.url)
      const lib = getSettings().libraryDir
      const rel = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      let file: string
      if (url.hostname === 'res') file = safeJoin(join(lib, 'resources'), rel)
      else if (url.hostname === 'book') file = safeJoin(join(lib, 'books'), rel)
      else if (url.hostname === 'export') file = safeJoin(join(lib, 'Exportados'), rel)
      else return new Response('not found', { status: 404 })
      if (!existsSync(file)) return new Response('not found', { status: 404 })
      const res = await net.fetch(pathToFileURL(file).toString())
      const headers = new Headers(res.headers)
      headers.set('Access-Control-Allow-Origin', '*')
      headers.set('Cache-Control', 'no-cache')
      if (file.endsWith('.svg')) headers.set('Content-Type', 'image/svg+xml')
      if (file.toLowerCase().endsWith('.png')) headers.set('Content-Type', 'image/png')
      return new Response(res.body, { status: res.status, headers })
    } catch (e) {
      return new Response(String(e), { status: 400 })
    }
  })
}
