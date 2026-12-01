import { useEffect, useState } from 'react'
import { ListChecks, BookA, Type, Shapes, Palette, LayoutTemplate, Plus, Trash2 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger, Input } from '@/components/ui/primitives'
import { Button } from '@/components/ui/button'
import { BOOK_TYPE_LABEL, uid, type BookType } from '@/lib/model'
import { TextResourceManager } from './resources/TextResourceManager'
import { FontsManager } from './resources/FontsManager'
import { SvgManager } from './resources/SvgManager'

interface PaletteRes {
  id: string
  name: string
  colors: string[]
  builtin?: boolean
}

function PalettesManager() {
  const [items, setItems] = useState<PaletteRes[]>([])
  useEffect(() => {
    window.api.resources.readJson<PaletteRes[]>('palettes.json').then((p) => setItems(Array.isArray(p) ? p : []))
  }, [])
  const persist = async (next: PaletteRes[]) => {
    setItems(next)
    await window.api.resources.writeJson('palettes.json', next)
  }
  return (
    <div className="space-y-3">
      <Button onClick={() => persist([...items, { id: uid(), name: 'Nueva paleta', colors: ['#000000', '#555555', '#999999', '#dddddd'] }])}>
        <Plus /> Nueva paleta
      </Button>
      <div className="grid grid-cols-2 gap-3">
        {items.map((p) => (
          <div key={p.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
            <Input className="h-8 w-44" value={p.name} onChange={(e) => setItems(items.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x)))} onBlur={() => persist(items)} />
            <div className="flex gap-1.5">
              {p.colors.map((c, i) => (
                <input key={i} type="color" value={c} className="h-8 w-8 cursor-pointer rounded border" onChange={(e) => persist(items.map((x) => (x.id === p.id ? { ...x, colors: x.colors.map((y, j) => (j === i ? e.target.value : y)) } : x)))} aria-label={`Color ${i + 1}`} />
              ))}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              className="ml-auto"
              aria-label="Eliminar paleta"
              onClick={async () => {
                if (p.builtin) await window.api.resources.markRemoved('palettes.json', p.id)
                await persist(items.filter((x) => x.id !== p.id))
              }}
            >
              <Trash2 className="text-destructive" />
            </Button>
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Las paletas se aplican en el paso «Formato» del editor. Recuerda que el interior a color encarece la impresión en KDP.</p>
    </div>
  )
}

function TemplatesManager() {
  const [items, setItems] = useState<{ id: string; name: string; description?: string; bookTypes?: BookType[]; builtin?: boolean; format?: any }[]>([])
  useEffect(() => {
    window.api.resources.readJson<any[]>('templates.json').then((t) => setItems(Array.isArray(t) ? t : []))
  }, [])
  const persist = async (next: any[]) => {
    setItems(next)
    await window.api.resources.writeJson('templates.json', next)
  }
  const own = items.filter((t) => !t.builtin)
  const builtin = items.filter((t) => t.builtin)
  return (
    <div className="space-y-5">
      <p className="text-xs text-muted-foreground">
        Las plantillas se eligen con vista previa en el paso «Formato» del editor («Elegir plantilla»). Aquí puedes renombrar las tuyas o quitar las que no uses.
      </p>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">Tus plantillas</h3>
        {own.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Aún no hay plantillas propias. Créalas desde el paso «Formato» con «Guardar».</p>}
        {own.map((t) => (
          <div key={t.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
            <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
            <Input className="h-8 max-w-sm" value={t.name} onChange={(e) => setItems(items.map((x) => (x.id === t.id ? { ...x, name: e.target.value } : x)))} onBlur={() => persist(items)} />
            <Button variant="ghost" size="icon-sm" className="ml-auto" aria-label="Eliminar plantilla" onClick={() => persist(items.filter((x) => x.id !== t.id))}>
              <Trash2 className="text-destructive" />
            </Button>
          </div>
        ))}
      </section>
      <section className="space-y-2">
        <h3 className="text-sm font-semibold">
          Plantillas NiteBooks <span className="font-normal text-muted-foreground">({builtin.length})</span>
        </h3>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-2">
          {builtin.map((t) => (
            <div key={t.id} className="flex items-center gap-3 rounded-xl border bg-card p-3" data-testid="builtin-template">
              <div className="flex shrink-0 overflow-hidden rounded">
                {(t.format?.palette ?? []).slice(0, 4).map((c: string, i: number) => (
                  <span key={i} className="h-6 w-3" style={{ background: c }} />
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">{t.name}</div>
                <div className="truncate text-[11px] text-muted-foreground">{(t.bookTypes ?? []).map((b) => BOOK_TYPE_LABEL[b]).join(' · ')}</div>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Quitar ${t.name}`}
                onClick={async () => {
                  await window.api.resources.markRemoved('templates.json', t.id)
                  await persist(items.filter((x) => x.id !== t.id))
                }}
              >
                <Trash2 className="text-muted-foreground" />
              </Button>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

export default function ResourcesPage() {
  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-10 py-9">
      <header>
        <h1 className="text-[28px] font-semibold tracking-tight">Recursos</h1>
        <p className="mt-1 text-sm text-muted-foreground">Tu biblioteca de palabras, pistas, fuentes, dibujos, paletas y plantillas. Todo se guarda en la carpeta de la biblioteca.</p>
      </header>
      <Tabs defaultValue="wordlists">
        <TabsList className="h-10">
          <TabsTrigger value="wordlists" data-testid="tab-wordlists">
            <ListChecks /> Listas de palabras
          </TabsTrigger>
          <TabsTrigger value="clues" data-testid="tab-clues">
            <BookA /> Pistas
          </TabsTrigger>
          <TabsTrigger value="fonts" data-testid="tab-fonts">
            <Type /> Fuentes
          </TabsTrigger>
          <TabsTrigger value="svg">
            <Shapes /> SVG
          </TabsTrigger>
          <TabsTrigger value="palettes">
            <Palette /> Paletas
          </TabsTrigger>
          <TabsTrigger value="templates">
            <LayoutTemplate /> Plantillas
          </TabsTrigger>
        </TabsList>
        <TabsContent value="wordlists">
          <TextResourceManager kind="wordlists" />
        </TabsContent>
        <TabsContent value="clues">
          <TextResourceManager kind="clues" />
        </TabsContent>
        <TabsContent value="fonts">
          <FontsManager />
        </TabsContent>
        <TabsContent value="svg">
          <SvgManager />
        </TabsContent>
        <TabsContent value="palettes">
          <PalettesManager />
        </TabsContent>
        <TabsContent value="templates">
          <TemplatesManager />
        </TabsContent>
      </Tabs>
    </div>
  )
}
