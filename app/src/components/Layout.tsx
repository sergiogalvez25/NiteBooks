import { NavLink, Outlet } from 'react-router-dom'
import { LayoutGrid, Puzzle, PenLine, Palette, Library, Settings, Zap, Pin } from 'lucide-react'
import logo from '@/assets/logo.svg'
import { cn } from '@/lib/utils'
import { BackendBanner, BackendDot } from './BackendStatus'
import { DiskMeter } from './DiskMeter'

export const APP_NAME = 'NiteBooks'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true, accent: '' },
  { to: '/section/puzzles', label: 'Pasatiempos', icon: Puzzle, accent: 'text-puzzles' },
  { to: '/section/handwriting', label: 'Caligrafía', icon: PenLine, accent: 'text-handwriting' },
  { to: '/section/coloring', label: 'Colorear', icon: Palette, accent: 'text-coloring' },
  { to: '/fast', label: 'Fast Books', icon: Zap, accent: 'text-primary' },
  { to: '/publications', label: 'Publicaciones', icon: Pin, accent: 'text-[#e60023]' },
  { to: '/resources', label: 'Recursos', icon: Library, accent: '' },
  { to: '/settings', label: 'Ajustes', icon: Settings, accent: '' }
]

export function Layout() {
  return (
    <div className="flex h-full">
      <aside className="flex w-60 shrink-0 flex-col border-r bg-sidebar text-sidebar-foreground">
        <div className="flex items-center gap-2.5 px-5 pb-6 pt-6">
          <img src={logo} alt="" className="h-9 w-9 rounded-lg shadow-md" />
          <div>
            <div className="text-[15px] font-semibold leading-tight tracking-tight">{APP_NAME}</div>
            <div className="text-[11px] text-muted-foreground">KDP · Etsy · Gumroad</div>
          </div>
        </div>
        <nav className="flex flex-1 flex-col gap-0.5 px-3" aria-label="Navegación principal">
          {NAV.map((n) => (
            <div key={n.to}>
              {n.to === '/resources' && <div className="mx-2 my-3 h-px bg-border" />}
              <NavLink
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  cn(
                    'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                    isActive ? 'bg-background text-foreground shadow-sm ring-1 ring-border' : 'text-sidebar-foreground/75 hover:bg-background/60 hover:text-foreground'
                  )
                }
              >
                <n.icon className={cn('h-[18px] w-[18px]', n.accent)} />
                {n.label}
              </NavLink>
            </div>
          ))}
        </nav>
        <div className="space-y-3 border-t px-4 py-4">
          <DiskMeter />
          <BackendDot />
        </div>
      </aside>
      <main className="relative flex min-w-0 flex-1 flex-col">
        <BackendBanner />
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
