import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronRight, Package, Plus, Search } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sheet } from '../components/Sheet'
import { Buid, btnPrimari, inputClass, labelClass } from '../components/ui'
import { crearProducte } from '../lib/accions'
import { db } from '../lib/db'
import { etiquetaUnitat, UNITATS_BASE } from '../lib/units'
import { useWorkspace } from '../lib/workspaceContext'
import type { UnitatBase } from '../types'

export function ProductsPage() {
  const ws = useWorkspace()
  const navigate = useNavigate()
  const [cerca, setCerca] = useState('')
  const [nouObert, setNouObert] = useState(false)
  const [nom, setNom] = useState('')
  const [base, setBase] = useState<UnitatBase>('unitat')
  const [enviant, setEnviant] = useState(false)

  const productes = useLiveQuery(
    async () =>
      (await db.products.where('workspaceId').equals(ws.id).toArray()).filter((p) => !p.deletedAt),
    [ws.id],
  )
  const preus = useLiveQuery(
    async () =>
      (await db.prices.where('workspaceId').equals(ws.id).toArray()).filter((p) => !p.deletedAt),
    [ws.id],
  )

  const comptador = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of preus ?? []) m.set(p.productId, (m.get(p.productId) ?? 0) + 1)
    return m
  }, [preus])

  const filtrats = useMemo(() => {
    const q = cerca.trim().toLowerCase()
    const llista = (productes ?? []).filter((p) => !q || p.nom.toLowerCase().includes(q))
    return [...llista].sort((a, b) => a.nom.localeCompare(b.nom, 'ca'))
  }, [productes, cerca])

  async function crear(e: FormEvent) {
    e.preventDefault()
    if (!nom.trim()) return
    setEnviant(true)
    try {
      const p = await crearProducte(ws, nom, base)
      setNouObert(false)
      setNom('')
      setBase('unitat')
      navigate(`/w/${ws.codi}/producte/${p.id}`)
    } finally {
      setEnviant(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Productes</h1>
        <p className="text-sm text-stone-500">Catàleg i preus per supermercat</p>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            className={`${inputClass} pl-9`}
            value={cerca}
            onChange={(e) => setCerca(e.target.value)}
            placeholder="Cerca un producte…"
          />
        </div>
        <button
          type="button"
          className={`${btnPrimari} shrink-0 px-3.5`}
          onClick={() => setNouObert(true)}
          aria-label="Nou producte"
        >
          <Plus className="h-5 w-5" />
        </button>
      </div>

      {productes !== undefined &&
        (filtrats.length === 0 ? (
          <Buid
            icona={<Package className="h-6 w-6" />}
            titol={productes.length === 0 ? 'Catàleg buit' : 'Cap coincidència'}
            text={
              productes.length === 0
                ? 'Crea un producte o afegeix-lo directament des d\u2019una llista de la compra.'
                : 'Prova amb un altre nom o crea\u2019n un de nou.'
            }
          />
        ) : (
          <ul className="space-y-2">
            {filtrats.map((p) => {
              const n = comptador.get(p.id) ?? 0
              return (
                <li key={p.id}>
                  <Link
                    to={`/w/${ws.codi}/producte/${p.id}`}
                    className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-3.5 py-3 shadow-sm transition active:scale-[0.995]"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
                      <Package className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-stone-900">
                        {p.nom}
                      </span>
                      <span className="block text-xs text-stone-500">
                        {etiquetaUnitat(p.unitatBase)} · {n === 0 ? 'sense preus' : `${n} ${n === 1 ? 'preu' : 'preus'}`}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
                  </Link>
                </li>
              )
            })}
          </ul>
        ))}

      <Sheet obert={nouObert} onTancar={() => setNouObert(false)} titol="Nou producte">
        <form onSubmit={crear} className="space-y-4">
          <label className="block">
            <span className={labelClass}>Nom del producte</span>
            <input
              className={inputClass}
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Oli d'oliva verge extra"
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
                  onClick={() => setBase(b)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    base === b ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
                  }`}
                >
                  {b === 'kg' ? 'Pes (kg)' : b === 'L' ? 'Volum (L)' : 'Per unitats'}
                </button>
              ))}
            </div>
          </div>
          <button type="submit" className={`${btnPrimari} w-full`} disabled={enviant || !nom.trim()}>
            {enviant ? 'Creant…' : 'Crear producte'}
          </button>
        </form>
      </Sheet>
    </div>
  )
}
