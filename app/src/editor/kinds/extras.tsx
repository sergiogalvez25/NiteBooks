import { Input, Textarea } from '@/components/ui/primitives'
import { Field } from '@/components/ui/primitives'
import { registerKind, type KindFormProps } from './registry'
import { useState } from 'react'
import { ImagePlus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useEditor } from '@/store/editor'
import { computeContainsAI } from '@/lib/model'
import { bookAssetUrl, trackImage } from '@/render/assets'
import { Segmented } from '../ui'

function TitleForm({ page, book, setParams }: KindFormProps) {
  const m = book.metadata.kdp
  return (
    <div className="space-y-3">
      <Field label="Título" hint="Vacío = el título de la ficha del libro.">
        <Input value={page.params.title ?? ''} placeholder={m.title} onChange={(e) => setParams({ title: e.target.value })} />
      </Field>
      <Field label="Subtítulo">
        <Input value={page.params.subtitle ?? ''} placeholder={m.subtitle} onChange={(e) => setParams({ subtitle: e.target.value })} />
      </Field>
      <Field label="Autor">
        <Input value={page.params.author ?? ''} placeholder={m.author} onChange={(e) => setParams({ author: e.target.value })} />
      </Field>
    </div>
  )
}

function CopyrightForm({ page, setParams }: KindFormProps) {
  return (
    <Field label="Texto" hint="Puedes usar {year}, {author} y {title}. Si el libro contiene IA se añade una nota automáticamente.">
      <Textarea rows={10} value={page.params.text ?? ''} onChange={(e) => setParams({ text: e.target.value })} />
    </Field>
  )
}

function InstructionsForm({ page, setParams }: KindFormProps) {
  return (
    <div className="space-y-3">
      <Field label="Título">
        <Input value={page.params.title ?? ''} onChange={(e) => setParams({ title: e.target.value })} />
      </Field>
      <Field label="Texto">
        <Textarea rows={12} value={page.params.text ?? ''} onChange={(e) => setParams({ text: e.target.value })} />
      </Field>
    </div>
  )
}

function BelongsForm({ page, setParams }: KindFormProps) {
  return (
    <Field label="Texto">
      <Input value={page.params.text ?? ''} onChange={(e) => setParams({ text: e.target.value })} />
    </Field>
  )
}

function NoParams() {
  return <p className="text-sm text-muted-foreground">Esta página no tiene parámetros.</p>
}

function SolutionsInfo() {
  return (
    <p className="text-sm leading-relaxed text-muted-foreground">
      Las soluciones se generan automáticamente a partir de los pasatiempos, con la misma numeración. Cambia cuántas caben por página en el paso 1.
    </p>
  )
}

function CoverForm({ page, book, setParams }: KindFormProps) {
  const p = page.params
  const [busy, setBusy] = useState(false)
  const useFile = async (rel: string) => {
    setBusy(true)
    const size = await trackImage(bookAssetUrl(book.id, rel))
    setBusy(false)
    if (!size) return toast.error('No se pudo leer la imagen')
    setParams({ file: rel, naturalW: size.w, naturalH: size.h })
    const st = useEditor.getState()
    // the cover becomes "generated" once it has an image
    st.updatePage(page.id, (pg) => (pg.status === 'pending' ? { ...pg, status: 'generated' } : pg), { history: false })
    if (!st.book?.cover.file) st.updateBook((b) => ({ ...b, cover: { ...b.cover, file: rel } }))
  }
  const importCover = async () => {
    const f = await window.api.dialog.openFile({ title: 'Imagen de portada', filters: [{ name: 'Imágenes', extensions: ['png', 'jpg', 'jpeg', 'webp'] }] })
    if (f[0]) await useFile(await window.api.library.importAsset(book.id, f[0]))
  }
  const setAI = (v: boolean) => {
    setParams({ aiGenerated: v })
    setTimeout(() => {
      const st = useEditor.getState()
      const ai = computeContainsAI(st.book!)
      if (ai !== st.book!.containsAI) st.updateBook((b) => ({ ...b, containsAI: ai }))
    })
  }
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Button className="w-full" variant="outline" onClick={importCover} disabled={busy} data-testid="cover-import">
          <ImagePlus /> {p.file ? 'Cambiar imagen' : 'Importar imagen desde el ordenador'}
        </Button>
        {book.cover.file && book.cover.file !== p.file && (
          <Button className="w-full" variant="ghost" size="sm" onClick={() => useFile(book.cover.file!)}>
            Usar la portada de la ficha del libro
          </Button>
        )}
        {p.file && (
          <p className="text-xs text-muted-foreground">
            {p.naturalW} × {p.naturalH} px
          </p>
        )}
      </div>
      <Field label="Colocación">
        <Segmented
          value={p.fit ?? 'page'}
          onChange={(v) => setParams({ fit: v })}
          options={[
            { value: 'page', label: 'Página completa' },
            { value: 'margins', label: 'Dentro de márgenes' }
          ]}
        />
      </Field>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        A página completa, la imagen llega hasta el borde: activa el sangrado en «Formato» y deja los textos lejos del borde. Detrás de la portada se añade una página en blanco
        para que el contenido siga empezando en página impar. En KDP la portada del libro impreso se sube aparte; esta página es útil sobre todo para los PDF imprimibles.
      </p>
      <div className="space-y-2 rounded-lg border p-3">
        <div className="text-sm font-medium">¿La portada está generada con IA? <span className="text-xs font-normal text-muted-foreground">(obligatorio)</span></div>
        <Segmented
          value={p.aiGenerated === true ? 'yes' : p.aiGenerated === false ? 'no' : ('' as any)}
          onChange={(v) => setAI(v === 'yes')}
          options={[
            { value: 'yes', label: 'Sí' },
            { value: 'no', label: 'No' }
          ]}
          testId="cover-ai"
        />
      </div>
    </div>
  )
}

registerKind('cover_image', { Form: CoverForm })
registerKind('title_page', { Form: TitleForm })
registerKind('copyright', { Form: CopyrightForm })
registerKind('instructions', { Form: InstructionsForm })
registerKind('belongs_to', { Form: BelongsForm })
registerKind('blank', { Form: NoParams })
registerKind('coloring_back', { Form: NoParams })
registerKind('solutions', { Form: SolutionsInfo })
