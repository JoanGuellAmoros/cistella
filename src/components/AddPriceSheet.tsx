import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { afegirPreu } from '../lib/accions'
import { avuiISO, parseNumero } from '../lib/format'
import { puntuacioCoincidencia } from '../lib/ocr/cataleg'
import type { ResultatOcr } from '../lib/ocr/motor'
import {
  formatNumeroInput,
  parsejarEtiqueta,
  unitatBaseDeFormat,
  type EtiquetaLlegida,
} from '../lib/ocr/parseig'
import { llegirUltimSupermercat, recordarUltimSupermercat } from '../lib/ultimSupermercat'
import {
  etiquetaUnitat,
  formatPack,
  formatPreuUnitat,
  preuPerUnitat,
  unitatsCompatibles,
} from '../lib/units'
import type { Product, Store, Unitat, Workspace } from '../types'
import { CapturaFotoOcr } from './CapturaFotoOcr'
import { Sheet } from './Sheet'
import { btnPrimari, inputClass, labelClass } from './ui'

/**
 * Fulla per afegir un preu a un producte: a mà o llegint una etiqueta amb la càmera.
 * Es munta de nou cada cop que s'obre (estat net) i proposa l'últim supermercat utilitzat.
 */
export function AddPriceSheet({
  obert,
  onTancar,
  ws,
  producte,
  botigues,
  storeInicial,
}: {
  obert: boolean
  onTancar: () => void
  ws: Workspace
  producte: Product
  botigues: Store[]
  /** Supermercat proposat (p. ex. el de la llista); si no és vàlid es fa servir l'últim utilitzat. */
  storeInicial?: string
}) {
  const compatibles = useMemo(() => unitatsCompatibles(producte.unitatBase), [producte.unitatBase])
  const ordenades = useMemo(
    () => [...botigues].sort((a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'ca')),
    [botigues],
  )
  const [storeId, setStoreId] = useState('')
  const [recordat, setRecordat] = useState<string | null>(null)
  const [preu, setPreu] = useState('')
  const [packQty, setPackQty] = useState('1')
  const [packUnitat, setPackUnitat] = useState<Unitat>(compatibles[0] ?? 'unitat')
  const [data, setData] = useState(avuiISO())
  const [nota, setNota] = useState('')
  const [error, setError] = useState('')
  const [desant, setDesant] = useState(false)
  const [llegit, setLlegit] = useState<EtiquetaLlegida | null>(null)
  const [veureText, setVeureText] = useState(false)
  const [avisFormat, setAvisFormat] = useState('')
  const [codiFoto, setCodiFoto] = useState(0)

  useEffect(() => {
    let actiu = true
    void llegirUltimSupermercat().then((id) => {
      if (actiu && id) setRecordat(id)
    })
    return () => {
      actiu = false
    }
  }, [])

  const storeInicialValid =
    storeInicial && ordenades.some((s) => s.id === storeInicial) ? storeInicial : undefined
  const botigaSel =
    storeId ||
    storeInicialValid ||
    (recordat && ordenades.some((s) => s.id === recordat) ? recordat : ordenades[0]?.id || '')
  const preuNum = parseNumero(preu)
  const qtyNum = parseNumero(packQty)
  const ppu =
    preuNum !== null && qtyNum !== null && qtyNum > 0
      ? preuPerUnitat(preuNum, qtyNum, compatibles.includes(packUnitat) ? packUnitat : compatibles[0])
      : null

  function aplicarFoto(resultat: ResultatOcr) {
    const et = parsejarEtiqueta(resultat.linies)
    setLlegit(et)
    setVeureText(false)
    setError('')
    if (et.preus.length > 0) setPreu(formatNumeroInput(et.preus[0].valor))

    let avis = ''
    if (et.format) {
      const baseFormat = unitatBaseDeFormat(et.format)
      if (baseFormat === producte.unitatBase && compatibles.includes(et.format.unitat)) {
        setPackQty(formatNumeroInput(et.format.qty, 3).replace(/,?0+$/, '') || '1')
        if (compatibles.includes(et.format.unitat)) setPackUnitat(et.format.unitat)
      } else {
        avis = `A la foto s'hi llegeix un format de ${formatPack(et.format.qty, et.format.unitat)}, però aquest producte es mesura en ${etiquetaUnitat(producte.unitatBase)}. Revisa la mida del pack.`
      }
    }

    const avisos: string[] = []
    if (avis) avisos.push(avis)
    if (et.preus.length === 0) {
      avisos.push("No s'ha reconegut cap preu. Escriu-lo a mà mirant la foto.")
    }
    if (et.nom && puntuacioCoincidencia(et.nom, producte.nom) < 0.45) {
      avisos.push(
        `El nom llegit («${et.nom}») no s'assembla gaire a «${producte.nom}». Comprova que sigui el mateix producte.`,
      )
    }
    setAvisFormat(avisos.join(' '))
  }

  function triarPreu(valor: number) {
    setPreu(formatNumeroInput(valor))
  }

  async function desar(e: FormEvent) {
    e.preventDefault()
    if (!botigaSel) {
      setError('Cal un supermercat.')
      return
    }
    if (preuNum === null || preuNum <= 0) {
      setError('El preu ha de ser un número més gran que zero.')
      return
    }
    if (qtyNum === null || qtyNum <= 0) {
      setError('La mida del pack ha de ser més gran que zero.')
      return
    }
    if (!data) {
      setError('Indica la data.')
      return
    }
    setDesant(true)
    try {
      await afegirPreu(ws, {
        productId: producte.id,
        storeId: botigaSel,
        preu: Math.round(preuNum * 100) / 100,
        packQty: qtyNum,
        packUnitat: compatibles.includes(packUnitat) ? packUnitat : compatibles[0],
        data,
        nota: nota.trim() || undefined,
      })
      await recordarUltimSupermercat(botigaSel)
      onTancar()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'ha pogut desar el preu.")
    } finally {
      setDesant(false)
    }
  }

  return (
    <Sheet obert={obert} onTancar={onTancar} titol={`Afegir preu · ${producte.nom}`}>
      <form onSubmit={desar} className="space-y-4">
        <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
            Llegir el preu d’una foto
          </p>
          {llegit ? (
            <div className="space-y-2.5">
              <div className="space-y-1.5 rounded-xl bg-white px-3.5 py-3 text-xs leading-relaxed text-stone-600">
                {llegit.nom && (
                  <p>
                    Producte llegit:{' '}
                    <strong className="text-stone-900">{llegit.nom}</strong>
                  </p>
                )}
                {llegit.preus.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    <span>Preu:</span>
                    {llegit.preus.map((p) => {
                      const actiu = preuNum !== null && Math.abs(preuNum - p.valor) < 0.005
                      return (
                        <button
                          key={p.valor}
                          type="button"
                          onClick={() => triarPreu(p.valor)}
                          className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
                            actiu
                              ? 'border-brand-600 bg-brand-600 text-white'
                              : 'border-stone-300 bg-white text-stone-700 hover:border-brand-400'
                          }`}
                        >
                          {p.text}
                        </button>
                      )
                    })}
                  </div>
                )}
                {llegit.format && (
                  <p>
                    Format:{' '}
                    <strong className="text-stone-900">
                      {formatPack(llegit.format.qty, llegit.format.unitat)}
                    </strong>
                  </p>
                )}
              </div>
              {avisFormat && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
                  {avisFormat}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <button
                  type="button"
                  onClick={() => setVeureText((v) => !v)}
                  className="text-xs font-medium text-stone-600 underline underline-offset-2"
                >
                  {veureText ? 'Amagar el text llegit' : 'Veure el text llegit'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLlegit(null)
                    setAvisFormat('')
                    setVeureText(false)
                    setCodiFoto((c) => c + 1)
                  }}
                  className="text-xs font-medium text-stone-600 underline underline-offset-2"
                >
                  Tornar a fer la foto
                </button>
              </div>
              {veureText && (
                <pre className="max-h-32 overflow-auto whitespace-pre-wrap rounded-xl bg-white p-3 text-[11px] leading-relaxed text-stone-600">
                  {llegit.text || '(cap text)'}
                </pre>
              )}
            </div>
          ) : (
            <CapturaFotoOcr
              key={codiFoto}
              mode="etiqueta"
              onResultat={aplicarFoto}
              descripcio="Fes una foto de l’etiqueta del prestatge i s’ompliran el preu i el format. Sempre els pots corregir abans de desar."
            />
          )}
        </div>

        <label className="block">
          <span className={labelClass}>Supermercat</span>
          <select
            className={inputClass}
            aria-label="Supermercat"
            value={botigaSel}
            onChange={(e) => setStoreId(e.target.value)}
          >
            {ordenades.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nom}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className={labelClass}>Preu (€)</span>
            <input
              className={inputClass}
              value={preu}
              onChange={(e) => setPreu(e.target.value)}
              inputMode="decimal"
              placeholder="0,00"
              autoFocus
            />
          </label>
          <label className="block">
            <span className={labelClass}>Data</span>
            <input
              type="date"
              className={inputClass}
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </label>
        </div>

        <div className="grid grid-cols-[1fr_120px] gap-3">
          <label className="block">
            <span className={labelClass}>Mida del pack</span>
            <input
              className={inputClass}
              value={packQty}
              onChange={(e) => setPackQty(e.target.value)}
              inputMode="decimal"
              placeholder="1"
            />
          </label>
          <label className="block">
            <span className={labelClass}>Unitat</span>
            <select
              className={inputClass}
              aria-label="Unitat del pack"
              value={compatibles.includes(packUnitat) ? packUnitat : compatibles[0]}
              onChange={(e) => setPackUnitat(e.target.value as Unitat)}
            >
              {compatibles.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </label>
        </div>

        {ppu !== null && (
          <p className="rounded-xl bg-brand-50 px-3.5 py-2.5 text-sm text-brand-800">
            Surts a <strong>{formatPreuUnitat(ppu, producte.unitatBase)}</strong>
          </p>
        )}

        <label className="block">
          <span className={labelClass}>Nota (opcional)</span>
          <input
            className={inputClass}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Oferta, marca, format…"
            maxLength={120}
          />
        </label>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className={`${btnPrimari} w-full`} disabled={desant}>
          {desant ? 'Desant…' : 'Desar preu'}
        </button>
      </form>
    </Sheet>
  )
}
