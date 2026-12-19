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
  Store as BotigaIcon,
  Tag,
  Trash2,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AddItemSheet } from '../components/AddItemSheet'
import { AddPriceSheet } from '../components/AddPriceSheet'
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
  assignarSupermercatLlista,
  canviarEstatLlista,
  esborrarItem,
  esborrarLlista,
  reanomenarLlista,
} from '../lib/accions'
import { db } from '../lib/db'
import { formatData, formatEUR, parseNumero } from '../lib/format'
import { formatQuantitat, formatPreuUnitat, preuPerUnitat, unitatBaseDe, unitatsCompatibles } from '../lib/units'
import { useWorkspace } from '../lib/workspaceContext'
import type { ListItem, PriceEntry, Product, Store, Unitat } from '../types'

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
  const preus = useLiveQuery(
    async () =>
      (await db.prices.where('workspaceId').equals(ws.id).toArray()).filter((p) => !p.deletedAt),
    [ws.id],
  )

  const [afegirObert, setAfegirObert] = useState(false)
  const [escanejant, setEscanejant] = useState(false)
  const [editant, setEditant] = useState<ListItem | null>(null)
  const [afegintPreuA, setAfegintPreuA] = useState<Product | null>(null)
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
  const mapaBotigues = new Map((botigues ?? []).map((s) => [s.id, s]))
  const botiguesOrdenades = [...mapaBotigues.values()].sort(
    (a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'ca'),
  )

  // Supermercat assignat a la llista (si el supermercat s'ha esborrat, es tracta com si no n'hi hagués).
  const storeIdSel = llista.storeId && mapaBotigues.has(llista.storeId) ? llista.storeId : ''
  const botigaLlista = storeIdSel ? mapaBotigues.get(storeIdSel) : undefined

  // Per a cada producte: l'últim preu de cada supermercat. Si la llista té supermercat assignat,
  // es mostra l'últim preu registrat en aquell supermercat; si no, el més barat per unitat base.
  const resumPreus = new Map<
    string,
    { ppu: number; botiga: Store; botigues: number; data: string }
  >()
  const ultimAlSuper = new Map<string, PriceEntry>()
  {
    const perProducte = new Map<string, Map<string, PriceEntry>>()
    for (const p of preus ?? []) {
      if (!mapaBotigues.has(p.storeId)) continue
      let perBotiga = perProducte.get(p.productId)
      if (!perBotiga) {
        perBotiga = new Map()
        perProducte.set(p.productId, perBotiga)
      }
      const actual = perBotiga.get(p.storeId)
      if (
        !actual ||
        p.data > actual.data ||
        (p.data === actual.data && p.updatedAt > actual.updatedAt)
      ) {
        perBotiga.set(p.storeId, p)
      }
    }
    for (const [productId, perBotiga] of perProducte) {
      if (storeIdSel) {
        const seu = perBotiga.get(storeIdSel)
        if (seu) ultimAlSuper.set(productId, seu)
        continue
      }
      let millor: { ppu: number; botiga: Store; data: string } | null = null
      for (const p of perBotiga.values()) {
        const ppu = preuPerUnitat(p.preu, p.packQty, p.packUnitat)
        if (ppu === null) continue
        if (!millor || ppu < millor.ppu) {
          millor = { ppu, botiga: mapaBotigues.get(p.storeId)!, data: p.data }
        }
      }
      if (millor) resumPreus.set(productId, { ...millor, botigues: perBotiga.size })
    }
  }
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
    const nom = producte?.nom ?? 'Producte esborrat'
    const resum = producte ? resumPreus.get(producte.id) : undefined
    const ultim = producte && botigaLlista ? ultimAlSuper.get(producte.id) : undefined
    let textXip = 'Posar preu'
    let titolXip: string | undefined
    if (producte && botigaLlista) {
      if (ultim) {
        const ppu = preuPerUnitat(ultim.preu, ultim.packQty, ultim.packUnitat)
        const packSimple = ultim.packQty === 1 && ultim.packUnitat === producte.unitatBase
        textXip =
          ppu !== null && !packSimple
            ? `${formatEUR(ultim.preu)} · ${formatPreuUnitat(ppu, producte.unitatBase)}`
            : formatEUR(ultim.preu)
        titolXip = `Últim preu a ${botigaLlista.nom}: ${formatData(ultim.data)}`
      } else {
        textXip = `Sense preu a ${botigaLlista.nom}`
      }
    } else if (producte && resum) {
      textXip = `${resum.botigues > 1 ? 'Des de ' : ''}${formatPreuUnitat(resum.ppu, producte.unitatBase)} · ${resum.botiga.nom}`
      titolXip = `Preu més barat: ${formatData(resum.data)}`
    }
    const tePreu = botigaLlista ? Boolean(ultim) : Boolean(resum)
    return (
      <li
        key={item.id}
        className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-white px-3 py-2.5 shadow-sm"
      >
        <button
          type="button"
          onClick={() => void actualitzarItem(item.id, { marcat: !item.marcat })}
          aria-label={item.marcat ? 'Desmarcar ítem' : 'Marcar com a comprat'}
          className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full border-2 transition ${
            item.marcat
              ? 'border-brand-600 bg-brand-600 text-white'
              : 'border-stone-300 bg-white text-transparent hover:border-brand-400'
          }`}
        >
          <Check className="h-5 w-5" strokeWidth={3} />
        </button>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => setEditant(item)}
            className="block w-full text-left"
          >
            <p
              className={`truncate text-sm font-medium ${
                item.marcat ? 'text-stone-400 line-through' : 'text-stone-900'
              }`}
            >
              {nom}
            </p>
            <p className="truncate text-xs text-stone-500">
              {formatQuantitat(item.quantitat, item.unitat)}
              {item.nota ? ` · ${item.nota}` : ''}
            </p>
          </button>
          {producte && (
            <button
              type="button"
              onClick={() => setAfegintPreuA(producte)}
              aria-label={`Afegir un preu a ${nom}`}
              title={titolXip}
              className={`mt-1.5 inline-flex max-w-full items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium transition ${
                tePreu
                  ? 'border-brand-200 bg-brand-50 text-brand-800 hover:border-brand-300'
                  : 'border-dashed border-stone-300 bg-white text-stone-500 hover:border-brand-300 hover:text-brand-700'
              }`}
            >
              <Tag className="h-3 w-3 shrink-0" />
              <span className="truncate">{textXip}</span>
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setEditant(item)}
          aria-label="Editar ítem"
          className="mt-0.5 shrink-0 rounded-full p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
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

      <label className="flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white px-3.5 py-2 shadow-sm">
        <BotigaIcon className="h-4 w-4 shrink-0 text-brand-700" />
        <span className="shrink-0 text-xs font-medium text-stone-600">Supermercat</span>
        <select
          aria-label="Supermercat de la llista"
          className="min-w-0 flex-1 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-right text-sm font-semibold text-stone-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
          value={storeIdSel}
          onChange={(e) => void assignarSupermercatLlista(llista.id, e.target.value || undefined)}
        >
          <option value="">Cap (comparar botigues)</option>
          {botiguesOrdenades.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nom}
            </option>
          ))}
        </select>
      </label>

      <div className="flex gap-2">
        <button
          type="button"
          className={`${btnPrimari} flex-1`}
          onClick={() => setAfegirObert(true)}
        >
          <Plus className="h-4 w-4" />
          Afegir ítems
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

      {afegirObert && (
        <AddItemSheet
          obert
          onTancar={() => setAfegirObert(false)}
          ws={ws}
          listId={llista.id}
          productes={productes ?? []}
        />
      )}

      <EscanejarSheet
        obert={escanejant}
        onTancar={() => setEscanejant(false)}
        ws={ws}
        listId={llista.id}
        productes={productes ?? []}
        botigues={botigues ?? []}
        storePreferit={storeIdSel || undefined}
      />

      {afegintPreuA && (
        <AddPriceSheet
          key={afegintPreuA.id}
          obert
          onTancar={() => setAfegintPreuA(null)}
          ws={ws}
          producte={afegintPreuA}
          botigues={botigues ?? []}
          storeInicial={botigaLlista?.id}
        />
      )}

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
