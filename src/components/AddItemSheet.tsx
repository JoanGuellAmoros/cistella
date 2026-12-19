import { Plus, Search, X } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { afegirItem, crearProducte } from '../lib/accions'
import { parseNumero } from '../lib/format'
import { formatQuantitat, etiquetaUnitat, unitatsCompatibles, UNITATS_BASE } from '../lib/units'
import type { Product, Unitat, UnitatBase, Workspace } from '../types'
import { Sheet } from './Sheet'
import { btnPrimari, btnSecundari, inputClass, labelClass } from './ui'

export function AddItemSheet({
  obert,
  onTancar,
  ws,
  listId,
  productes,
}: {
  obert: boolean
  onTancar: () => void
  ws: Workspace
  listId: string
  productes: Product[]
}) {
  const [cerca, setCerca] = useState('')
  const [sel, setSel] = useState<Product | null>(null)
  const [creant, setCreant] = useState(false)
  const [nouNom, setNouNom] = useState('')
  const [nouBase, setNouBase] = useState<UnitatBase>('unitat')
  const [quantitat, setQuantitat] = useState('1')
  const [unitat, setUnitat] = useState<Unitat>('unitat')
  const [error, setError] = useState('')
  const [desant, setDesant] = useState(false)

  useEffect(() => {
    if (obert) {
      setCerca('')
      setSel(null)
      setCreant(false)
      setNouNom('')
      setNouBase('unitat')
      setQuantitat('1')
      setUnitat('unitat')
      setError('')
      setDesant(false)
    }
  }, [obert])

  const coincidencies = useMemo(() => {
    const q = cerca.trim().toLowerCase()
    const llista = q ? productes.filter((p) => p.nom.toLowerCase().includes(q)) : productes
    return [...llista].sort((a, b) => a.nom.localeCompare(b.nom, 'ca')).slice(0, 30)
  }, [cerca, productes])

  function triar(p: Product) {
    setSel(p)
    setUnitat(unitatsCompatibles(p.unitatBase)[0])
    setQuantitat('1')
    setError('')
  }

  function comencarCreacio() {
    setNouNom(cerca.trim())
    setNouBase('unitat')
    setCreant(true)
    setError('')
  }

  async function crearISeleccionar(e: FormEvent) {
    e.preventDefault()
    if (!nouNom.trim()) {
      setError('Escriu un nom per al producte.')
      return
    }
    setDesant(true)
    try {
      const p = await crearProducte(ws, nouNom, nouBase)
      setCreant(false)
      setSel(p)
      setUnitat(unitatsCompatibles(p.unitatBase)[0])
      setQuantitat('1')
      setCerca('')
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'ha pogut crear el producte.")
    } finally {
      setDesant(false)
    }
  }

  async function afegir() {
    if (!sel) return
    const q = parseNumero(quantitat)
    if (q === null || q <= 0) {
      setError('La quantitat ha de ser un número més gran que zero.')
      return
    }
    setDesant(true)
    try {
      await afegirItem(ws, listId, sel.id, q, unitat)
      onTancar()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'ha pogut afegir l'ítem.")
    } finally {
      setDesant(false)
    }
  }

  return (
    <Sheet obert={obert} onTancar={onTancar} titol="Afegir ítem">
      {!sel && !creant && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              className={`${inputClass} pl-9`}
              value={cerca}
              onChange={(e) => setCerca(e.target.value)}
              placeholder="Cerca un producte…"
              autoFocus
            />
          </div>

          {coincidencies.length > 0 ? (
            <ul className="max-h-72 space-y-1.5 overflow-y-auto">
              {coincidencies.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => triar(p)}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-left transition hover:border-brand-300 hover:bg-brand-50/40"
                  >
                    <span className="min-w-0 truncate text-sm font-medium text-stone-900">{p.nom}</span>
                    <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                      {etiquetaUnitat(p.unitatBase)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl bg-stone-50 px-4 py-5 text-center text-sm text-stone-500">
              {productes.length === 0
                ? 'Encara no tens cap producte al catàleg.'
                : 'Cap producte coincideix amb la cerca.'}
            </p>
          )}

          <button type="button" className={`${btnSecundari} w-full`} onClick={comencarCreacio}>
            <Plus className="h-4 w-4" />
            {cerca.trim() ? `Crear «${cerca.trim()}»` : 'Crear producte nou'}
          </button>
        </div>
      )}

      {creant && (
        <form onSubmit={crearISeleccionar} className="space-y-4">
          <label className="block">
            <span className={labelClass}>Nom del producte</span>
            <input
              className={inputClass}
              value={nouNom}
              onChange={(e) => setNouNom(e.target.value)}
              placeholder="Llet semidesnatada"
              maxLength={80}
              autoFocus
            />
          </label>
          <div>
            <span className={labelClass}>Unitat base (per comparar preus)</span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
              {UNITATS_BASE.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setNouBase(b)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    nouBase === b ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
                  }`}
                >
                  {b === 'kg' ? 'Pes (kg)' : b === 'L' ? 'Volum (L)' : 'Per unitats'}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button type="button" className={`${btnSecundari} flex-1`} onClick={() => setCreant(false)}>
              Enrere
            </button>
            <button type="submit" className={`${btnPrimari} flex-1`} disabled={desant || !nouNom.trim()}>
              {desant ? 'Creant…' : 'Crear i continuar'}
            </button>
          </div>
        </form>
      )}

      {sel && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-brand-50 px-3.5 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-brand-900">{sel.nom}</p>
              <p className="text-xs text-brand-700">Unitat base: {etiquetaUnitat(sel.unitatBase)}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSel(null)
                setError('')
              }}
              className="rounded-full p-1.5 text-brand-700 hover:bg-brand-100"
              aria-label="Tria un altre producte"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-[1fr_120px] gap-3">
            <label className="block">
              <span className={labelClass}>Quantitat</span>
              <input
                className={inputClass}
                value={quantitat}
                onChange={(e) => setQuantitat(e.target.value)}
                inputMode="decimal"
                placeholder="1"
                autoFocus
              />
            </label>
            <label className="block">
              <span className={labelClass}>Unitat</span>
              <select
                className={inputClass}
                value={unitat}
                onChange={(e) => setUnitat(e.target.value as Unitat)}
              >
                {unitatsCompatibles(sel.unitatBase).map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p className="text-xs text-stone-500">
            S'afegirà com a «{formatQuantitat(parseNumero(quantitat) ?? 0, unitat)}».
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="button" className={`${btnPrimari} w-full`} onClick={afegir} disabled={desant}>
            <Plus className="h-4 w-4" />
            {desant ? 'Afegint…' : 'Afegir a la llista'}
          </button>
        </div>
      )}
    </Sheet>
  )
}
