import { X } from 'lucide-react'
import { useEffect, type ReactNode } from 'react'

export function Sheet({
  obert,
  onTancar,
  titol,
  children,
}: {
  obert: boolean
  onTancar: () => void
  titol: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!obert) return
    const fora = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onTancar()
    }
    window.addEventListener('keydown', fora)
    const previ = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', fora)
      document.body.style.overflow = previ
    }
  }, [obert, onTancar])

  if (!obert) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label={titol}
    >
      <button
        type="button"
        aria-label="Tancar"
        className="absolute inset-0 cursor-default bg-stone-900/40"
        onClick={onTancar}
      />
      <div className="relative flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-3xl">
        <div className="flex shrink-0 items-center justify-between border-b border-stone-100 px-5 py-4">
          <h2 className="text-base font-semibold text-stone-900">{titol}</h2>
          <button
            type="button"
            onClick={onTancar}
            className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100"
            aria-label="Tancar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto px-5 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </div>
  )
}
