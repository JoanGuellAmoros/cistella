import type { ReactNode } from 'react'

export const inputClass =
  'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-base text-stone-900 placeholder:text-stone-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20'

export const btnPrimari =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50'

export const btnSecundari =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm font-semibold text-stone-700 transition hover:bg-stone-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50'

export const btnPerill =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700 transition hover:bg-red-100 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50'

export const labelClass = 'mb-1.5 block text-sm font-medium text-stone-700'

export function Camp({
  etiqueta,
  children,
  ajuda,
}: {
  etiqueta: string
  children: ReactNode
  ajuda?: string
}) {
  return (
    <label className="block">
      <span className={labelClass}>{etiqueta}</span>
      {children}
      {ajuda ? <span className="mt-1 block text-xs text-stone-500">{ajuda}</span> : null}
    </label>
  )
}

export function Buid({
  icona,
  titol,
  text,
}: {
  icona: ReactNode
  titol: string
  text: string
}) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-stone-300 bg-white/60 px-6 py-10 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-stone-100 text-stone-500">
        {icona}
      </div>
      <p className="text-sm font-semibold text-stone-800">{titol}</p>
      <p className="mt-1 max-w-xs text-sm text-stone-500">{text}</p>
    </div>
  )
}

export function Carrega({ text = 'Carregant…' }: { text?: string }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-stone-50 text-stone-500">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-stone-300 border-t-brand-600" />
      <p className="text-sm">{text}</p>
    </div>
  )
}
