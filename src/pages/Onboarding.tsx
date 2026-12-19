import { CloudOff, KeyRound, Plus, ShoppingBasket } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { btnPrimari, btnSecundari, inputClass, labelClass } from '../components/ui'
import { crearEspai, unirEspai } from '../lib/accions'
import { teSupabase } from '../lib/supabase'

export function Onboarding({
  codiInicial,
  missatgeInicial,
}: {
  codiInicial?: string
  missatgeInicial?: string
}) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'inici' | 'crear' | 'unir'>(codiInicial ? 'unir' : 'inici')
  const [nom, setNom] = useState('Casa')
  const [codi, setCodi] = useState(codiInicial ?? '')
  const [error, setError] = useState(missatgeInicial ?? '')
  const [enviant, setEnviant] = useState(false)

  async function crear(e: FormEvent) {
    e.preventDefault()
    setEnviant(true)
    setError('')
    try {
      const ws = await crearEspai(nom)
      navigate(`/w/${ws.codi}`, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'ha pogut crear l'espai.")
      setEnviant(false)
    }
  }

  async function unir(e: FormEvent) {
    e.preventDefault()
    setEnviant(true)
    setError('')
    const res = await unirEspai(codi)
    if (res.ws) {
      navigate(`/w/${res.ws.codi}`, { replace: true })
    } else {
      setError(res.motiu ?? "No s'ha pogut unir a l'espai.")
      setEnviant(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center bg-stone-50 px-5 py-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-brand-600 text-white shadow-lg shadow-brand-600/20">
          <ShoppingBasket className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-stone-900">Cistella</h1>
        <p className="mt-2 max-w-sm text-sm text-stone-600">
          La llista de la compra compartida i l'historial de preus dels teus supermercats.
        </p>
      </div>

      <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm">
        {mode === 'inici' && (
          <div className="space-y-3">
            <button type="button" className={`${btnPrimari} w-full`} onClick={() => setMode('crear')}>
              <Plus className="h-4 w-4" />
              Crear un espai nou
            </button>
            <button type="button" className={`${btnSecundari} w-full`} onClick={() => setMode('unir')}>
              <KeyRound className="h-4 w-4" />
              Unir-me amb un codi
            </button>
            {!teSupabase && (
              <p className="flex items-start gap-2 rounded-xl bg-stone-100 px-3 py-2.5 text-xs text-stone-600">
                <CloudOff className="mt-0.5 h-4 w-4 shrink-0" />
                Encara no està connectat al núvol: les dades es guardaran només en aquest dispositiu.
              </p>
            )}
          </div>
        )}

        {mode === 'crear' && (
          <form onSubmit={crear} className="space-y-4">
            <div>
              <label className={labelClass} htmlFor="nom-espai">
                Nom de l'espai
              </label>
              <input
                id="nom-espai"
                className={inputClass}
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                placeholder="Casa"
                maxLength={40}
                autoFocus
              />
              <p className="mt-1 text-xs text-stone-500">
                Pots posar-hi «Casa», «Pis», «Família»… El codi per compartir-lo es generarà sol.
              </p>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                className={`${btnSecundari} flex-1`}
                onClick={() => {
                  setMode('inici')
                  setError('')
                }}
              >
                Enrere
              </button>
              <button type="submit" className={`${btnPrimari} flex-1`} disabled={enviant}>
                {enviant ? 'Creant…' : 'Crear espai'}
              </button>
            </div>
          </form>
        )}

        {mode === 'unir' && (
          <form onSubmit={unir} className="space-y-4">
            <div>
              <label className={labelClass} htmlFor="codi-espai">
                Codi de l'espai
              </label>
              <input
                id="codi-espai"
                className={`${inputClass} text-center font-mono text-lg tracking-[0.3em]`}
                value={codi}
                onChange={(e) => setCodi(e.target.value.toLowerCase().replace(/[^a-z0-9]/g, ''))}
                placeholder="a7f3k9"
                maxLength={12}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                autoFocus={!codiInicial}
              />
              <p className="mt-1 text-xs text-stone-500">
                És el codi de 6 caràcters que surt a l'enllaç de l'espai.
              </p>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                className={`${btnSecundari} flex-1`}
                onClick={() => {
                  setMode('inici')
                  setError('')
                }}
              >
                Enrere
              </button>
              <button type="submit" className={`${btnPrimari} flex-1`} disabled={enviant}>
                {enviant ? 'Comprovant…' : 'Unir-me'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
