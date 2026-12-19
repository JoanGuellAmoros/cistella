import { Check, CloudOff, RefreshCw, TriangleAlert, WifiOff } from 'lucide-react'
import { useSyncInfo } from '../lib/sync'
import { teSupabase } from '../lib/supabase'

export function SyncBadge() {
  const { estat, pendents } = useSyncInfo()

  if (!teSupabase || estat === 'local') {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-stone-200/70 px-2.5 py-1 text-[11px] font-medium text-stone-600"
        title="Les dades es guarden només en aquest dispositiu"
      >
        <CloudOff className="h-3.5 w-3.5" />
        Només aquí
      </span>
    )
  }

  if (estat === 'offline' || !navigator.onLine) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-800">
        <WifiOff className="h-3.5 w-3.5" />
        Sense connexió{pendents > 0 ? ` · ${pendents}` : ''}
      </span>
    )
  }

  if (estat === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-2.5 py-1 text-[11px] font-medium text-red-700">
        <TriangleAlert className="h-3.5 w-3.5" />
        Error en sincronitzar
      </span>
    )
  }

  if (estat === 'sincronitzant') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-medium text-sky-800">
        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
        Sincronitzant…
      </span>
    )
  }

  if (pendents > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-medium text-amber-800">
        <RefreshCw className="h-3.5 w-3.5" />
        {pendents} {pendents === 1 ? 'canvi' : 'canvis'} per pujar
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-100 px-2.5 py-1 text-[11px] font-medium text-brand-800">
      <Check className="h-3.5 w-3.5" />
      Sincronitzat
    </span>
  )
}
