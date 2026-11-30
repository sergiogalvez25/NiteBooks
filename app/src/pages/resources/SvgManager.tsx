import { useEffect, useState } from 'react'
import { Upload, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Badge, Checkbox, Input, Label, Switch } from '@/components/ui/primitives'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { resAssetUrl } from '@/render/assets'
import type { SvgAssetInfo } from '@/editor/pages/SvgLibraryDialog'

export function SvgManager() {
  const [assets, setAssets] = useState<(SvgAssetInfo & { symmetric?: boolean; builtin?: boolean })[]>([])
  const [pending, setPending] = useState<string[] | null>(null)
  const [form, setForm] = useState({ license: '', commercialUse: false, differences: true, category: '' })

  useEffect(() => {
    window.api.resources.readJson<any[]>('svg-assets/assets.json').then((a) => setAssets(Array.isArray(a) ? a : []))
  }, [])
  const persist = async (next: typeof assets) => {
    setAssets(next)
    await window.api.resources.writeJson('svg-assets/assets.json', next)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-6 rounded-xl border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          Dibujos vectoriales para «encuentra las diferencias» y para decorar páginas. Para que funcionen bien en las diferencias, usa líneas negras y rellena el
          cuerpo con <code>currentColor</code>.
        </p>
        <Button
          onClick={async () => {
            const f = await window.api.dialog.openFile({ title: 'Importar SVG', filters: [{ name: 'SVG', extensions: ['svg'] }], multi: true })
            if (f.length) {
              setPending(f)
              setForm({ license: '', commercialUse: false, differences: true, category: 'importado' })
            }
          }}
        >
          <Upload /> Importar SVG
        </Button>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-3" data-testid="svg-grid">
        {assets.map((a) => (
          <div key={a.id} className="rounded-xl border bg-card p-3">
            <img src={resAssetUrl(`svg-assets/${a.file}`)} alt={a.name} className="mx-auto h-20 w-20 object-contain" />
            <Input
              className="mt-2 h-7 text-xs"
              value={a.name}
              onChange={(e) => setAssets(assets.map((x) => (x.id === a.id ? { ...x, name: e.target.value } : x)))}
              onBlur={() => void persist(assets)}
              aria-label="Nombre"
            />
            <div className="mt-2 space-y-1.5 text-xs">
              <label className="flex items-center justify-between">
                Uso comercial
                <Switch checked={a.commercialUse} disabled={a.builtin} onCheckedChange={(v) => void persist(assets.map((x) => (x.id === a.id ? { ...x, commercialUse: v } : x)))} />
              </label>
              <label className="flex items-center justify-between">
                Para diferencias
                <Switch checked={!!a.differences} onCheckedChange={(v) => void persist(assets.map((x) => (x.id === a.id ? { ...x, differences: v } : x)))} />
              </label>
              <label className="flex items-center justify-between">
                Simétrico
                <Switch checked={!!a.symmetric} onCheckedChange={(v) => void persist(assets.map((x) => (x.id === a.id ? { ...x, symmetric: v } : x)))} />
              </label>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <Badge variant="secondary" className="max-w-[110px] truncate" title={a.license}>
                {a.builtin ? 'Incluido' : a.category || 'Importado'}
              </Badge>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Eliminar ${a.name}`}
                onClick={async () => {
                  if (!a.builtin) await window.api.resources.deleteFile('svg-assets', a.file)
                  else await window.api.resources.markRemoved('svg-assets/assets.json', a.id)
                  await persist(assets.filter((x) => x.id !== a.id))
                }}
              >
                <Trash2 className="h-3.5 w-3.5 text-destructive" />
              </Button>
            </div>
          </div>
        ))}
      </div>
      <Dialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Importar {pending?.length} SVG</DialogTitle>
            <DialogDescription>Indica la licencia. Solo los recursos con uso comercial permitido se pueden usar en los libros.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Licencia y origen</Label>
              <Input value={form.license} onChange={(e) => setForm({ ...form, license: e.target.value })} placeholder="Por ejemplo: dibujo propio, CC0…" />
            </div>
            <div className="space-y-1.5">
              <Label>Categoría</Label>
              <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={form.differences} onCheckedChange={(v) => setForm({ ...form, differences: v === true })} /> Usar en «encuentra las diferencias»
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={form.commercialUse} onCheckedChange={(v) => setForm({ ...form, commercialUse: v === true })} /> La licencia permite el uso comercial
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button
              onClick={async () => {
                const added = []
                for (const src of pending ?? []) {
                  const file = await window.api.resources.importFile('svg-assets', src)
                  const id = file.replace(/\.svg$/i, '')
                  added.push({ id, file, name: id.replace(/[_-]+/g, ' '), category: form.category, license: form.license || 'Sin especificar', commercialUse: form.commercialUse, differences: form.differences, symmetric: false })
                }
                await persist([...assets, ...added])
                setPending(null)
                toast.success(`${added.length} SVG importado(s)`)
              }}
            >
              Importar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
