import { useLiveQuery } from 'dexie-react-hooks'
import {
  Archive,
  Check,
  ChevronLeft,
  ListChecks,
  Pencil,
  Plus,
  RotateCcw,
  ScanLine,
  Trash2,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AddItemSheet } from '../components/AddItemSheet'
import { EscanejarSheet } from '../components/EscanejarSheet'
import { Sheet } from '../components/Sheet'
import {
  Buid,
  btnPerill,
  btnPrimari,
  btnSecundari,
  Carrega,
  inputClass,
  labelClass,
} from '../components/ui'
import {
  actualitzarItem,
  canviarEstatLlista,
  esborrarItem,
  esborrarLlista,
  reanomenarLlista,
} from '../lib/accions'
import { db } from '../lib/db'
import { parseNumero } from '../lib/format'
import { formatQuantitat, unitatBaseDe, unitatsCompatibles } from '../lib/units'
import { useWorkspace } from '../lib/workspaceContext'
import type { ListItem, Product, Unitat } from '../types'

export function ListDetailPage() {
  const ws = useWorkspace()
  const navigate = useNavigate()
  const { listId = '' } = useParams()

  const llista = useLiveQuery(async () => (await db.lists.get(listId)) ?? null, [listId])
  const items = useLiveQuery(
    async () =>
      (await db.items.where('listId').equals(listId).toArray()).filter((i) => !i.deletedAt),
    [listId],
  )
  const productes = useLiveQuery(
    async () =>
      (await db.products.where('workspaceId').equals(ws.id).toArray()).filter((p) => !p.deletedAt),
    [ws.id],
  )
  const botigues = useLiveQuery(
    async () =>
      (await db.stores.where('workspaceId').equals(ws.id).toArray()).filter((s) => !s.deletedAt),
    [ws.id],
  )

  const [afegirObert, setAfegirObert] = useState(false)
  const [escanejant, setEscanejant] = useState(false)
  const [editant, setEditant] = useState<ListItem | null>(null)
  const [renombrant, setRenombrant] = useState(false)
  const [nouNom, setNouNom] = useState('')
  const [esborrant, setEsborrant] = useState(false)

  if (llista === undefined) return <Carrega />
  if (llista === null || llista.deletedAt) {
    return (
      <div className="space-y-4">
        <Link
          to={`/w/${ws.codi}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-stone-600"
        >
          <ChevronLeft className="h-4 w-4" /> Tornar a les llistes
        </Link>
        <Buid
          icona={<ListChecks className="h-6 w-6" />}
          titol="Llista no trobada"
          text="Aquesta llista s'ha esborrat o no existeix en aquest espai."
        />
      </div>
    )
  }

  const mapaProductes = new Map((productes ?? []).map((p) => [p.id, p]))
  const tots = items ?? []
  const pendents = tots
    .filter((i) => !i.marcat)
    .sort((a, b) => a.ordre - b.ordre || a.updatedAt.localeCompare(b.updatedAt))
  const comprats = tots
    .filter((i) => i.marcat)
    .sort((a, b) => a.ordre - b.ordre || a.updatedAt.localeCompare(b.updatedAt))
  const total = tots.length
  const marcats = comprats.length

  async function desarNom(e: FormEvent) {
    e.preventDefault()
    if (!llista || !nouNom.trim()) return
    await reanomenarLlista(llista.id, nouNom)
    setRenombrant(false)
  }

  function filaItem(item: ListItem) {
    const producte = mapaProductes.get(item.productId)
    return (
      <li
        key={item.id}
        className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-3 py-2.5 shadow-sm"
      >
        <button
          type="button"
          onClick={() => void actualitzarItem(item.id, { marcat: !item.marcat })}
          aria-label={item.marcat ? 'Desmarcar ítem' : 'Marcar com a comprat'}
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 transition ${
            item.marcat
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-stone-300 bg-white text-transparent hover:border-brand-400'
          }`}
        >
          <Check className="h-5 w-5" strokeWidth={3} />
        </button>
        <button
          type="button"
          onClick={() => setEditant(item)}
          className="min-w-0 flex-1 text-left"
        >
          <p
            className={`truncate text-sm font-medium ${
              item.marcat ? 'text-stone-400 line-through' : 'text-stone-900'
            }`}
          >
            {producte?.nom ?? 'Producte esborrat'}
          </p>
          <p className="truncate text-xs text-stone-500">
            {formatQuantitat(item.quantitat, item.unitat)}
            {item.nota ? ` · ${item.nota}` : ''}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setEditant(item)}
          aria-label="Editar ítem"
          className="rounded-full p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
        >
          <Pencil className="h-4 w-4" />
        </button>
      </li>
    )
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-1">
          <Link
            to={`/w/${ws.codi}`}
            className="-ml-2 mt-0.5 rounded-full p-2 text-stone-600 transition hover:bg-stone-200/60"
            aria-label="Tornar a les llistes"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold tracking-tight text-stone-900">
              {llista.nom}
            </h1>
            <p className="text-xs text-stone-500">
              {total === 0 ? 'Encara no hi ha ítems' : `${marcats} de ${total} comprats`}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              setNouNom(llista.nom)
              setRenombrant(true)
            }}
            aria-label="Reanomenar llista"
            className="rounded-full p-2 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-800"
          >
            <Pencil className="h-4 w-4" />
          </button>
          {llista.estat === 'activa' ? (
            <button
              type="button"
              onClick={() => void canviarEstatLlista(llista.id, 'arxivada')}
              aria-label="Finalitzar llista"
              title="Finalitzar llista"
              className="rounded-full p-2 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-800"
            >
              <Archive className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void canviarEstatLlista(llista.id, 'activa')}
              aria-label="Reactivar llista"
              title="Reactivar llista"
              className="rounded-full p-2 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-800"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setEsborrant(true)}
            aria-label="Esborrar llista"
            className="rounded-full p-2 text-stone-500 transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {total > 0 && (
        <div className="h-2 overflow-hidden rounded-full bg-stone-200">
          <div
            className="h-full rounded-full bg-brand-500 transition-all"
            style={{ width: `${(marcats / total) * 100}%` }}
          />
        </div>
      )}

      {llista.estat === 'arxivada' && (
        <p className="flex items-center gap-2 rounded-xl bg-stone-200/70 px-3.5 py-2.5 text-xs text-stone-600">
          <Archive className="h-4 w-4 shrink-0" />
          Aquesta llista està arxivada. Pots reactivar-la amb el botó de dalt.
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          className={`${btnPrimari} flex-1`}
          onClick={() => setAfegirObert(true)}
        >
          <Plus className="h-4 w-4" />
          Afegir ítem
        </button>
        <button
          type="button"
          className={`${btnSecundari} shrink-0`}
          onClick={() => setEscanejant(true)}
          aria-label="Escanejar una foto"
        >
          <ScanLine className="h-4 w-4" />
          Escanejar
        </button>
      </div>

      {items === undefined ? null : total === 0 ? (
        <Buid
          icona={<ListChecks className="h-6 w-6" />}
          titol="La llista és buida"
          text="Afegeix-hi el primer producte amb el botó de dalt."
        />
      ) : (
        <>
          {pendents.length > 0 && (
            <ul className="space-y-2">{pendents.map((i) => filaItem(i))}</ul>
          )}
          {comprats.length > 0 && (
            <div className="space-y-2 pt-2">
              <p className="px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
                Comprats ({comprats.length})
              </p>
              <ul className="space-y-2">{comprats.map((i) => filaItem(i))}</ul>
            </div>
          )}
        </>
      )}

      <AddItemSheet
        obert={afegirObert}
        onTancar={() => setAfegirObert(false)}
        ws={ws}
        listId={llista.id}
        productes={productes ?? []}
      />

      <EscanejarSheet
        obert={escanejant}
        onTancar={() => setEscanejant(false)}
        ws={ws}
        listId={llista.id}
        productes={productes ?? []}
        botigues={botigues ?? []}
      />

      {editant && (
        <EditItemSheet
          key={editant.id}
          item={editant}
          producte={mapaProductes.get(editant.productId)}
          onTancar={() => setEditant(null)}
        />
      )}

      <Sheet obert={renombrant} onTancar={() => setRenombrant(false)} titol="Reanomenar llista">
        <form onSubmit={desarNom} className="space-y-4">
          <label className="block">
            <span className={labelClass}>Nom de la llista</span>
            <input
              className={inputClass}
              value={nouNom}
              onChange={(e) => setNouNom(e.target.value)}
              maxLength={60}
              autoFocus
            />
          </label>
          <button type="submit" className={`${btnPrimari} w-full`} disabled={!nouNom.trim()}>
            Desar
          </button>
        </form>
      </Sheet>

      <Sheet obert={esborrant} onTancar={() => setEsborrant(false)} titol="Esborrar la llista">
        <div className="space-y-4">
          <p className="text-sm text-stone-600">
            S'esborrarà «{llista.nom}» i tots els seus ítems. Els preus que hagis registrat es
            conservaran.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              className={`${btnSecundari} flex-1`}
              onClick={() => setEsborrant(false)}
            >
              Cancel·lar
            </button>
            <button
              type="button"
              className={`${btnPerill} flex-1`}
              onClick={async () => {
                await esborrarLlista(llista.id)
                navigate(`/w/${ws.codi}`, { replace: true })
              }}
            >
              <Trash2 className="h-4 w-4" />
              Esborrar
            </button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

function EditItemSheet({
  item,
  producte,
  onTancar,
}: {
  item: ListItem
  producte: Product | undefined
  onTancar: () => void
}) {
  const [quantitat, setQuantitat] = useState(String(item.quantitat))
  const [unitat, setUnitat] = useState<Unitat>(item.unitat)
  const [nota, setNota] = useState(item.nota ?? '')
  const [error, setError] = useState('')

  const base = producte?.unitatBase ?? unitatBaseDe(item.unitat)
  const compatibles = unitatsCompatibles(base)

  async function desar(e: FormEvent) {
    e.preventDefault()
    const q = parseNumero(quantitat)
    if (q === null || q <= 0) {
      setError('La quantitat ha de ser un número més gran que zero.')
      return
    }
    await actualitzarItem(item.id, {
      quantitat: q,
      unitat,
      nota: nota.trim() || undefined,
    })
    onTancar()
  }

  return (
    <Sheet obert onTancar={onTancar} titol={producte?.nom ?? 'Ítem'}>
      <form onSubmit={desar} className="space-y-4">
        <div className="grid grid-cols-[1fr_120px] gap-3">
          <label className="block">
            <span className={labelClass}>Quantitat</span>
            <input
              className={inputClass}
              value={quantitat}
              onChange={(e) => setQuantitat(e.target.value)}
              inputMode="decimal"
              autoFocus
            />
          </label>
          <label className="block">
            <span className={labelClass}>Unitat</span>
            <select
              className={inputClass}
              value={compatibles.includes(unitat) ? unitat : compatibles[0]}
              onChange={(e) => setUnitat(e.target.value as Unitat)}
            >
              {compatibles.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="block">
          <span className={labelClass}>Nota (opcional)</span>
          <input
            className={inputClass}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Marca, oferta, format…"
            maxLength={120}
          />
        </label>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <div className="flex gap-2">
          <button
            type="button"
            className={`${btnPerill} flex-1`}
            onClick={async () => {
              await esborrarItem(item.id)
              onTancar()
            }}
          >
            <Trash2 className="h-4 w-4" />
            Esborrar
          </button>
          <button type="submit" className={`${btnPrimari} flex-1`}>
            Desar
          </button>
        </div>
      </form>
    </Sheet>
  )
}
