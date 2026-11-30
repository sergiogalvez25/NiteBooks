import { useEffect, useMemo, useState } from 'react'
import { Plus, Upload, Download, Trash2, Save, Search, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import type { TextResourceKind } from '@/shared/api'
import { invalidateTextResource, parseLines, useTextResources } from '@/lib/resources'
import { Button } from '@/components/ui/button'
import { Input, Label, Textarea } from '@/components/ui/primitives'
import { ConfirmDialog } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

const COPY = {
  wordlists: {
    noun: 'lista',
    help: 'Una palabra por línea. Se usan en las sopas de letras (y como base de otros pasatiempos).',
    placeholder: 'perro\ngato\nconejo',
    importHint: 'txt o csv (primera columna)'
  },
  clues: {
    noun: 'diccionario',
    help: 'Una entrada por línea con el formato «palabra;pista». Para autodefinidos, usa pistas cortas (menos de 25 caracteres).',
    placeholder: 'sol;Astro rey\nmar;Gran masa de agua salada',
    importHint: 'txt o csv (palabra;pista)'
  }
} as const

function splitHeader(content: string): { name: string; body: string } {
  const lines = content.split(/\r?\n/)
  const m = lines[0]?.match(/^#\s*nombre:\s*(.+)$/i)
  if (m) return { name: m[1].trim(), body: lines.slice(1).join('\n').replace(/\n+$/, '') }
  return { name: '', body: content.replace(/\n+$/, '') }
}

export function TextResourceManager({ kind }: { kind: TextResourceKind }) {
  const copy = COPY[kind]
  const { items, refresh } = useTextResources(kind)
  const [selected, setSelected] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [body, setBody] = useState('')
  const [dirty, setDirty] = useState(false)
  const [q, setQ] = useState('')
  const [confirmDel, setConfirmDel] = useState(false)

  useEffect(() => {
    if (!selected && items.length) setSelected(items[0].id)
  }, [items, selected])

  useEffect(() => {
    if (!selected) return
    window.api.resources.readText(kind, selected).then((t) => {
      const h = splitHeader(t)
      setName(h.name || items.find((i) => i.id === selected)?.name || selected)
      setBody(h.body)
      setDirty(false)
    })
  }, [selected, kind]) // eslint-disable-line react-hooks/exhaustive-deps

  const lines = useMemo(() => parseLines(body), [body])
  const invalid = kind === 'clues' ? lines.filter((l) => !/^[^;]+;.+$/.test(l)) : []
  const filtered = items.filter((i) => !q || i.name.toLowerCase().includes(q.toLowerCase()))

  const save = async () => {
    if (!selected) return
    await window.api.resources.writeText(kind, selected, `# nombre: ${name.trim() || selected}\n${body.trim()}\n`)
    invalidateTextResource(kind, selected)
    await refresh()
    setDirty(false)
    toast.success('Guardado')
  }

  const create = async () => {
    const base = `nueva-${copy.noun}`
    let id = base
    let i = 2
    while (items.some((x) => x.id === id)) id = `${base}-${i++}`
    const real = await window.api.resources.writeText(kind, id, `# nombre: Nueva ${copy.noun}\n`)
    await refresh()
    setSelected(real)
  }

  const importFile = async () => {
    const files = await window.api.dialog.openFile({ title: 'Importar', filters: [{ name: 'Texto', extensions: ['txt', 'csv'] }], multi: true })
    for (const f of files) {
      const id = await window.api.resources.importText(kind, f)
      setSelected(id)
    }
    if (files.length) {
      await refresh()
      toast.success(`${files.length} archivo(s) importado(s)`)
    }
  }

  const exportFile = async () => {
    if (!selected) return
    const dest = await window.api.dialog.saveFile({ title: 'Exportar', defaultPath: `${selected}.txt`, filters: [{ name: 'Texto', extensions: ['txt'] }] })
    if (dest) {
      await window.api.resources.exportText(kind, selected, dest)
      toast.success('Exportado')
    }
  }

  return (
    <div className="grid h-[calc(100vh-220px)] min-h-[480px] grid-cols-[280px_1fr] overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex min-h-0 flex-col border-r bg-muted/20">
        <div className="space-y-2 border-b p-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input className="h-8 pl-8" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="flex gap-1.5">
            <Button size="sm" className="flex-1" onClick={create} data-testid={`res-new-${kind}`}>
              <Plus /> Nueva
            </Button>
            <Button size="sm" variant="outline" className="flex-1" onClick={importFile} title={copy.importHint}>
              <Upload /> Importar
            </Button>
          </div>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto p-1.5" data-testid={`res-list-${kind}`}>
          {filtered.map((i) => (
            <li key={i.id}>
              <button
                onClick={() => setSelected(i.id)}
                className={cn('flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-sm', selected === i.id ? 'bg-primary/10 text-primary' : 'hover:bg-accent')}
              >
                <span className="truncate font-medium">{i.name}</span>
                <span className="ml-2 shrink-0 text-xs tabular-nums text-muted-foreground">{i.count}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      {selected ? (
        <div className="flex min-h-0 flex-col p-5">
          <div className="flex items-end gap-3">
            <div className="flex-1 space-y-1.5">
              <Label>Nombre</Label>
              <Input
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setDirty(true)
                }}
                data-testid="res-name"
              />
            </div>
            <Button variant="outline" onClick={exportFile}>
              <Download /> Exportar
            </Button>
            <Button variant="ghost" onClick={() => setConfirmDel(true)} aria-label="Eliminar">
              <Trash2 className="text-destructive" />
            </Button>
            <Button onClick={save} disabled={!dirty} data-testid="res-save">
              <Save /> Guardar
            </Button>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">{copy.help}</p>
          <Textarea
            className="mt-2 min-h-0 flex-1 resize-none font-mono text-[13px]"
            value={body}
            placeholder={copy.placeholder}
            onChange={(e) => {
              setBody(e.target.value)
              setDirty(true)
            }}
            data-testid="res-body"
          />
          <div className="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="tabular-nums">{lines.length} entradas</span>
            {invalid.length > 0 && (
              <span className="flex items-center gap-1 text-warning">
                <AlertTriangle className="h-3.5 w-3.5" /> {invalid.length} línea(s) sin «;»: se ignorarán
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center text-sm text-muted-foreground">Crea o importa una {copy.noun}.</div>
      )}
      <ConfirmDialog
        open={confirmDel}
        onOpenChange={setConfirmDel}
        title={`¿Eliminar «${name}»?`}
        description="Los libros ya generados no cambian, pero no podrás volver a usarla."
        confirmLabel="Eliminar"
        destructive
        onConfirm={async () => {
          if (!selected) return
          await window.api.resources.deleteText(kind, selected)
          invalidateTextResource(kind, selected)
          setSelected(null)
          await refresh()
        }}
      />
    </div>
  )
}
