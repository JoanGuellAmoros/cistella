import { useLiveQuery } from 'dexie-react-hooks'
import {
  Check,
  Copy,
  Download,
  LogOut,
  Pencil,
  RefreshCw,
  Trash2,
  TriangleAlert,
  Upload,
} from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sheet } from '../components/Sheet'
import {
  btnPerill,
  btnPrimari,
  btnSecundari,
  inputClass,
  labelClass,
} from '../components/ui'
import { canviarNomEspai, linkEspai } from '../lib/accions'
import { db } from '../lib/db'
import {
  descarregarJson,
  esborrarDadesLocals,
  exportarBackup,
  importarBackup,
} from '../lib/export'
import { avuiISO, faEstona } from '../lib/format'
import { sincronitzar, useSyncInfo } from '../lib/sync'
import { teSupabase } from '../lib/supabase'
import { useWorkspace } from '../lib/workspaceContext'

export function SettingsPage() {
  const ws = useWorkspace()
  const navigate = useNavigate()
  const info = useSyncInfo()

  const [copiat, setCopiat] = useState(false)
  const [missatge, setMissatge] = useState('')
  const [error, setError] = useState('')
  const [renombrant, setRenombrant] = useState(false)
  const [nouNom, setNouNom] = useState(ws.nom)
  const [esborrant, setEsborrant] = useState(false)

  const comptes = useLiveQuery(async () => {
    const [botigues, productes, preus, llistes] = await Promise.all([
      db.stores.where('workspaceId').equals(ws.id).toArray(),
      db.products.where('workspaceId').equals(ws.id).toArray(),
      db.prices.where('workspaceId').equals(ws.id).toArray(),
      db.lists.where('workspaceId').equals(ws.id).toArray(),
    ])
    return {
      botigues: botigues.filter((s) => !s.deletedAt).length,
      productes: productes.filter((p) => !p.deletedAt).length,
      preus: preus.filter((p) => !p.deletedAt).length,
      llistes: llistes.filter((l) => !l.deletedAt).length,
    }
  }, [ws.id])

  const enllac = linkEspai(ws)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(enllac)
      setCopiat(true)
      window.setTimeout(() => setCopiat(false), 2000)
    } catch {
      window.prompt("Copia l'enllaç:", enllac)
    }
  }

  async function exportar() {
    setError('')
    setMissatge('')
    try {
      const backup = await exportarBackup(ws)
      descarregarJson(backup, `cistella-${ws.codi}-${avuiISO()}.json`)
      setMissatge('Còpia de seguretat exportada.')
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'ha pogut exportar.")
    }
  }

  async function importar(e: ChangeEvent<HTMLInputElement>) {
    const fitxer = e.target.files?.[0]
    e.target.value = ''
    if (!fitxer) return
    setError('')
    setMissatge('')
    try {
      const text = await fitxer.text()
      const res = await importarBackup(ws, text)
      setMissatge(`Importats ${res.importades} registres.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'ha pogut importar el fitxer.")
    }
  }

  async function desarNom(e: FormEvent) {
    e.preventDefault()
    if (!nouNom.trim()) return
    await canviarNomEspai(ws, nouNom)
    setRenombrant(false)
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">Ajustos</h1>
        <p className="text-sm text-stone-500">Espai, sincronització i còpies de seguretat</p>
      </div>

      {/* Espai */}
      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Espai</p>
            <h2 className="mt-0.5 truncate text-lg font-bold text-stone-900">{ws.nom}</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setNouNom(ws.nom)
              setRenombrant(true)
            }}
            aria-label="Canviar el nom de l'espai"
            className="rounded-full p-2 text-stone-500 transition hover:bg-stone-100 hover:text-stone-800"
          >
            <Pencil className="h-4 w-4" />
          </button>
        </div>

        <div>
          <p className="mb-1.5 text-xs font-medium text-stone-500">Codi per compartir</p>
          <div className="flex items-center gap-2">
            <code className="flex-1 truncate rounded-xl bg-stone-100 px-3.5 py-2.5 text-center font-mono text-lg font-semibold tracking-[0.3em] text-stone-800">
              {ws.codi}
            </code>
            <button
              type="button"
              onClick={() => void copiar()}
              className={`${btnSecundari} shrink-0 px-3.5`}
              aria-label="Copiar enllaç"
            >
              {copiat ? <Check className="h-4 w-4 text-brand-600" /> : <Copy className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-stone-500">
            {copiat ? 'Enllaç copiat!' : "Passa l'enllaç o el codi a qui vulguis que comparteixi la llista."}
          </p>
        </div>

        {comptes && (
          <div className="grid grid-cols-4 gap-2 border-t border-stone-100 pt-3 text-center">
            {[
              ['botigues', 'supermercats'],
              ['productes', 'productes'],
              ['preus', 'preus'],
              ['llistes', 'llistes'],
            ].map(([clau, etiqueta]) => (
              <div key={clau} className="rounded-xl bg-stone-50 py-2">
                <p className="text-lg font-bold text-stone-900">
                  {comptes[clau as keyof typeof comptes]}
                </p>
                <p className="text-[11px] text-stone-500">{etiqueta}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sincronització */}
      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          Sincronització
        </p>
        {teSupabase ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-stone-900">
                  {info.estat === 'sincronitzant'
                    ? 'Sincronitzant…'
                    : info.estat === 'offline' || !navigator.onLine
                      ? 'Sense connexió'
                      : info.estat === 'error'
                        ? 'Error de sincronització'
                        : info.pendents > 0
                          ? `${info.pendents} canvis pendents`
                          : 'Tot sincronitzat'}
                </p>
                <p className="text-xs text-stone-500">
                  {info.ultimaSincro
                    ? `Última sincronització: ${faEstona(info.ultimaSincro)}`
                    : 'Encara no s\u2019ha sincronitzat'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void sincronitzar(ws)}
                className={`${btnSecundari} shrink-0 px-3 py-2`}
              >
                <RefreshCw
                  className={`h-4 w-4 ${info.estat === 'sincronitzant' ? 'animate-spin' : ''}`}
                />
                Ara
              </button>
            </div>
            {info.estat === 'error' && info.error && (
              <p className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs text-red-700">
                <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="break-words">{info.error}</span>
              </p>
            )}
          </>
        ) : (
          <p className="rounded-xl bg-stone-100 px-3.5 py-3 text-xs leading-relaxed text-stone-600">
            Aquesta versió funciona <strong>en mode local</strong>: totes les dades es guarden
            només en aquest dispositiu. Quan configuris el projecte de Supabase (variables
            <code className="mx-1 rounded bg-white px-1 py-0.5">VITE_SUPABASE_URL</code> i
            <code className="mx-1 rounded bg-white px-1 py-0.5">VITE_SUPABASE_ANON_KEY</code>),
            la llista i els preus se sincronitzaran entre dispositius.
          </p>
        )}
      </section>

      {/* Còpia de seguretat */}
      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          Còpia de seguretat
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={btnSecundari} onClick={() => void exportar()}>
            <Download className="h-4 w-4" />
            Exporta JSON
          </button>
          <label className={`${btnSecundari} cursor-pointer`}>
            <Upload className="h-4 w-4" />
            Importa JSON
            <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => void importar(e)} />
          </label>
        </div>
        {missatge && <p className="text-sm text-brand-700">{missatge}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
        <p className="text-xs text-stone-500">
          Exporta tota la informació de l'espai en un fitxer. Serveix de còpia de seguretat o per
          portar-la a un altre dispositiu.
        </p>
      </section>

      {/* Zona perillosa */}
      <section className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
          Aquest dispositiu
        </p>
        <div className="grid gap-2">
          <button
            type="button"
            className={btnSecundari}
            onClick={() => navigate('/')}
          >
            <LogOut className="h-4 w-4" />
            Tanca l'espai en aquest dispositiu
          </button>
          <button type="button" className={btnPerill} onClick={() => setEsborrant(true)}>
            <Trash2 className="h-4 w-4" />
            Esborra les dades locals
          </button>
        </div>
        <p className="text-xs text-stone-500">
          Tancar l'espai no esborra res: el pots tornar a obrir amb el codi. Esborrar les dades
          locals elimina la còpia d'aquest dispositiu (si està sincronitzat, es tornarà a baixar en
          obrir-lo amb el codi).
        </p>
      </section>

      <p className="pb-2 text-center text-[11px] text-stone-400">
        Cistella · els teus preus, a mà · versió 0.1
      </p>

      <Sheet
        obert={renombrant}
        onTancar={() => setRenombrant(false)}
        titol="Nom de l'espai"
      >
        <form onSubmit={desarNom} className="space-y-4">
          <label className="block">
            <span className={labelClass}>Nom</span>
            <input
              className={inputClass}
              value={nouNom}
              onChange={(e) => setNouNom(e.target.value)}
              maxLength={40}
              autoFocus
            />
          </label>
          <button type="submit" className={`${btnPrimari} w-full`} disabled={!nouNom.trim()}>
            Desar
          </button>
        </form>
      </Sheet>

      <Sheet
        obert={esborrant}
        onTancar={() => setEsborrant(false)}
        titol="Esborrar les dades locals"
      >
        <div className="space-y-4">
          <p className="text-sm text-stone-600">
            S'esborraran totes les dades de Cistella guardades en aquest dispositiu. Si l'espai
            està sincronitzat amb el núvol, el podràs recuperar obrint-lo amb el codi{' '}
            <span className="font-mono font-semibold">{ws.codi}</span>.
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
                await esborrarDadesLocals()
                navigate('/', { replace: true })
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
