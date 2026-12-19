import { useLiveQuery } from 'dexie-react-hooks'
import {
  ChevronLeft,
  Package,
  Pencil,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { AddPriceSheet } from '../components/AddPriceSheet'
import { Sheet } from '../components/Sheet'
import {
  Buid,
  btnPerill,
  btnPrimari,
  btnSecundari,
  inputClass,
  labelClass,
} from '../components/ui'
import {
  actualitzarProducte,
  esborrarPreu,
  esborrarProducte,
} from '../lib/accions'
import { db } from '../lib/db'
import { formatData, formatEUR } from '../lib/format'
import {
  etiquetaUnitat,
  formatPack,
  formatPreuUnitat,
  preuPerUnitat,
  UNITATS_BASE,
} from '../lib/units'
import { useWorkspace } from '../lib/workspaceContext'
import type { PriceEntry, Product, UnitatBase } from '../types'

export function ProductDetailPage() {
  const ws = useWorkspace()
  const navigate = useNavigate()
  const { productId = '' } = useParams()

  const producte = useLiveQuery(async () => (await db.products.get(productId)) ?? null, [productId])
  const preus = useLiveQuery(
    async () =>
      (await db.prices.where('productId').equals(productId).toArray()).filter((p) => !p.deletedAt),
    [productId],
  )
  const botigues = useLiveQuery(
    async () =>
      (await db.stores.where('workspaceId').equals(ws.id).toArray()).filter((s) => !s.deletedAt),
    [ws.id],
  )

  const [afegirPreuObert, setAfegirPreuObert] = useState(false)
  const [editant, setEditant] = useState(false)
  const [esborrant, setEsborrant] = useState(false)

  if (producte === undefined) {
    return <p className="py-10 text-center text-sm text-stone-500">Carregant…</p>
  }
  if (producte === null || producte.deletedAt) {
    return (
      <div className="space-y-4">
        <Link
          to={`/w/${ws.codi}/productes`}
          className="inline-flex items-center gap-1 text-sm font-medium text-stone-600"
        >
          <ChevronLeft className="h-4 w-4" /> Tornar als productes
        </Link>
        <Buid
          icona={<Package className="h-6 w-6" />}
          titol="Producte no trobat"
          text="Aquest producte s'ha esborrat o no existeix."
        />
      </div>
    )
  }

  const mapaBotigues = new Map((botigues ?? []).map((s) => [s.id, s]))
  const valids = (preus ?? []).filter((p) => mapaBotigues.has(p.storeId))

  const perBotiga = new Map<string, PriceEntry>()
  for (const p of valids) {
    const actual = perBotiga.get(p.storeId)
    if (
      !actual ||
      p.data > actual.data ||
      (p.data === actual.data && p.updatedAt > actual.updatedAt)
    ) {
      perBotiga.set(p.storeId, p)
    }
  }
  const comparativa = [...perBotiga.values()]
    .map((p) => ({ ...p, ppu: preuPerUnitat(p.preu, p.packQty, p.packUnitat) }))
    .sort((a, b) => (a.ppu ?? Infinity) - (b.ppu ?? Infinity))

  const historial = [...(preus ?? [])].sort(
    (a, b) => b.data.localeCompare(a.data) || b.updatedAt.localeCompare(a.updatedAt),
  )

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-1">
          <Link
            to={`/w/${ws.codi}/productes`}
            className="-ml-2 mt-0.5 rounded-full p-2 text-stone-600 transition hover:bg-stone-200/60"
            aria-label="Tornar als productes"
          >
            <ChevronLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-xl font-bold leading-tight tracking-tight text-stone-900">
              {producte.nom}
            </h1>
            <p className="mt-0.5 text-xs text-stone-500">
              Unitat base: {etiquetaUnitat(producte.unitatBase)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          <button
            type="button"
            onClick={() => setEditant(true)}
            aria-label="Editar producte"
            className="rounded-full p-2 text-stone-500 transition hover:bg-stone-200/60 hover:text-stone-800"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setEsborrant(true)}
            aria-label="Esborrar producte"
            className="rounded-full p-2 text-stone-500 transition hover:bg-red-50 hover:text-red-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <button
        type="button"
        className={`${btnPrimari} w-full`}
        onClick={() => setAfegirPreuObert(true)}
        disabled={(botigues ?? []).length === 0}
      >
        <Plus className="h-4 w-4" />
        Afegir preu
      </button>
      {(botigues ?? []).length === 0 && (
        <p className="text-xs text-stone-500">
          Primer has de tenir algun supermercat creat a la pestanya «Supermercats».
        </p>
      )}

      <section className="space-y-2">
        <h2 className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
          <Tag className="h-3.5 w-3.5" />
          Preu actual per supermercat
        </h2>
        {comparativa.length === 0 ? (
          <Buid
            icona={<Tag className="h-6 w-6" />}
            titol="Encara no hi ha preus"
            text="Quan siguis al súper, afegeix-hi el preu que has vist. Es guardarà a l'historial."
          />
        ) : (
          <ul className="space-y-2">
            {comparativa.map((p, index) => {
              const botiga = mapaBotigues.get(p.storeId)!
              return (
                <li
                  key={p.storeId}
                  className={`rounded-2xl border bg-white p-3.5 shadow-sm ${
                    index === 0 && comparativa.length > 1
                      ? 'border-brand-300 ring-1 ring-brand-200'
                      : 'border-stone-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{ backgroundColor: botiga.color }}
                      />
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 truncate text-sm font-semibold text-stone-900">
                          {botiga.nom}
                          {index === 0 && comparativa.length > 1 && (
                            <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brand-700">
                              Més barat
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-stone-500">
                          {formatPack(p.packQty, p.packUnitat)} · {formatData(p.data)}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-bold text-stone-900">{formatEUR(p.preu)}</p>
                      {p.ppu !== null && (
                        <p className="text-xs text-stone-500">
                          {formatPreuUnitat(p.ppu, producte.unitatBase)}
                        </p>
                      )}
                    </div>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {historial.length > 0 && (
        <section className="space-y-2">
          <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-stone-500">
            Historial de preus ({historial.length})
          </h2>
          <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            {historial.map((p) => {
              const botiga = mapaBotigues.get(p.storeId)
              const ppu = preuPerUnitat(p.preu, p.packQty, p.packUnitat)
              return (
                <li key={p.id} className="flex items-center gap-3 px-3.5 py-3">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: botiga?.color ?? '#a8a29e' }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-stone-900">
                      {botiga?.nom ?? 'Supermercat esborrat'}
                    </p>
                    <p className="text-xs text-stone-500">
                      {formatData(p.data)} · {formatPack(p.packQty, p.packUnitat)}
                      {ppu !== null ? ` · ${formatPreuUnitat(ppu, producte.unitatBase)}` : ''}
                      {p.nota ? ` · ${p.nota}` : ''}
                    </p>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-stone-900">
                    {formatEUR(p.preu)}
                  </p>
                  <button
                    type="button"
                    aria-label="Esborrar preu"
                    onClick={() => void esborrarPreu(p.id)}
                    className="rounded-full p-1.5 text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {afegirPreuObert && (
        <AddPriceSheet
          obert
          onTancar={() => setAfegirPreuObert(false)}
          ws={ws}
          producte={producte}
          botigues={botigues ?? []}
        />
      )}

      {editant && (
        <EditProductSheet
          producte={producte}
          onTancar={() => setEditant(false)}
        />
      )}

      <Sheet obert={esborrant} onTancar={() => setEsborrant(false)} titol="Esborrar el producte">
        <div className="space-y-4">
          <p className="text-sm text-stone-600">
            S'esborrarà «{producte.nom}» del catàleg. Els preus que li havies posat es conservaran
            a la base de dades però deixaran de ser visibles.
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
                await esborrarProducte(producte.id)
                navigate(`/w/${ws.codi}/productes`, { replace: true })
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

function EditProductSheet({
  producte,
  onTancar,
}: {
  producte: Product
  onTancar: () => void
}) {
  const [nom, setNom] = useState(producte.nom)
  const [base, setBase] = useState<UnitatBase>(producte.unitatBase)
  const [error, setError] = useState('')

  async function desar(e: FormEvent) {
    e.preventDefault()
    if (!nom.trim()) {
      setError('El nom no pot ser buit.')
      return
    }
    await actualitzarProducte(producte.id, { nom: nom.trim(), unitatBase: base })
    onTancar()
  }

  return (
    <Sheet obert onTancar={onTancar} titol="Editar producte">
      <form onSubmit={desar} className="space-y-4">
        <label className="block">
          <span className={labelClass}>Nom del producte</span>
          <input
            className={inputClass}
            value={nom}
            onChange={(e) => setNom(e.target.value)}
            maxLength={80}
            autoFocus
          />
        </label>
        <div>
          <span className={labelClass}>Unitat base</span>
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
          {base !== producte.unitatBase && (
            <p className="mt-1.5 text-xs text-amber-700">
              Canviar la unitat base no converteix els preus ja registrats; revisa'ls si cal.
            </p>
          )}
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className={`${btnPrimari} w-full`}>
          Desar canvis
        </button>
      </form>
    </Sheet>
  )
}
