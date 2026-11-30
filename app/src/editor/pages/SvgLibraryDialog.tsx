import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/primitives'
import { resAssetUrl } from '@/render/assets'

export interface SvgAssetInfo {
  id: string
  file: string
  name: string
  category?: string
  license: string
  commercialUse: boolean
  differences?: boolean
}

export function useSvgAssets() {
  const [assets, setAssets] = useState<SvgAssetInfo[]>([])
  useEffect(() => {
    window.api.resources.readJson<SvgAssetInfo[]>('svg-assets/assets.json').then((a) => setAssets(Array.isArray(a) ? a : []))
  }, [])
  return assets
}

export function SvgLibraryDialog({ open, onOpenChange, onPick }: { open: boolean; onOpenChange: (o: boolean) => void; onPick: (a: SvgAssetInfo) => void }) {
  const assets = useSvgAssets().filter((a) => a.commercialUse)
  const [q, setQ] = useState('')
  const list = assets.filter((a) => !q || a.name.toLowerCase().includes(q.toLowerCase()) || a.category?.toLowerCase().includes(q.toLowerCase()))
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Añadir SVG de la biblioteca</DialogTitle>
          <DialogDescription>Solo se muestran los recursos con licencia para uso comercial. Gestiónalos en Recursos.</DialogDescription>
        </DialogHeader>
        <Input placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="grid max-h-[55vh] grid-cols-6 gap-2 overflow-y-auto">
          {list.map((a) => (
            <button
              key={a.id}
              onClick={() => {
                onPick(a)
                onOpenChange(false)
              }}
              className="flex flex-col items-center gap-1 rounded-lg border p-2 transition-colors hover:border-primary hover:bg-primary/5"
            >
              <img src={resAssetUrl(`svg-assets/${a.file}`)} alt="" className="h-16 w-16 rounded bg-white object-contain p-1" />
              <span className="w-full truncate text-center text-[11px]">{a.name}</span>
            </button>
          ))}
          {list.length === 0 && <p className="col-span-6 py-10 text-center text-sm text-muted-foreground">No hay recursos SVG.</p>}
        </div>
      </DialogContent>
    </Dialog>
  )
}
