import { ArrowRight, Upload, ImageOff, Sparkles, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import { useEditor } from '@/store/editor'
import { useApp } from '@/store/app'
import { Button } from '@/components/ui/button'
import { Badge, Input, Label, Textarea, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/primitives'
import { Select } from '@/components/ui/select'
import { KDP_TRIMS, coverDimensions, inToPt, ptToIn } from '@/lib/kdpSpecs'
import { formatLength } from '@/lib/units'
import { bookAssetUrl } from '@/render/assets'
import type { BookMetadata } from '@/lib/model'
import { Panel, Segmented } from '../ui'
import { cn } from '@/lib/utils'

function Counter({ n, max }: { n: number; max: number }) {
  return <span className={cn('text-[11px] tabular-nums', n > max ? 'text-destructive' : 'text-muted-foreground')}>{n}/{max}</span>
}

export function MetadataStep({ onNext }: { onNext: () => void }) {
  const book = useEditor((s) => s.book)!
  const updateBook = useEditor((s) => s.updateBook)
  const units = useApp((s) => s.settings?.units ?? 'mm')
  const k = book.metadata.kdp
  const e = book.metadata.etsy
  const setK = (patch: Partial<BookMetadata['kdp']>) => updateBook((b) => ({ ...b, metadata: { ...b.metadata, kdp: { ...b.metadata.kdp, ...patch } } }))
  const setE = (patch: Partial<BookMetadata['etsy']>) => updateBook((b) => ({ ...b, metadata: { ...b.metadata, etsy: { ...b.metadata.etsy, ...patch } } }))
  const pages = book.pages.length
  const paper = k.inkType === 'color' ? 'color' : k.paperType
  const cover = coverDimensions(ptToIn(book.format.trimWidthPt), ptToIn(book.format.trimHeightPt), pages, paper)
  const trim = KDP_TRIMS.find((t) => t.id === book.format.trimId)?.label ?? `${formatLength(book.format.trimWidthPt, units)} × ${formatLength(book.format.trimHeightPt, units)}`
  const missing = [!k.title.trim() && 'título', !k.author.trim() && 'autor', !k.description.trim() && 'descripción'].filter(Boolean)

  const importCover = async () => {
    const f = await window.api.dialog.openFile({ title: 'Importar portada', filters: [{ name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] })
    if (!f[0]) return
    const rel = await window.api.library.importAsset(book.id, f[0])
    updateBook((b) => ({ ...b, cover: { ...b.cover, file: rel } }))
    toast.success('Portada importada')
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-[1100px] space-y-5 px-8 py-8">
        {book.containsAI && (
          <div className="flex gap-3 rounded-xl border border-warning/40 bg-warning/10 p-4 text-sm text-warning" data-testid="ai-reminder">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <div>
              <div className="font-semibold">Este libro contiene contenido generado con IA</div>
              Al publicarlo en KDP, decláralo en el apartado de contenido generado por IA. En Etsy, indícalo en la descripción.
            </div>
          </div>
        )}
        <Tabs defaultValue="kdp">
          <TabsList>
            <TabsTrigger value="kdp">Amazon KDP</TabsTrigger>
            <TabsTrigger value="etsy">Etsy / Gumroad</TabsTrigger>
            <TabsTrigger value="cover">Portada</TabsTrigger>
          </TabsList>

          <TabsContent value="kdp" className="space-y-5">
            <Panel title="Datos principales">
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 space-y-1.5">
                  <Label>Título</Label>
                  <Input value={k.title} onChange={(ev) => setK({ title: ev.target.value })} data-testid="meta-title" />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <Label>Subtítulo</Label>
                  <Input value={k.subtitle} onChange={(ev) => setK({ subtitle: ev.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Serie</Label>
                  <Input value={k.series} onChange={(ev) => setK({ series: ev.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Número de volumen</Label>
                  <Input value={k.volume} onChange={(ev) => setK({ volume: ev.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>Autor</Label>
                  <Input value={k.author} onChange={(ev) => setK({ author: ev.target.value })} data-testid="meta-author" />
                </div>
                <div className="space-y-1.5">
                  <Label>Idioma</Label>
                  <Select ariaLabel="Idioma" value={k.language} onValueChange={(v) => setK({ language: v })} options={['Español', 'Inglés', 'Catalán', 'Gallego', 'Euskera', 'Portugués', 'Francés', 'Italiano', 'Alemán'].map((l) => ({ value: l, label: l }))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Rango de edad (libros infantiles)</Label>
                  <Input value={k.ageRange} placeholder="Por ejemplo: 4-6 años" onChange={(ev) => setK({ ageRange: ev.target.value })} />
                </div>
                <div className="col-span-2 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label>Descripción</Label>
                    <Counter n={k.description.length} max={4000} />
                  </div>
                  <Textarea rows={6} value={k.description} onChange={(ev) => setK({ description: ev.target.value })} data-testid="meta-description" />
                </div>
              </div>
            </Panel>
            <Panel title="Palabras clave" description="KDP admite 7 palabras clave o frases cortas (hasta 50 caracteres cada una).">
              <div className="grid grid-cols-2 gap-2">
                {k.keywords.map((kw, i) => (
                  <div key={i} className="relative">
                    <Input value={kw} maxLength={50} placeholder={`Palabra clave ${i + 1}`} onChange={(ev) => setK({ keywords: k.keywords.map((x, j) => (j === i ? ev.target.value : x)) })} className="pr-12" />
                    <span className="absolute right-2 top-1/2 -translate-y-1/2">
                      <Counter n={kw.length} max={50} />
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 space-y-1.5">
                <Label>Categorías sugeridas</Label>
                <Textarea rows={2} value={k.categories} onChange={(ev) => setK({ categories: ev.target.value })} placeholder="Por ejemplo: Libros > Pasatiempos y juegos > Sopas de letras" />
              </div>
            </Panel>
            <Panel title="Impresión">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Tipo de papel</Label>
                  <Segmented value={k.paperType} onChange={(v) => setK({ paperType: v })} options={[{ value: 'white', label: 'Blanco' }, { value: 'cream', label: 'Crema' }]} />
                </div>
                <div className="space-y-1.5">
                  <Label>Tinta</Label>
                  <Segmented value={k.inkType} onChange={(v) => setK({ inkType: v })} options={[{ value: 'bw', label: 'Blanco y negro' }, { value: 'color', label: 'Color' }]} />
                </div>
                <div className="space-y-1.5">
                  <Label>Tamaño</Label>
                  <Input value={`${trim}${book.format.bleed ? ' · con sangrado' : ''}`} readOnly className="bg-muted" />
                </div>
                <div className="space-y-1.5">
                  <Label>Número de páginas</Label>
                  <Input value={String(pages)} readOnly className="bg-muted" />
                </div>
                <div className="space-y-1.5">
                  <Label>Contiene IA</Label>
                  <Input value={book.containsAI ? 'Sí (calculado)' : 'No (calculado)'} readOnly className="bg-muted" data-testid="meta-ai" />
                </div>
                <div className="space-y-1.5">
                  <Label>Notas de precio</Label>
                  <Input value={k.priceNotes} onChange={(ev) => setK({ priceNotes: ev.target.value })} placeholder="Por ejemplo: 7,99 € · regalías al 60 %" />
                </div>
              </div>
            </Panel>
          </TabsContent>

          <TabsContent value="etsy" className="space-y-5">
            <Panel title="Ficha para Etsy y Gumroad">
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label>Título</Label>
                    <Counter n={e.title.length} max={140} />
                  </div>
                  <Input value={e.title} onChange={(ev) => setE({ title: ev.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label>13 etiquetas (hasta 20 caracteres cada una)</Label>
                  <div className="grid grid-cols-3 gap-2">
                    {e.tags.map((t, i) => (
                      <Input key={i} value={t} maxLength={20} placeholder={`Etiqueta ${i + 1}`} onChange={(ev) => setE({ tags: e.tags.map((x, j) => (j === i ? ev.target.value : x)) })} />
                    ))}
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Descripción</Label>
                  <Textarea rows={8} value={e.description} onChange={(ev) => setE({ description: ev.target.value })} />
                </div>
              </div>
            </Panel>
          </TabsContent>

          <TabsContent value="cover" className="space-y-5">
            <div className="grid grid-cols-[280px_1fr] gap-5">
              <Panel title="Archivo de portada" description="Se diseña fuera de la app. Impórtala para usarla como miniatura y tenerla junto al libro.">
                <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-lg border bg-muted">
                  {book.cover.file ? <img src={bookAssetUrl(book.id, book.cover.file)} alt="Portada" className="h-full w-full object-contain" /> : <ImageOff className="h-10 w-10 text-muted-foreground/50" />}
                </div>
                <Button variant="outline" className="mt-3 w-full" onClick={importCover}>
                  <Upload /> {book.cover.file ? 'Cambiar portada' : 'Importar portada'}
                </Button>
              </Panel>
              <div className="space-y-5">
                <Panel title="Calculadora de lomo y portada" description="Lomo = páginas × grosor del papel. Portada total = sangrado + contraportada + lomo + portada + sangrado. Comprueba siempre las cifras con la calculadora oficial de KDP.">
                  <dl className="grid grid-cols-2 gap-3 text-sm" data-testid="cover-calc">
                    {[
                      ['Páginas', String(pages)],
                      ['Papel', paper === 'color' ? 'Color' : paper === 'cream' ? 'Crema' : 'Blanco'],
                      ['Ancho del lomo', `${cover.spineIn.toFixed(4)} in · ${formatLength(inToPt(cover.spineIn), 'mm', 2)}`],
                      ['Portada completa', `${cover.totalWidthIn.toFixed(3)} × ${cover.totalHeightIn.toFixed(3)} in`],
                      ['', `${formatLength(inToPt(cover.totalWidthIn), 'mm')} × ${formatLength(inToPt(cover.totalHeightIn), 'mm')}`]
                    ].map(([a, b], i) => (
                      <div key={i} className="rounded-lg bg-muted/60 px-3 py-2">
                        <dt className="text-[11px] text-muted-foreground">{a || ' '}</dt>
                        <dd className="font-medium tabular-nums">{b}</dd>
                      </div>
                    ))}
                  </dl>
                  {pages < 100 && <p className="mt-3 text-xs text-muted-foreground">Con menos de 100 páginas, KDP no permite texto en el lomo.</p>}
                </Panel>
                <Panel title="Notas de portada">
                  <Textarea rows={3} value={book.cover.notes} onChange={(ev) => updateBook((b) => ({ ...b, cover: { ...b.cover, notes: ev.target.value } }))} />
                </Panel>
                <div className="flex items-center gap-3 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
                  <Sparkles className="h-5 w-5 text-coloring" /> Generador de portadas <Badge variant="secondary">Próximamente</Badge>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="flex items-center justify-between rounded-xl border bg-card p-4">
          <div className="text-sm">
            {missing.length ? (
              <span className="flex items-center gap-2 text-warning">
                <AlertTriangle className="h-4 w-4" /> Falta: {missing.join(', ')}.
              </span>
            ) : (
              <span className="flex items-center gap-2 text-success">
                <CheckCircle2 className="h-4 w-4" /> Ficha completa.
              </span>
            )}
          </div>
          <Button
            size="lg"
            data-testid="meta-save"
            onClick={() => {
              updateBook((b) => ({ ...b, status: b.status === 'exported' ? 'exported' : 'complete' }))
              toast.success('Ficha guardada. El libro queda como «completo».')
              onNext()
            }}
          >
            Guardar ficha y continuar <ArrowRight />
          </Button>
        </div>
      </div>
    </div>
  )
}
