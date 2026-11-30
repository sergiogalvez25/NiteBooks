import { Input, Textarea } from '@/components/ui/primitives'
import { Field } from '@/components/ui/primitives'
import { registerKind, type KindFormProps } from './registry'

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

registerKind('title_page', { Form: TitleForm })
registerKind('copyright', { Form: CopyrightForm })
registerKind('instructions', { Form: InstructionsForm })
registerKind('belongs_to', { Form: BelongsForm })
registerKind('blank', { Form: NoParams })
registerKind('coloring_back', { Form: NoParams })
registerKind('solutions', { Form: SolutionsInfo })
