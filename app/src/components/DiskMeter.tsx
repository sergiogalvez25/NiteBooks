import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { HardDrive } from 'lucide-react'
import type { DiskUsage } from '@/shared/api'
import { DISK_CHANGED, formatBytes } from '@/publications/shared'

const PARTS: { key: keyof DiskUsage['parts']; label: string; color: string }[] = [
  { key: 'exports', label: 'Exportados', color: '#2563eb' },
  { key: 'pinterest', label: 'Pinterest', color: '#e60023' },
  { key: 'books', label: 'Libros', color: '#16a34a' },
  { key: 'trash', label: 'Papelera', color: '#f59e0b' },
  { key: 'other', label: 'Otros', color: '#94a3b8' }
]

/** Size of the NiteBooks folder (Documentos › NiteBooks) by part, in the sidebar. */
export function DiskMeter() {
  const [u, setU] = useState<DiskUsage | null>(null)
  const { pathname } = useLocation()
  const refresh = useCallback(() => void window.api.library.diskUsage().then(setU).catch(() => {}), [])
  useEffect(refresh, [refresh, pathname])
  useEffect(() => {
    window.addEventListener(DISK_CHANGED, refresh)
    window.addEventListener('focus', refresh)
    return () => {
      window.removeEventListener(DISK_CHANGED, refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [refresh])
  if (!u) return null
  const detail = PARTS.filter((p) => u.parts[p.key] > 0)
    .map((p) => `${p.label}: ${formatBytes(u.parts[p.key])}`)
    .join('\n')
  return (
    <button
      onClick={() => void window.api.library.openFolder()}
      className="w-full space-y-1.5 rounded-lg px-1 py-1 text-left text-[11px] text-muted-foreground hover:bg-background/60"
      title={`${u.root}\n\n${detail}${u.disk ? `\n\nEspacio libre en el disco: ${formatBytes(u.disk.free)}` : ''}\n\nPulsa para abrir la carpeta`}
      data-testid="disk-meter"
    >
      <div className="flex items-center gap-1.5">
        <HardDrive className="h-3.5 w-3.5" />
        <span className="flex-1">Carpeta NiteBooks</span>
        <b className="tabular-nums text-foreground" data-testid="disk-total">
          {formatBytes(u.total)}
        </b>
      </div>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-muted">
        {PARTS.map((p) => (u.total ? <span key={p.key} style={{ width: `${(u.parts[p.key] / u.total) * 100}%`, background: p.color }} /> : null))}
      </div>
      {u.disk && <div className="tabular-nums">{formatBytes(u.disk.free)} libres en el disco</div>}
    </button>
  )
}
