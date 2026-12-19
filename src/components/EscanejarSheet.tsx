import { Check, ChevronLeft, Package, Plus, ReceiptText, ScanLine } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { afegirItem, afegirPreu, crearProducte } from '../lib/accions'
import { avuiISO, parseNumero } from '../lib/format'
import { millorsCoincidencies, producteProbable } from '../lib/ocr/cataleg'
import type { ResultatOcr } from '../lib/ocr/motor'
import {
  detectarSupermercat,
  extreureFormat,
  formatNumeroInput,
  normalitzar,
  parsejarEtiqueta,
  parsejarTiquet,
  unitatBaseDeFormat,
  type EtiquetaLlegida,
  type LiniaTiquet,
} from '../lib/ocr/parseig'
import { llegirUltimSupermercat, recordarUltimSupermercat } from '../lib/ultimSupermercat'
import {
  etiquetaUnitat,
  formatPack,
  formatPreuUnitat,
  preuPerUnitat,
  unitatsCompatibles,
  UNITATS_BASE,
} from '../lib/units'
import type { Product, Store, Unitat, UnitatBase, Workspace } from '../types'
import { CapturaFotoOcr } from './CapturaFotoOcr'
import { Sheet } from './Sheet'
import { btnPrimari, btnSecundari, inputClass, labelClass } from './ui'

type TipusFoto = 'etiqueta' | 'tiquet'
type Pas = 'tipus' | 'foto' | 'revisio'

function ordenarBotigues(botigues: Store[]): Store[] {
  return [...botigues].sort((a, b) => a.ordre - b.ordre || a.nom.localeCompare(b.nom, 'ca'))
}

function triarSupermercat(
  detectat: string | null,
  botigues: Store[],
  preferit: string | null,
  recordat: string | null,
): string {
  const ordenades = ordenarBotigues(botigues)
  if (detectat) {
    const d = normalitzar(detectat)
    const trobat = ordenades.find((s) => {
      const n = normalitzar(s.nom)
      return n.includes(d) || d.includes(n)
    })
    if (trobat) return trobat.id
  }
  if (preferit && ordenades.some((s) => s.id === preferit)) return preferit
  if (recordat && ordenades.some((s) => s.id === recordat)) return recordat
  return ordenades[0]?.id ?? ''
}

/** Fulla per escanejar una foto (etiqueta o tiquet) des de la llista de la compra. */
export function EscanejarSheet({
  obert,
  onTancar,
  ws,
  listId,
  productes,
  botigues,
  storePreferit,
}: {
  obert: boolean
  onTancar: () => void
  ws: Workspace
  listId: string
  productes: Product[]
  botigues: Store[]
  /** Supermercat assignat a la llista: es proposa per defecte si el tiquet no en detecta cap. */
  storePreferit?: string
}) {
  const [pas, setPas] = useState<Pas>('tipus')
  const [tipus, setTipus] = useState<TipusFoto | null>(null)
  const [resultat, setResultat] = useState<ResultatOcr | null>(null)
  const [intent, setIntent] = useState(0)
  const [recordat, setRecordat] = useState<string | null>(null)

  useEffect(() => {
    if (!obert) return
    setPas('tipus')
    setTipus(null)
    setResultat(null)
    setIntent((n) => n + 1)
    let actiu = true
    void llegirUltimSupermercat().then((id) => {
      if (actiu && id) setRecordat(id)
    })
    return () => {
      actiu = false
    }
  }, [obert])

  function triarTipus(t: TipusFoto) {
    setTipus(t)
    setResultat(null)
    setPas('foto')
    setIntent((n) => n + 1)
  }

  function tornarATipus() {
    setPas('tipus')
    setTipus(null)
    setResultat(null)
  }

  function tornarAFoto() {
    setResultat(null)
    setPas('foto')
    setIntent((n) => n + 1)
  }

  const titol =
    pas === 'tipus'
      ? 'Escanejar una foto'
      : tipus === 'tiquet'
        ? 'Tiquet de compra'
        : 'Etiqueta de prestatge'

  return (
    <Sheet obert={obert} onTancar={onTancar} titol={titol}>
      {pas === 'tipus' && (
        <div className="space-y-3">
          <p className="text-sm text-stone-600">
            Què vols fotografiar? Es llegirà el text de la foto i podràs revisar-ho tot abans de
            desar.
          </p>
          <button
            type="button"
            onClick={() => triarTipus('etiqueta')}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-300 hover:bg-brand-50/40"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <ScanLine className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-stone-900">
                Etiqueta de prestatge
              </span>
              <span className="mt-0.5 block text-xs text-stone-500">
                Llegeix el producte, el preu i el format d’un article.
              </span>
            </span>
          </button>
          <button
            type="button"
            onClick={() => triarTipus('tiquet')}
            className="flex w-full items-center gap-3.5 rounded-2xl border border-stone-200 bg-white p-4 text-left shadow-sm transition hover:border-brand-300 hover:bg-brand-50/40"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-700">
              <ReceiptText className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-stone-900">Tiquet de compra</span>
              <span className="mt-0.5 block text-xs text-stone-500">
                Detecta les línies del tiquet per registrar diversos preus de cop.
              </span>
            </span>
          </button>
          <p className="pt-1 text-[11px] leading-relaxed text-stone-400">
            La lectura es fa en aquest dispositiu (sense núvol). La precisió depèn de la llum i de
            com d’recte surti la foto: revisa sempre el resultat.
          </p>
        </div>
      )}

      {pas === 'foto' && tipus && (
        <div className="space-y-4">
          <button
            type="button"
            onClick={tornarATipus}
            className="-ml-1 inline-flex items-center gap-1 text-sm font-medium text-stone-600"
          >
            <ChevronLeft className="h-4 w-4" /> Canviar el tipus de foto
          </button>
          <CapturaFotoOcr
            key={`${tipus}-${intent}`}
            mode={tipus}
            onResultat={(res) => {
              setResultat(res)
              setPas('revisio')
            }}
            descripcio={
              tipus === 'tiquet'
                ? 'Fes una foto de tot el tiquet, ben pla i amb bona llum. Es llegiran les línies amb el seu import.'
                : 'Fes una foto de l’etiqueta del prestatge, recta i amb el preu ben visible.'
            }
          />
        </div>
      )}

      {pas === 'revisio' && resultat && tipus === 'etiqueta' && (
        <RevisioEtiqueta
          ws={ws}
          listId={listId}
          productes={productes}
          botigues={botigues}
          resultat={resultat}
          preferit={storePreferit ?? null}
          recordat={recordat}
          onTornar={tornarAFoto}
          onDesat={onTancar}
        />
      )}

      {pas === 'revisio' && resultat && tipus === 'tiquet' && (
        <RevisioTiquet
          ws={ws}
          listId={listId}
          productes={productes}
          botigues={botigues}
          resultat={resultat}
          preferit={storePreferit ?? null}
          recordat={recordat}
          onTornar={tornarAFoto}
          onDesat={onTancar}
        />
      )}
    </Sheet>
  )
}

/* ---------- Revisió: etiqueta de prestatge ---------- */

function RevisioEtiqueta({
  ws,
  listId,
  productes,
  botigues,
  resultat,
  preferit,
  recordat,
  onTornar,
  onDesat,
}: {
  ws: Workspace
  listId: string
  productes: Product[]
  botigues: Store[]
  resultat: ResultatOcr
  preferit: string | null
  recordat: string | null
  onTornar: () => void
  onDesat: () => void
}) {
  const etiqueta = useMemo<EtiquetaLlegida>(() => parsejarEtiqueta(resultat.linies), [resultat])
  const ordenades = useMemo(() => ordenarBotigues(botigues), [botigues])

  const [nom, setNom] = useState(etiqueta.nom)
  const [selManual, setSelManual] = useState(false)
  const [selId, setSelId] = useState<string | null>(
    () => producteProbable(etiqueta.nom, productes)?.id ?? null,
  )
  const [base, setBase] = useState<UnitatBase>(etiqueta.unitatBase)
  const [preu, setPreu] = useState(etiqueta.preus[0] ? formatNumeroInput(etiqueta.preus[0].valor) : '')
  const [storeId, setStoreId] = useState(() => triarSupermercat(null, botigues, preferit, recordat))
  const [data, setData] = useState(avuiISO())
  const [nota, setNota] = useState('')
  const [veureText, setVeureText] = useState(false)
  const [error, setError] = useState('')
  const [desant, setDesant] = useState(false)

  const coincidencies = useMemo(() => millorsCoincidencies(nom, productes), [nom, productes])
  const producteSel = selId ? (productes.find((p) => p.id === selId) ?? null) : null
  const baseEfectiva: UnitatBase = producteSel ? producteSel.unitatBase : base
  const compatibles = unitatsCompatibles(baseEfectiva)

  const formatCompatible =
    etiqueta.format && unitatBaseDeFormat(etiqueta.format) === baseEfectiva ? etiqueta.format : null

  function aplicarFormat(fmt: { qty: number; unitat: Unitat }) {
    setPackQty(formatNumeroInput(fmt.qty, 3).replace(/,?0+$/, '') || '1')
    setPackUnitat(fmt.unitat)
  }

  const [packInicial] = useState(() => {
    const producteInicial = producteProbable(etiqueta.nom, productes)
    const baseInicial = producteInicial ? producteInicial.unitatBase : etiqueta.unitatBase
    const compInicial = unitatsCompatibles(baseInicial)
    if (etiqueta.format && unitatBaseDeFormat(etiqueta.format) === baseInicial) {
      return { qty: etiqueta.format.qty, unitat: etiqueta.format.unitat }
    }
    return { qty: 1, unitat: compInicial[0] }
  })
  const [packQty, setPackQty] = useState(
    packInicial.qty === 1 ? '1' : formatNumeroInput(packInicial.qty, 3).replace(/,?0+$/, ''),
  )
  const [packUnitat, setPackUnitat] = useState<Unitat>(packInicial.unitat)

  // Si canvia la unitat base (un altre producte o producte nou), adapta el pack.
  useEffect(() => {
    const comp = unitatsCompatibles(baseEfectiva)
    if (!comp.includes(packUnitat)) {
      setPackUnitat(comp[0])
      setPackQty('1')
    }
  }, [baseEfectiva, packUnitat])

  function editarNom(valor: string) {
    setNom(valor)
    if (!selManual) setSelId(producteProbable(valor, productes)?.id ?? null)
  }

  function triarExistent(p: Product) {
    setSelManual(true)
    setSelId(p.id)
  }

  function triarNou() {
    setSelManual(true)
    setSelId(null)
  }

  const preuNum = parseNumero(preu)
  const qtyNum = parseNumero(packQty)
  const ppu =
    preuNum !== null && qtyNum !== null && qtyNum > 0
      ? preuPerUnitat(preuNum, qtyNum, compatibles.includes(packUnitat) ? packUnitat : compatibles[0])
      : null

  async function desar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (selId === null && !nom.trim()) {
      setError('Escriu un nom per al producte.')
      return
    }
    if (!storeId) {
      setError('Cal un supermercat. Crea’n un a la pestanya «Supermercats».')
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
      let producte = producteSel
      if (!producte) {
        producte = await crearProducte(ws, nom, base)
      }
      const comp = unitatsCompatibles(producte.unitatBase)
      const unitatPack = comp.includes(packUnitat) ? packUnitat : comp[0]
      await afegirPreu(ws, {
        productId: producte.id,
        storeId,
        preu: Math.round(preuNum * 100) / 100,
        packQty: qtyNum,
        packUnitat: unitatPack,
        data,
        nota: nota.trim() || undefined,
      })
      await afegirItem(ws, listId, producte.id, 1, comp[0])
      await recordarUltimSupermercat(storeId)
      onDesat()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'ha pogut desar.")
    } finally {
      setDesant(false)
    }
  }

  return (
    <form onSubmit={desar} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
          Revisa el que s’ha llegit
        </p>
        <button
          type="button"
          onClick={onTornar}
          className="text-xs font-medium text-stone-500 underline underline-offset-2"
        >
          Tornar a fer la foto
        </button>
      </div>

      <div className="space-y-3">
        <label className="block">
          <span className={labelClass}>Nom del producte (a la foto)</span>
          <input
            className={inputClass}
            value={nom}
            onChange={(e) => editarNom(e.target.value)}
            placeholder="Escriu el nom del producte"
            maxLength={80}
          />
        </label>

        {coincidencies.length > 0 && (
          <div className="space-y-1.5">
            <span className={labelClass}>Al teu catàleg</span>
            {coincidencies.map((c) => {
              const actiu = selId === c.producte.id
              return (
                <button
                  key={c.producte.id}
                  type="button"
                  onClick={() => triarExistent(c.producte)}
                  className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition ${
                    actiu
                      ? 'border-brand-500 bg-brand-50 text-brand-900'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-brand-300'
                  }`}
                >
                  <Package className="h-4 w-4 shrink-0 text-brand-700" />
                  <span className="min-w-0 flex-1 truncate font-medium">{c.producte.nom}</span>
                  <span className="shrink-0 rounded-full bg-white/70 px-2 py-0.5 text-[11px] text-stone-500">
                    {etiquetaUnitat(c.producte.unitatBase)}
                  </span>
                  {actiu && <Check className="h-4 w-4 shrink-0 text-brand-700" />}
                </button>
              )
            })}
          </div>
        )}

        <button
          type="button"
          onClick={triarNou}
          className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-sm transition ${
            selId === null
              ? 'border-brand-500 bg-brand-50 text-brand-900'
              : 'border-stone-200 bg-white text-stone-700 hover:border-brand-300'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0 text-brand-700" />
          <span className="min-w-0 flex-1 truncate font-medium">
            Crear producte nou{nom.trim() ? `: «${nom.trim()}»` : ''}
          </span>
          {selId === null && <Check className="h-4 w-4 shrink-0 text-brand-700" />}
        </button>

        {selId === null && (
          <div>
            <span className={labelClass}>Unitat base (per comparar preus)</span>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-stone-100 p-1">
              {UNITATS_BASE.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBase(b)}
                  className={`rounded-lg px-2 py-2 text-sm font-medium transition ${
                    base === b ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-600'
                  }`}
                >
                  {b === 'kg' ? 'Pes (kg)' : b === 'L' ? 'Volum (L)' : 'Per unitats'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelClass}>Preu (€)</span>
          <input
            className={inputClass}
            value={preu}
            onChange={(e) => setPreu(e.target.value)}
            inputMode="decimal"
            placeholder="0,00"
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

      {etiqueta.preus.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-stone-500">Preus detectats:</span>
          {etiqueta.preus.map((p) => {
            const actiu = preuNum !== null && Math.abs(preuNum - p.valor) < 0.005
            return (
              <button
                key={p.valor}
                type="button"
                onClick={() => setPreu(formatNumeroInput(p.valor))}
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

      <div className="grid grid-cols-[1fr_110px] gap-3">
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

      {etiqueta.format && !formatCompatible && (
        <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-800">
          A la foto s’hi llegeix un format de {formatPack(etiqueta.format.qty, etiqueta.format.unitat)},
          però la unitat base triada és {etiquetaUnitat(baseEfectiva)}. Revisa la mida del pack.
        </p>
      )}
      {formatCompatible && (
        <button
          type="button"
          onClick={() => aplicarFormat(formatCompatible)}
          className="-mt-1 text-left text-xs font-medium text-brand-700 underline underline-offset-2"
        >
          Aplicar el format llegit: {formatPack(formatCompatible.qty, formatCompatible.unitat)}
        </button>
      )}

      {ppu !== null && (
        <p className="rounded-xl bg-brand-50 px-3.5 py-2.5 text-sm text-brand-800">
          Surts a <strong>{formatPreuUnitat(ppu, baseEfectiva)}</strong>
        </p>
      )}

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelClass}>Supermercat</span>
          <select
            className={inputClass}
            aria-label="Supermercat"
            value={storeId}
            onChange={(e) => setStoreId(e.target.value)}
          >
            {ordenades.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nom}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className={labelClass}>Nota (opcional)</span>
          <input
            className={inputClass}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            placeholder="Oferta, marca…"
            maxLength={120}
          />
        </label>
      </div>

      <div>
        <button
          type="button"
          onClick={() => setVeureText((v) => !v)}
          className="text-xs font-medium text-stone-500 underline underline-offset-2"
        >
          {veureText ? 'Amagar el text llegit' : 'Veure el text llegit'}
        </button>
        {veureText && (
          <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap rounded-xl bg-stone-100 p-3 text-[11px] leading-relaxed text-stone-600">
            {etiqueta.text || '(cap text)'}
          </pre>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-2">
        <button type="button" className={`${btnSecundari} flex-1`} onClick={onTornar}>
          Enrere
        </button>
        <button type="submit" className={`${btnPrimari} flex-1`} disabled={desant}>
          {desant ? 'Desant…' : 'Afegir a la llista i desar preu'}
        </button>
      </div>
    </form>
  )
}

/* ---------- Revisió: tiquet de compra ---------- */

interface FilaTiquet {
  clau: string
  nom: string
  preu: string
  quantitat: number | null
  incloure: boolean
  /** '' = crear un producte nou */
  producteId: string
}

function filesInicials(files: LiniaTiquet[], productes: Product[]): FilaTiquet[] {
  return files.map((f, i) => ({
    clau: `${i}-${f.nom}`,
    nom: f.nom,
    preu: formatNumeroInput(f.preu ?? 0),
    quantitat: f.quantitat,
    incloure: f.incloure,
    producteId: producteProbable(f.nom, productes)?.id ?? '',
  }))
}

function RevisioTiquet({
  ws,
  listId,
  productes,
  botigues,
  resultat,
  preferit,
  recordat,
  onTornar,
  onDesat,
}: {
  ws: Workspace
  listId: string
  productes: Product[]
  botigues: Store[]
  resultat: ResultatOcr
  preferit: string | null
  recordat: string | null
  onTornar: () => void
  onDesat: () => void
}) {
  const [files, setFiles] = useState<FilaTiquet[]>(() =>
    filesInicials(
      parsejarTiquet(resultat.linies.map((l) => l.text)),
      productes,
    ),
  )
  const ordenades = useMemo(() => ordenarBotigues(botigues), [botigues])
  const [detectat] = useState(() => detectarSupermercat(resultat.text))
  const [storeId, setStoreId] = useState(() =>
    triarSupermercat(detectat, botigues, preferit, recordat),
  )
  const [data, setData] = useState(avuiISO())
  const [afegirALlista, setAfegirALlista] = useState(true)
  const [veureText, setVeureText] = useState(false)
  const [error, setError] = useState('')
  const [desant, setDesant] = useState(false)

  const productesOrdenats = useMemo(
    () => [...productes].sort((a, b) => a.nom.localeCompare(b.nom, 'ca')),
    [productes],
  )

  function actualitzar(clau: string, canvis: Partial<FilaTiquet>) {
    setFiles((actuals) => actuals.map((f) => (f.clau === clau ? { ...f, ...canvis } : f)))
  }

  const incloses = files.filter((f) => f.incloure)

  async function desar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (incloses.length === 0) {
      setError("Selecciona almenys una línia per desar.")
      return
    }
    if (!storeId) {
      setError('Cal un supermercat. Crea’n un a la pestanya «Supermercats».')
      return
    }
    if (!data) {
      setError('Indica la data.')
      return
    }
    const revisades: Array<{ fila: FilaTiquet; preu: number }> = []
    for (const fila of incloses) {
      const preu = parseNumero(fila.preu)
      if (preu === null || preu <= 0) {
        setError(`Revisa el preu de «${fila.nom || 'article'}».`)
        return
      }
      if (!fila.producteId && !fila.nom.trim()) {
        setError('Hi ha una línia sense nom de producte.')
        return
      }
      revisades.push({ fila, preu: Math.round(preu * 100) / 100 })
    }

    setDesant(true)
    try {
      const creats = new Map<string, Product>()
      for (const { fila, preu } of revisades) {
        let producte = fila.producteId
          ? productes.find((p) => p.id === fila.producteId)
          : undefined
        const nomNet = fila.nom.trim()
        if (!producte) {
          const clauNou = normalitzar(nomNet)
          producte = creats.get(clauNou)
          if (!producte) {
            const baseNou = unitatBaseDeFormat(extreureFormat(nomNet))
            producte = await crearProducte(ws, nomNet, baseNou)
            creats.set(clauNou, producte)
          }
        }
        const comp = unitatsCompatibles(producte.unitatBase)
        const format = extreureFormat(nomNet)
        const formatVal =
          format && unitatBaseDeFormat(format) === producte.unitatBase ? format : null
        const quantitat = fila.quantitat ?? null
        await afegirPreu(ws, {
          productId: producte.id,
          storeId,
          preu,
          packQty: formatVal?.qty ?? 1,
          packUnitat: formatVal?.unitat ?? comp[0],
          data,
          nota: quantitat && quantitat > 1 ? `Tiquet: ${quantitat} unitats` : undefined,
        })
        if (afegirALlista) {
          await afegirItem(ws, listId, producte.id, quantitat && quantitat > 0 ? quantitat : 1, comp[0])
        }
      }
      await recordarUltimSupermercat(storeId)
      onDesat()
    } catch (err) {
      setError(err instanceof Error ? err.message : "No s'han pogut desar els preus.")
    } finally {
      setDesant(false)
    }
  }

  if (files.length === 0) {
    return (
      <div className="space-y-4">
        <p className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 px-4 py-6 text-center text-sm text-stone-600">
          No s’ha reconegut cap línia d’article en aquest tiquet. Prova de fer la foto més a prop,
          ben recta i amb més llum.
        </p>
        <button
          type="button"
          onClick={() => setVeureText((v) => !v)}
          className="text-xs font-medium text-stone-500 underline underline-offset-2"
        >
          {veureText ? 'Amagar el text llegit' : 'Veure el text llegit'}
        </button>
        {veureText && (
          <pre className="max-h-40 overflow-auto whitespace-pre-wrap rounded-xl bg-stone-100 p-3 text-[11px] leading-relaxed text-stone-600">
            {resultat.text || '(cap text)'}
          </pre>
        )}
        <div className="flex gap-2">
          <button type="button" className={`${btnSecundari} flex-1`} onClick={onTornar}>
            Tornar-ho a provar
          </button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={desar} className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
          Revisa les línies ({incloses.length} de {files.length})
        </p>
        <button
          type="button"
          onClick={onTornar}
          className="text-xs font-medium text-stone-500 underline underline-offset-2"
        >
          Tornar a fer la foto
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className={labelClass}>Supermercat</span>
          <select
            className={inputClass}
            aria-label="Supermercat"
            value={storeId}
            onChange={(e) => setStoreId(e.target.value)}
          >
            {ordenades.map((s) => (
              <option key={s.id} value={s.id}>
                {s.nom}
              </option>
            ))}
          </select>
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
      {detectat && (
        <p className="-mt-1 text-xs text-stone-500">
          Sembla un tiquet de <strong>{detectat}</strong>. Comprova que el supermercat sigui
          correcte.
        </p>
      )}

      <ul className="space-y-2">
        {files.map((f) => {
          const format = extreureFormat(f.nom)
          const baseNova = unitatBaseDeFormat(format)
          return (
            <li
              key={f.clau}
              className={`space-y-2 rounded-xl border p-3 transition ${
                f.incloure ? 'border-stone-200 bg-white' : 'border-stone-200 bg-stone-50 opacity-60'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <input
                  type="checkbox"
                  checked={f.incloure}
                  onChange={(e) => actualitzar(f.clau, { incloure: e.target.checked })}
                  aria-label={`Incloure ${f.nom || 'article'}`}
                  className="h-5 w-5 shrink-0 accent-brand-600"
                />
                <div className="grid min-w-0 flex-1 grid-cols-[1fr_88px] gap-2">
                  <input
                    className={`${inputClass} min-w-0 px-2.5 py-2 text-sm`}
                    value={f.nom}
                    onChange={(e) => actualitzar(f.clau, { nom: e.target.value })}
                    aria-label="Nom de l’article"
                    maxLength={80}
                    disabled={!f.incloure}
                  />
                  <input
                    className={`${inputClass} px-2.5 py-2 text-right text-sm tabular-nums`}
                    value={f.preu}
                    onChange={(e) => actualitzar(f.clau, { preu: e.target.value })}
                    aria-label="Preu de l’article"
                    inputMode="decimal"
                    disabled={!f.incloure}
                  />
                </div>
              </div>
              {f.incloure && (
                <div className="flex items-center gap-2 pl-7">
                  <label className="shrink-0 text-[11px] font-medium text-stone-500">
                    Producte
                  </label>
                  <select
                    className="min-w-0 flex-1 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs text-stone-700 outline-none focus:border-brand-500"
                    value={f.producteId}
                    onChange={(e) => actualitzar(f.clau, { producteId: e.target.value })}
                    aria-label={`Producte del catàleg per a ${f.nom || 'article'}`}
                  >
                    <option value="">
                      Crear nou «{f.nom.trim() || '…'}» ({etiquetaUnitat(baseNova)})
                    </option>
                    {productesOrdenats.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nom}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <label className="flex items-start gap-2.5 rounded-xl bg-stone-50 px-3.5 py-3">
        <input
          type="checkbox"
          checked={afegirALlista}
          onChange={(e) => setAfegirALlista(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600"
        />
        <span className="text-sm text-stone-700">
          Afegir també els productes a la llista de la compra
          <span className="mt-0.5 block text-xs text-stone-500">
            Si ho desmarques, només es registraran els preus a l’historial.
          </span>
        </span>
      </label>

      <div>
        <button
          type="button"
          onClick={() => setVeureText((v) => !v)}
          className="text-xs font-medium text-stone-500 underline underline-offset-2"
        >
          {veureText ? 'Amagar el text llegit' : 'Veure el text llegit'}
        </button>
        {veureText && (
          <pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap rounded-xl bg-stone-100 p-3 text-[11px] leading-relaxed text-stone-600">
            {resultat.text || '(cap text)'}
          </pre>
        )}
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="flex gap-2">
        <button type="button" className={`${btnSecundari} flex-1`} onClick={onTornar}>
          Enrere
        </button>
        <button
          type="submit"
          className={`${btnPrimari} flex-1`}
          disabled={desant || incloses.length === 0}
        >
          {desant ? 'Desant…' : `Desar ${incloses.length} ${incloses.length === 1 ? 'preu' : 'preus'}`}
        </button>
      </div>
    </form>
  )
}
