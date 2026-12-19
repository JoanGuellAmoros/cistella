import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Pencil, Plus, Store, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Sheet } from '../components/Sheet'
import { Buid, btnPrimari, inputClass, labelClass } from '../components/ui'
import {
  actualitzarSupermercat,
  COLORS_SUPER,
  crearSupermercat,
  esborrarSupermercat,
} from '../lib/accions'
import { db } from '../lib/db'
import { useWorkspace } from '../lib/workspaceContext'
import type { Store as Botiga } from '../types'

export function StoresPage() {
  const ws = useWorkspace()
  const botigues = useLiveQuery(
    async () =>
      (await db.stores.where('workspaceId').equals(ws.id).toArray()).filter((s) => !s.deletedAt),
    [ws.id],
  )

  const [obert, setObert] = useState(false)
  const [editant, setEditant] = useState<Botiga | null>(null)
  const [nom, setNom] = useState('')
  const [color, setColor] = useState(COLORS_SUPER[0])
  const [error, setError] = useState('')

  const ordenades = [...(botigues ?? [])].sort(
    (a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'ca'),
  )

  function obrirNou() {
    setEditant(null)
    setNom('')
    setColor(COLORS_SUPER[Math.floor(Math.random() * COLORS_SUPER.length)])
    setError('')
    setObert(true)
  }

  function obrirEdicio(s: Botiga) {
    setEditant(s)
    setNom(s.nom)
    setColor(s.color)
    setError('')
    setObert(true)
  }

  async function desar(e: FormEvent) {
    e.preventDefault()
    if (!nom.trim()) {
      setError('Escriu un nom per al supermercat.')
      return
    }
    if (editant) {
      await actualitzarSupermercat(editant.id, { nom: nom.trim(), color })
    } else {
      await crearSupermercat(ws, nom, color)
    }
    setObert(false)
  }

  async function esborrar(s: Botiga) {
    const ok = window.confirm(
      `Vols esborrar «${s.nom}»? Els preus que hi tinguis registrats es conservaran però deixaran de mostrar-se.`,
    )
    if (ok) await esborrarSupermercat(s.id)
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Supermercats</h1>
        <p className="text-sm text-stone-500">Els llocs on compres habitualment</p>
      </div>

      <button type="button" className={`${btnPrimari} w-full`} onClick={obrirNou}>
        <Plus className="h-4 w-4" />
        Nou supermercat
      </button>

      {botigues !== undefined &&
        (ordenades.length === 0 ? (
          <Buid
            icona={<Store className="h-6 w-6" />}
            titol="Cap supermercat"
            text="Afegeix les botigues on compres per poder-hi comparar preus."
          />
        ) : (
          <ul className="space-y-2">
            {ordenades.map((s) => (
              <li
                key={s.id}
                className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white px-3.5 py-3 shadow-sm"
              >
                <span
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white"
                  style={{ backgroundColor: s.color }}
                >
                  <Store className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-stone-900">
                  {s.nom}
                </span>
                <button
                  type="button"
                  onClick={() => obrirEdicio(s)}
                  aria-label={`Editar ${s.nom}`}
                  className="rounded-full p-2 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void esborrar(s)}
                  aria-label={`Esborrar ${s.nom}`}
                  className="rounded-full p-2 text-stone-400 transition hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        ))}

      <Sheet
        obert={obert}
        onTancar={() => setObert(false)}
        titol={editant ? 'Editar supermercat' : 'Nou supermercat'}
      >
        <form onSubmit={desar} className="space-y-4">
          <label className="block">
            <span className={labelClass}>Nom</span>
            <input
              className={inputClass}
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              placeholder="Supermercat del barri"
              maxLength={50}
              autoFocus
            />
          </label>
          <div>
            <span className={labelClass}>Color</span>
            <div className="grid grid-cols-5 gap-2.5">
              {COLORS_SUPER.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  aria-label={`Color ${c}`}
                  className={`grid aspect-square place-items-center rounded-xl transition ${
                    color === c ? 'ring-2 ring-stone-900 ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: c }}
                >
                  {color === c && <Check className="h-5 w-5 text-white" strokeWidth={3} />}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button type="submit" className={`${btnPrimari} w-full`} disabled={!nom.trim()}>
            {editant ? 'Desar canvis' : 'Crear supermercat'}
          </button>
        </form>
      </Sheet>
    </div>
  )
}
