import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

const SHORTCUTS: [string[], string][] = [
  [['Ctrl', 'Z'], 'Deshacer (en la página actual)'],
  [['Ctrl', 'Y'], 'Rehacer'],
  [['Ctrl', 'Enter'], 'Confirmar página y pasar a la siguiente pendiente'],
  [['Supr'], 'Eliminar el elemento seleccionado'],
  [['←', '↑', '→', '↓'], 'Mover el elemento 1 pt'],
  [['Mayús', 'flechas'], 'Mover el elemento 10 pt'],
  [['Ctrl', 'G'], 'Generar o regenerar la página'],
  [['Re Pág', 'Av Pág'], 'Página anterior / siguiente'],
  [['Ctrl', '0'], 'Ajustar el zoom a la pantalla'],
  [['Ctrl', '+ / −'], 'Acercar / alejar'],
  [['Esc'], 'Deseleccionar'],
  [['?'], 'Mostrar esta ayuda']
]

export function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Atajos de teclado</DialogTitle>
          <DialogDescription>Funcionan en el paso «Páginas» cuando el foco no está en un campo de texto.</DialogDescription>
        </DialogHeader>
        <ul className="divide-y">
          {SHORTCUTS.map(([keys, label]) => (
            <li key={label} className="flex items-center justify-between py-2 text-sm">
              <span>{label}</span>
              <span className="flex gap-1">
                {keys.map((k) => (
                  <kbd key={k} className="kbd">
                    {k}
                  </kbd>
                ))}
              </span>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  )
}
