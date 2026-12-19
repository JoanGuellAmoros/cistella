import type { LoggerMessage, Worker } from 'tesseract.js'
import { prepararImatge } from './imatge'
import type { LiniaOcr } from './parseig'

export interface ProgresOcr {
  fase: 'motor' | 'lectura'
  /** 0–1 dins de la fase */
  progres: number
  missatge: string
}

export interface ResultatOcr {
  text: string
  linies: LiniaOcr[]
  confianca: number
}

const IDIOMES = ['cat', 'spa']

/** Etiqueta de prestatge: text dispers (PSM 11). Tiquet: bloc automàtic (PSM 3). */
export type ModeOcr = 'etiqueta' | 'tiquet'

type ValorsPsm = typeof import('tesseract.js').PSM

let worker: Worker | null = null
let creant: Promise<Worker> | null = null
let oientProgres: ((p: ProgresOcr) => void) | null = null
let valorsPsm: ValorsPsm | null = null

export function esCancelacio(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function rutaBase(): string {
  return new URL(import.meta.env.BASE_URL, window.location.href).href
}

function missatgeEstat(estat: string): string {
  const s = estat.toLowerCase()
  if (s.includes('loading tesseract core')) return 'Carregant el motor de lectura…'
  if (s.includes('initializing tesseract')) return 'Inicialitzant el motor…'
  if (s.includes('loading language') || s.includes('initializing api')) return 'Carregant els idiomes…'
  if (s.includes('recognizing text')) return 'Llegint el text de la foto…'
  return 'Preparant la lectura…'
}

function enProgres(missatge: LoggerMessage) {
  if (!oientProgres) return
  const estat = String(missatge.status ?? '')
  oientProgres({
    fase: estat.toLowerCase().includes('recognizing text') ? 'lectura' : 'motor',
    progres: typeof missatge.progress === 'number' ? missatge.progress : 0,
    missatge: missatgeEstat(estat),
  })
}

async function obtenirWorker(): Promise<Worker> {
  if (worker) return worker
  if (!creant) {
    const base = rutaBase()
    creant = import('tesseract.js')
      .then(({ createWorker, PSM }) => {
        valorsPsm = PSM
        return createWorker(IDIOMES, 1, {
          workerPath: `${base}tesseract/worker.min.js`,
          corePath: `${base}tesseract`,
          langPath: `${base}tesseract/lang`,
          logger: enProgres,
        })
      })
      .then((w) => {
        worker = w
        return w
      })
      .finally(() => {
        creant = null
      })
  }
  return creant
}

/**
 * Llegeix el text d'una foto. La primera vegada descarrega el motor i els
 * idiomes (~6 MB, queden cachejats); després funciona sense connexió.
 */
export async function reconeixerImatge(
  imatge: Blob,
  opcions: { onProgres?: (p: ProgresOcr) => void; signal?: AbortSignal; mode?: ModeOcr } = {},
): Promise<ResultatOcr> {
  const { onProgres, signal, mode = 'etiqueta' } = opcions
  if (signal?.aborted) throw new DOMException('Cancel·lat', 'AbortError')

  oientProgres = (p) => onProgres?.(p)
  onProgres?.({ fase: 'motor', progres: 0, missatge: 'Preparant la foto…' })
  const preparada = await prepararImatge(imatge)
  if (signal?.aborted) {
    oientProgres = null
    throw new DOMException('Cancel·lat', 'AbortError')
  }

  let w: Worker
  try {
    w = await obtenirWorker()
  } catch (error) {
    oientProgres = null
    if (!navigator.onLine) {
      throw new Error(
        "Per llegir la primera foto cal connexió a internet: s'ha de descarregar el motor de lectura. Un cop descarregat, ja funcionarà sense xarxa.",
      )
    }
    throw new Error(
      `No s'ha pogut carregar el motor de lectura de text. Torna-ho a provar.${error instanceof Error && error.message ? ` (${error.message})` : ''}`,
    )
  }
  if (signal?.aborted) {
    oientProgres = null
    throw new DOMException('Cancel·lat', 'AbortError')
  }

  try {
    if (valorsPsm) {
      await w.setParameters({
        tessedit_pageseg_mode: mode === 'tiquet' ? valorsPsm.AUTO : valorsPsm.SPARSE_TEXT,
      })
    }
  } catch {
    // si no es pot canviar el mode, es fa servir la configuració per defecte
  }
  if (signal?.aborted) {
    oientProgres = null
    throw new DOMException('Cancel·lat', 'AbortError')
  }

  const treball = w.recognize(preparada.blob, {}, { text: true, blocks: true })
  // evita rebuigs no gestionats si es cancel·la mentre el motor treballa
  treball.catch(() => {})

  try {
    const resultat = await new Promise<Awaited<typeof treball>>((resolve, reject) => {
      const enCancelar = () => {
        if (worker === w) worker = null
        void w.terminate().catch(() => {})
        reject(new DOMException('Cancel·lat', 'AbortError'))
      }
      if (signal?.aborted) {
        enCancelar()
        return
      }
      signal?.addEventListener('abort', enCancelar, { once: true })
      treball.then(
        (r) => {
          signal?.removeEventListener('abort', enCancelar)
          resolve(r)
        },
        (e) => {
          signal?.removeEventListener('abort', enCancelar)
          reject(e)
        },
      )
    })

    const dades = resultat.data
    const linies: LiniaOcr[] = []
    for (const bloc of dades.blocks ?? []) {
      for (const paragraf of bloc.paragraphs) {
        for (const linia of paragraf.lines) {
          const text = (linia.text ?? '').replace(/\s+/g, ' ').trim()
          if (!text) continue
          linies.push({
            text,
            confianca: linia.confidence ?? 0,
            alcada: Math.max(0, (linia.bbox?.y1 ?? 0) - (linia.bbox?.y0 ?? 0)),
            x: linia.bbox?.x0 ?? 0,
            y: linia.bbox?.y0 ?? 0,
          })
        }
      }
    }
    if (linies.length === 0 && dades.text) {
      for (const crua of dades.text.split('\n')) {
        const text = crua.replace(/\s+/g, ' ').trim()
        if (text) linies.push({ text, confianca: dades.confidence ?? 0, alcada: 0, x: 0, y: 0 })
      }
    }
    return { text: dades.text ?? '', linies, confianca: dades.confidence ?? 0 }
  } catch (error) {
    if (esCancelacio(error)) throw error
    throw new Error(
      `No s'ha pogut llegir la foto.${error instanceof Error && error.message ? ` (${error.message})` : ''}`,
    )
  } finally {
    oientProgres = null
  }
}
