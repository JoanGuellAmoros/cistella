import { Camera, Image as ImageIcon, Loader2, X } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { esCancelacio, reconeixerImatge, type ProgresOcr, type ResultatOcr } from '../lib/ocr/motor'
import { btnSecundari } from './ui'

/**
 * Botons per fer una foto o triar una imatge i llegir-ne el text amb OCR.
 * Mentre processa mostra la previsualització, el progrés i un botó per cancel·lar.
 */
export function CapturaFotoOcr({
  onResultat,
  mode = 'etiqueta',
  descripcio = 'Enquadra l’etiqueta o el tiquet recte, amb bona llum i que el text es vegi gran.',
}: {
  onResultat: (resultat: ResultatOcr) => void
  mode?: 'etiqueta' | 'tiquet'
  descripcio?: string
}) {
  const inputCamera = useRef<HTMLInputElement>(null)
  const inputGaleria = useRef<HTMLInputElement>(null)
  const controlRef = useRef<AbortController | null>(null)
  const urlRef = useRef<string | null>(null)

  const [processant, setProcessant] = useState(false)
  const [previsualitzacio, setPrevisualitzacio] = useState<string | null>(null)
  const [progres, setProgres] = useState<ProgresOcr | null>(null)
  const [error, setError] = useState('')

  function netejarUrl() {
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }

  useEffect(() => {
    return () => {
      controlRef.current?.abort()
      netejarUrl()
    }
  }, [])

  async function processar(e: ChangeEvent<HTMLInputElement>) {
    const fitxer = e.target.files?.[0]
    e.target.value = ''
    if (!fitxer) return
    setError('')
    setProgres(null)
    netejarUrl()
    const url = URL.createObjectURL(fitxer)
    urlRef.current = url
    setPrevisualitzacio(url)
    setProcessant(true)

    const control = new AbortController()
    controlRef.current = control
    try {
      const resultat = await reconeixerImatge(fitxer, {
        signal: control.signal,
        mode,
        onProgres: (p) => {
          if (!control.signal.aborted) setProgres(p)
        },
      })
      if (!control.signal.aborted) onResultat(resultat)
    } catch (err) {
      if (!esCancelacio(err)) {
        setError(
          err instanceof Error ? err.message : "No s'ha pogut llegir la foto. Torna-ho a provar.",
        )
      }
    } finally {
      if (controlRef.current === control) controlRef.current = null
      netejarUrl()
      setPrevisualitzacio(null)
      setProcessant(false)
      setProgres(null)
    }
  }

  function cancelar() {
    controlRef.current?.abort()
  }

  if (processant) {
    const percentatge =
      progres?.fase === 'lectura' ? Math.max(0, Math.min(100, Math.round(progres.progres * 100))) : 0
    return (
      <div className="space-y-3 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
        {previsualitzacio && (
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <img
              src={previsualitzacio}
              alt="Foto seleccionada"
              className="mx-auto max-h-56 w-auto object-contain"
            />
          </div>
        )}
        <div className="flex items-center gap-2 text-sm font-medium text-stone-800">
          <Loader2 className="h-4 w-4 shrink-0 animate-spin text-brand-600" />
          <span>{progres?.missatge ?? 'Preparant la foto…'}</span>
          {progres?.fase === 'lectura' && percentatge > 0 && (
            <span className="ml-auto tabular-nums text-stone-500">{percentatge} %</span>
          )}
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-stone-200">
          <div
            className="h-full rounded-full bg-brand-500 transition-all"
            style={{ width: `${progres?.fase === 'lectura' ? Math.max(4, percentatge) : 8}%` }}
          />
        </div>
        <button type="button" className={`${btnSecundari} w-full py-2.5`} onClick={cancelar}>
          <X className="h-4 w-4" />
          Cancel·lar
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {descripcio && <p className="text-xs leading-relaxed text-stone-500">{descripcio}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          className={`${btnSecundari} px-3 py-3`}
          onClick={() => inputCamera.current?.click()}
        >
          <Camera className="h-4 w-4" />
          Fer foto
        </button>
        <button
          type="button"
          className={`${btnSecundari} px-3 py-3`}
          onClick={() => inputGaleria.current?.click()}
        >
          <ImageIcon className="h-4 w-4" />
          Triar imatge
        </button>
      </div>
      <input
        ref={inputCamera}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        aria-label="Fer una foto amb la càmera"
        onChange={(e) => void processar(e)}
      />
      <input
        ref={inputGaleria}
        type="file"
        accept="image/*"
        className="hidden"
        aria-label="Triar una imatge de la galeria"
        onChange={(e) => void processar(e)}
      />
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
          {error}
        </p>
      )}
      <p className="text-[11px] leading-relaxed text-stone-400">
        La foto es processa en aquest dispositiu i no s’envia enlloc. El primer cop cal connexió per
        descarregar el motor de lectura; després funciona sense xarxa.
      </p>
    </div>
  )
}
