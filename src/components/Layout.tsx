import { ListChecks, Package, Settings, ShoppingBasket, Store } from 'lucide-react'
import { useEffect } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { engegarSync } from '../lib/sync'
import type { Workspace } from '../types'
import { WorkspaceContext } from '../lib/workspaceContext'
import { SyncBadge } from './SyncBadge'

const NAV = [
  { a: '', etiqueta: 'Llistes', Icona: ListChecks, end: true },
  { a: 'productes', etiqueta: 'Productes', Icona: Package, end: false },
  { a: 'supermercats', etiqueta: 'Supermercats', Icona: Store, end: false },
  { a: 'ajustos', etiqueta: 'Ajustos', Icona: Settings, end: false },
]

export function Layout({ ws }: { ws: Workspace }) {
  useEffect(() => {
    return engegarSync(ws)
  }, [ws])

  return (
    <WorkspaceContext.Provider value={ws}>
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-stone-50 sm:shadow-xl">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-stone-200/70 bg-stone-50/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
          <Link to={`/w/${ws.codi}`} className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-600 text-white">
              <ShoppingBasket className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-stone-900">Cistella</span>
          </Link>
          <SyncBadge />
        </header>

        <main className="flex-1 px-4 pb-28 pt-4">
          <Outlet />
        </main>

        <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-lg -translate-x-1/2 border-t border-stone-200 bg-white/95 px-2 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur">
          <ul className="grid grid-cols-4">
            {NAV.map(({ a, etiqueta, Icona, end }) => (
              <li key={etiqueta}>
                <NavLink
                  to={a === '' ? `/w/${ws.codi}` : `/w/${ws.codi}/${a}`}
                  end={end}
                  className={({ isActive }) =>
                    `flex flex-col items-center gap-0.5 rounded-xl px-1 py-2 text-[11px] font-medium transition ${
                      isActive ? 'text-brand-700' : 'text-stone-500 hover:text-stone-800'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        className={`grid h-7 w-12 place-items-center rounded-full transition ${
                          isActive ? 'bg-brand-100' : ''
                        }`}
                      >
                        <Icona className="h-5 w-5" />
                      </span>
                      {etiqueta}
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </WorkspaceContext.Provider>
  )
}
