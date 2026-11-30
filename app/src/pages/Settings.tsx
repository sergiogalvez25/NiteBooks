import { useEffect, useState } from 'react'
import { FolderOpen, Sun, Moon, Monitor, Sparkles, RotateCw, Info } from 'lucide-react'
import { toast } from 'sonner'
import { useApp } from '@/store/app'
import { Button } from '@/components/ui/button'
import { Badge, Card, Input, Label } from '@/components/ui/primitives'
import { cn } from '@/lib/utils'
import { BackendDot } from '@/components/BackendStatus'

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card className="p-6">
      <div className="mb-5">
        <h2 className="text-base font-semibold">{title}</h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className="space-y-5">{children}</div>
    </Card>
  )
}

export default function SettingsPage() {
  const { settings, setSettings } = useApp()
  const [python, setPython] = useState(settings?.pythonPath ?? '')
  const [version, setVersion] = useState('')
  useEffect(() => {
    window.api.app.info().then((i) => setVersion(i.version))
  }, [])
  if (!settings) return null

  const pick = async () => {
    const dir = await window.api.dialog.selectFolder('Carpeta de la biblioteca')
    if (dir) {
      await setSettings({ libraryDir: dir })
      toast.success('Biblioteca cambiada', { description: dir })
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-10 py-9">
      <header>
        <h1 className="text-[28px] font-semibold tracking-tight">Ajustes</h1>
        <p className="mt-1 text-sm text-muted-foreground">Preferencias de la aplicación. Los cambios se guardan al momento.</p>
      </header>

      <Section title="Biblioteca" description="Carpeta donde se guardan los libros, sus imágenes, las exportaciones y tus recursos.">
        <div className="flex gap-2">
          <Input value={settings.libraryDir} readOnly aria-label="Carpeta de la biblioteca" />
          <Button variant="outline" onClick={pick}>
            <FolderOpen /> Cambiar
          </Button>
          <Button variant="ghost" onClick={() => window.api.library.openFolder()}>
            Abrir
          </Button>
        </div>
      </Section>

      <Section title="Apariencia">
        <div className="space-y-2">
          <Label>Tema</Label>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Tema">
            {(
              [
                ['light', 'Claro', Sun],
                ['dark', 'Oscuro', Moon],
                ['system', 'Sistema', Monitor]
              ] as const
            ).map(([v, l, I]) => (
              <button
                key={v}
                role="radio"
                aria-checked={settings.theme === v}
                onClick={() => setSettings({ theme: v })}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-lg border-2 px-3 py-2.5 text-sm font-medium transition-colors',
                  settings.theme === v ? 'border-primary bg-primary/5 text-primary' : 'border-border hover:bg-accent'
                )}
              >
                <I className="h-4 w-4" /> {l}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label>Unidades</Label>
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Unidades">
            {(
              [
                ['mm', 'Milímetros (mm)'],
                ['in', 'Pulgadas (in)']
              ] as const
            ).map(([v, l]) => (
              <button
                key={v}
                role="radio"
                aria-checked={settings.units === v}
                onClick={() => setSettings({ units: v })}
                className={cn(
                  'rounded-lg border-2 px-3 py-2.5 text-sm font-medium transition-colors',
                  settings.units === v ? 'border-primary bg-primary/5 text-primary' : 'border-border hover:bg-accent'
                )}
              >
                {l}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Internamente todo se guarda en puntos tipográficos (pt).</p>
        </div>
      </Section>

      <Section title="Motor de generación (Python)" description="Si lo dejas vacío, se usa el entorno de backend/.venv creado por «npm run setup».">
        <div className="flex gap-2">
          <Input placeholder="Ruta a python.exe (opcional)" value={python} onChange={(e) => setPython(e.target.value)} aria-label="Ruta de Python" />
          <Button
            variant="outline"
            onClick={async () => {
              const f = await window.api.dialog.openFile({ title: 'Seleccionar python.exe', filters: [{ name: 'Python', extensions: ['exe'] }] })
              if (f[0]) setPython(f[0])
            }}
          >
            Examinar
          </Button>
          <Button
            onClick={async () => {
              await setSettings({ pythonPath: python.trim() })
              toast.success('Ruta de Python guardada; reiniciando el motor…')
            }}
          >
            Guardar
          </Button>
        </div>
        <div className="flex items-center justify-between rounded-lg bg-muted/60 px-4 py-3">
          <BackendDot />
          <Button size="sm" variant="ghost" onClick={() => window.api.backend.restart()}>
            <RotateCw /> Reiniciar motor
          </Button>
        </div>
      </Section>

      <Section title="Inteligencia artificial" description="Generación de imágenes y sugerencias de palabras con IA.">
        <div className="flex items-start gap-4 rounded-lg border border-dashed p-4">
          <Sparkles className="mt-0.5 h-5 w-5 text-coloring" />
          <div className="flex-1">
            <div className="flex items-center gap-2 font-medium">
              Proveedor de IA <Badge variant="secondary">Próximamente</Badge>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Desactivado. Más adelante se podrá conectar un proveedor de imágenes de pago (por ejemplo, la API de Gemini). Mientras tanto, importa en Colorear las
              imágenes creadas fuera de la app y márcalas como generadas con IA.
            </p>
          </div>
        </div>
      </Section>

      <div className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5" /> Estudio de Libros {version}
      </div>
    </div>
  )
}
