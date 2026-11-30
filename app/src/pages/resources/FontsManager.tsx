import { useState } from 'react'
import { Upload, Trash2, ExternalLink, ShieldCheck, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { useFonts, fontFamily, type FontInfo } from '@/render/fonts'
import { backendPost } from '@/lib/backendClient'
import { Button } from '@/components/ui/button'
import { Badge, Checkbox, Input, Label, Switch } from '@/components/ui/primitives'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, ConfirmDialog } from '@/components/ui/dialog'

interface Inspect {
  family: string
  licenseDescription: string
  licenseUrl: string
  embeddable: boolean
  metrics: FontInfo['metrics']
}

const SAMPLE = 'Aa Bb Ññ Gg 123 — el veloz murciélago'

export function FontsManager() {
  const { fonts, save } = useFonts()
  const [pending, setPending] = useState<{ src: string; info: Inspect } | null>(null)
  const [form, setForm] = useState({ family: '', license: '', url: '', commercialUse: false, handwriting: false })
  const [del, setDel] = useState<FontInfo | null>(null)

  const pick = async () => {
    const f = await window.api.dialog.openFile({ title: 'Importar fuente', filters: [{ name: 'Fuentes', extensions: ['ttf', 'otf'] }] })
    if (!f[0]) return
    try {
      const info = await backendPost<Inspect>('/fonts/inspect', { path: f[0] })
      setPending({ src: f[0], info })
      setForm({ family: info.family, license: info.licenseDescription.slice(0, 120), url: info.licenseUrl, commercialUse: false, handwriting: false })
    } catch (e: any) {
      toast.error('No se pudo leer la fuente', { description: e?.message })
    }
  }

  const confirmImport = async () => {
    if (!pending) return
    const file = await window.api.resources.importFile('fonts', pending.src)
    const id = file.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-')
    const entry: FontInfo = {
      id,
      family: form.family || id,
      file,
      license: form.license || 'Sin especificar',
      url: form.url,
      commercialUse: form.commercialUse && pending.info.embeddable,
      handwriting: form.handwriting,
      category: form.handwriting ? 'handwriting' : 'custom',
      metrics: pending.info.metrics
    }
    await save([...fonts.filter((x) => x.id !== id), entry])
    setPending(null)
    toast.success('Fuente importada')
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-6 rounded-xl border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          Solo las fuentes marcadas como <b>aptas para uso comercial</b> aparecen en los selectores y se incrustan en los PDF. Comprueba la licencia de cada fuente
          (por ejemplo, SIL OFL) antes de marcarla. Las que prohíben la incrustación no se pueden activar.
        </p>
        <Button onClick={pick} data-testid="font-import">
          <Upload /> Importar fuente
        </Button>
      </div>
      <div className="overflow-hidden rounded-xl border bg-card">
        <table className="w-full text-sm" data-testid="fonts-table">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5">Fuente</th>
              <th className="px-4 py-2.5">Vista previa</th>
              <th className="px-4 py-2.5">Licencia</th>
              <th className="px-4 py-2.5">Uso comercial</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody className="divide-y">
            {fonts.map((f) => (
              <tr key={f.id}>
                <td className="px-4 py-3">
                  <div className="font-medium">{f.family}</div>
                  <div className="flex gap-1 pt-1">
                    {f.handwriting && <Badge variant="secondary">Caligrafía</Badge>}
                    {f.builtin && <Badge variant="outline">Incluida</Badge>}
                  </div>
                </td>
                <td className="px-4 py-3 text-[17px]" style={{ fontFamily: fontFamily(f.id) }}>
                  {SAMPLE}
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">
                  <div>{f.license}</div>
                  {f.url && (
                    <a className="inline-flex items-center gap-1 text-primary hover:underline" href={f.url} target="_blank" rel="noreferrer">
                      Origen <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={f.commercialUse}
                      disabled={f.builtin}
                      onCheckedChange={(v) => void save(fonts.map((x) => (x.id === f.id ? { ...x, commercialUse: v } : x)))}
                      aria-label={`Uso comercial de ${f.family}`}
                    />
                    {f.commercialUse ? <ShieldCheck className="h-4 w-4 text-success" /> : <ShieldAlert className="h-4 w-4 text-warning" />}
                  </div>
                </td>
                <td className="px-2">
                  {!f.builtin && (
                    <Button variant="ghost" size="icon-sm" onClick={() => setDel(f)} aria-label={`Eliminar ${f.family}`}>
                      <Trash2 className="text-destructive" />
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Importar fuente</DialogTitle>
            <DialogDescription>Registra la licencia. Sin licencia comercial, la fuente no se podrá usar en los libros.</DialogDescription>
          </DialogHeader>
          {pending && !pending.info.embeddable && (
            <div className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">La licencia interna de esta fuente prohíbe incrustarla en PDF: no se podrá usar en libros.</div>
          )}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Nombre</Label>
              <Input value={form.family} onChange={(e) => setForm({ ...form, family: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label>Licencia</Label>
              <Input value={form.license} onChange={(e) => setForm({ ...form, license: e.target.value })} placeholder="Por ejemplo: SIL Open Font License 1.1" />
            </div>
            <div className="space-y-1.5">
              <Label>URL de la licencia u origen</Label>
              <Input value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={form.handwriting} onCheckedChange={(v) => setForm({ ...form, handwriting: v === true })} /> Fuente para caligrafía
            </label>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={form.commercialUse} disabled={!pending?.info.embeddable} onCheckedChange={(v) => setForm({ ...form, commercialUse: v === true })} /> He comprobado que la
              licencia permite el uso comercial
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)}>
              Cancelar
            </Button>
            <Button onClick={confirmImport}>Importar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!del}
        onOpenChange={(o) => !o && setDel(null)}
        title={`¿Eliminar ${del?.family}?`}
        description="Los libros que la usen pasarán a la fuente por defecto."
        destructive
        confirmLabel="Eliminar"
        onConfirm={async () => {
          if (!del) return
          await window.api.resources.deleteFile('fonts', del.file)
          await save(fonts.filter((x) => x.id !== del.id))
          setDel(null)
        }}
      />
    </div>
  )
}
