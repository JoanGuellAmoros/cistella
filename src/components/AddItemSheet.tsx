import { Check, Plus, Search } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { afegirItem, crearProducte } from '../lib/accions'
import { etiquetaUnitat, unitatsCompatibles, UNITATS_BASE } from '../lib/units'
import type { Product, UnitatBase, Workspace } from '../types'
import { Sheet } from './Sheet'
import { btnPrimari, btnSecundari, inputClass, labelClass } from './ui'

/**
 * Fulla per afegir diversos ítems de cop a una llista: es trien els productes
 * del catàleg amb un toc (multiselecció) i s'afegeixen tots amb quantitat 1.
 * La quantitat i la unitat es poden ajustar després tocant cada ítem.
 */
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
  const [sel, setSel] = useState<Set<string>>(() => new Set())
  const [creant, setCreant] = useState(false)
  const [nouNom, setNouNom] = useState('')
  const [nouBase, setNouBase] = useState<UnitatBase>('unitat')
  const [error, setError] = useState('')
  const [desant, setDesant] = useState(false)

  const coincidencies = useMemo(() => {
    const q = cerca.trim().toLowerCase()
    const llista = q ? productes.filter((p) => p.nom.toLowerCase().includes(q)) : productes
    return [...llista].sort((a, b) => a.nom.localeCompare(b.nom, 'ca'))
  }, [cerca, productes])

  const seleccionats = useMemo(() => productes.filter((p) => sel.has(p.id)), [productes, sel])

  function alternar(id: string) {
    setSel((actuals) => {
      const nou = new Set(actuals)
      if (nou.has(id)) nou.delete(id)
      else nou.add(id)
      return nou
    })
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
      setSel((actuals) => new Set(actuals).add(p.id))
      setCreant(false)
      setNouNom('')
      setCerca('')
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'ha pogut crear el producte.")
    } finally {
      setDesant(false)
    }
  }

  async function afegir() {
    if (seleccionats.length === 0) return
    setDesant(true)
    setError('')
    try {
      for (const p of seleccionats) {
        await afegirItem(ws, listId, p.id, 1, unitatsCompatibles(p.unitatBase)[0])
      }
      onTancar()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'han pogut afegir els ítems.")
    } finally {
      setDesant(false)
    }
  }

  const n = seleccionats.length

  return (
    <Sheet obert={obert} onTancar={onTancar} titol={creant ? 'Nou producte' : 'Afegir ítems'}>
      {!creant && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              className={`${inputClass} pl-9`}
              value={cerca}
              onChange={(e) => setCerca(e.target.value)}
              placeholder="Cerca un producte…"
              aria-label="Cercar producte"
              autoFocus
            />
          </div>

          {coincidencies.length > 0 ? (
            <ul className="max-h-[42dvh] space-y-1.5 overflow-y-auto">
              {coincidencies.map((p) => {
                const actiu = sel.has(p.id)
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => alternar(p.id)}
                      aria-pressed={actiu}
                      className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                        actiu
                          ? 'border-brand-500 bg-brand-50'
                          : 'border-stone-200 bg-white hover:border-brand-300 hover:bg-brand-50/40'
                      }`}
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 transition ${
                          actiu
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : 'border-stone-300 bg-white text-transparent'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-stone-900">
                        {p.nom}
                      </span>
                      <span className="shrink-0 rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-medium text-stone-600">
                        {etiquetaUnitat(p.unitatBase)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="rounded-xl bg-stone-50 px-4 py-5 text-center text-sm text-stone-500">
              {productes.length === 0
                ? 'Encara no tens cap producte al catàleg.'
                : 'Cap producte coincideix amb la cerca.'}
            </p>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="button"
            className={`${btnPrimari} w-full`}
            onClick={() => void afegir()}
            disabled={desant || n === 0}
          >
            <Plus className="h-4 w-4" />
            {desant
              ? 'Afegint…'
              : n === 0
                ? 'Selecciona productes'
                : n === 1
                  ? 'Afegir 1 ítem a la llista'
                  : `Afegir ${n} ítems a la llista`}
          </button>
          <button
            type="button"
            className={`${btnSecundari} w-full`}
            onClick={comencarCreacio}
            disabled={desant}
          >
            <Plus className="h-4 w-4" />
            {cerca.trim() ? `Crear «${cerca.trim()}»` : 'Crear producte nou'}
          </button>
          <p className="text-[11px] leading-relaxed text-stone-400">
            Tria tants productes com vulguis i toca el botó per afegir-los de cop. La quantitat es
            pot canviar després tocant cada ítem.
          </p>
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
            <button
              type="button"
              className={`${btnSecundari} flex-1`}
              onClick={() => {
                setCreant(false)
                setError('')
              }}
            >
              Enrere
            </button>
            <button
              type="submit"
              className={`${btnPrimari} flex-1`}
              disabled={desant || !nouNom.trim()}
            >
              {desant ? 'Creant…' : 'Crear i seleccionar'}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  )
}
