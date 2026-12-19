import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, ChevronRight, ListChecks, Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sheet } from '../components/Sheet'
import { Buid, btnPrimari, inputClass, labelClass } from '../components/ui'
import { crearLlista } from '../lib/accions'
import { db } from '../lib/db'
import { faEstona } from '../lib/format'
import { useWorkspace } from '../lib/workspaceContext'

export function ListsPage() {
  const ws = useWorkspace()
  const navigate = useNavigate()
  const [novaOberta, setNovaOberta] = useState(false)
  const [nom, setNom] = useState('')
  const [mostrarArxivades, setMostrarArxivades] = useState(false)
  const [enviant, setEnviant] = useState(false)

  const llistes = useLiveQuery(
    async () =>
      (await db.lists.where('workspaceId').equals(ws.id).toArray()).filter((l) => !l.deletedAt),
    [ws.id],
  )
  const items = useLiveQuery(
    async () =>
      (await db.items.where('workspaceId').equals(ws.id).toArray()).filter((i) => !i.deletedAt),
    [ws.id],
  )
  const botigues = useLiveQuery(
    async () =>
      (await db.stores.where('workspaceId').equals(ws.id).toArray()).filter((s) => !s.deletedAt),
    [ws.id],
  )
  const nomsBotigues = new Map((botigues ?? []).map((s) => [s.id, s.nom]))

  const actives = (llistes ?? [])
    .filter((l) => l.estat === 'activa')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const arxivades = (llistes ?? [])
    .filter((l) => l.estat === 'arxivada')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))

  const compte = (listId: string) => {
    const seus = (items ?? []).filter((i) => i.listId === listId)
    return { total: seus.length, marcats: seus.filter((i) => i.marcat).length }
  }

  async function crear(e: FormEvent) {
    e.preventDefault()
    if (!nom.trim()) return
    setEnviant(true)
    try {
      const llista = await crearLlista(ws, nom)
      setNovaOberta(false)
      setNom('')
      navigate(`/w/${ws.codi}/llista/${llista.id}`)
    } finally {
      setEnviant(false)
    }
  }

  function targeta(llista: (typeof actives)[number], aten: boolean) {
    const { total, marcats } = compte(llista.id)
    return (
      <Link
        key={llista.id}
        to={`/w/${ws.codi}/llista/${llista.id}`}
        className={`block rounded-2xl border border-stone-200 bg-white p-4 shadow-sm transition active:scale-[0.995] ${
          aten ? 'opacity-70' : ''
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate font-semibold text-stone-900">{llista.nom}</p>
            <p className="mt-0.5 text-xs text-stone-500">
              {total === 0 ? 'Encara no hi ha ítems' : `${marcats} de ${total} comprats`}
              {llista.storeId && nomsBotigues.get(llista.storeId)
                ? ` · ${nomsBotigues.get(llista.storeId)}`
                : ''}{' '}
              · {faEstona(llista.updatedAt)}
            </p>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-stone-400" />
        </div>
        {total > 0 && (
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
            <div
              className="h-full rounded-full bg-brand-500 transition-all"
              style={{ width: `${(marcats / total) * 100}%` }}
            />
          </div>
        )}
      </Link>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Llistes</h1>
        <p className="text-sm text-stone-500">Compra compartida de {ws.nom}</p>
      </div>

      <button type="button" className={`${btnPrimari} w-full`} onClick={() => setNovaOberta(true)}>
        <Plus className="h-4 w-4" />
        Nova llista
      </button>

      {llistes !== undefined &&
        (actives.length === 0 ? (
          <Buid
            icona={<ListChecks className="h-6 w-6" />}
            titol="Cap llista activa"
            text="Crea una llista per començar a apuntar el que et falta del súper."
          />
        ) : (
          <div className="space-y-3">{actives.map((l) => targeta(l, false))}</div>
        ))}

      {arxivades.length > 0 && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setMostrarArxivades((v) => !v)}
            className="flex items-center gap-2 text-sm font-medium text-stone-600"
          >
            <Archive className="h-4 w-4" />
            Arxivades ({arxivades.length})
            <span className="text-xs text-stone-400">{mostrarArxivades ? 'amaga' : 'mostra'}</span>
          </button>
          {mostrarArxivades && <div className="space-y-3">{arxivades.map((l) => targeta(l, true))}</div>}
        </div>
      )}

      <Sheet obert={novaOberta} onTancar={() => setNovaOberta(false)} titol="Nova llista">
        <form onSubmit={crear} className="space-y-4">
          <label className="block">
            <span className={labelClass}>Nom de la llista</span>
            <input
              className={inputClass}
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Compra de la setmana"
              maxLength={60}
              autoFocus
            />
          </label>
          <button type="submit" className={`${btnPrimari} w-full`} disabled={enviant || !nom.trim()}>
            {enviant ? 'Creant…' : 'Crear llista'}
          </button>
        </form>
      </Sheet>
    </div>
  )
}
