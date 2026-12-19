import type { Product } from '../../types'
import { normalitzar } from './parseig'

export interface Coincidencia {
  producte: Product
  puntuacio: number
}

/** Puntuació per sobre de la qual es proposa directament un producte existent. */
export const LLINDAR_PROPOSTA = 0.72

const PARAULES_BUITDES = new Set([
  'de',
  'del',
  'la',
  'el',
  'els',
  'les',
  'amb',
  'en',
  'per',
  'i',
  'o',
  'a',
  'al',
  'als',
  'd',
  'l',
  'els',
  'unes',
  'uns',
  'un',
  'una',
])

function tokens(text: string): string[] {
  return normalitzar(text)
    .split(' ')
    .filter((t) => t.length > 0 && !PARAULES_BUITDES.has(t))
}

function diceBigrames(a: string, b: string): number {
  if (a === b) return 1
  if (a.length < 2 || b.length < 2) return 0
  const mapa = new Map<string, number>()
  for (let i = 0; i < a.length - 1; i++) {
    const g = a.slice(i, i + 2)
    mapa.set(g, (mapa.get(g) ?? 0) + 1)
  }
  let comuns = 0
  for (let i = 0; i < b.length - 1; i++) {
    const g = b.slice(i, i + 2)
    const n = mapa.get(g) ?? 0
    if (n > 0) {
      comuns++
      mapa.set(g, n - 1)
    }
  }
  return (2 * comuns) / (a.length - 1 + b.length - 1)
}

function tokensCoincideixen(a: string, b: string): boolean {
  if (a === b) return true
  if (a.length >= 4 && b.length >= 4) {
    const curt = Math.min(a.length, b.length)
    // tolera prefixos i errades a la darrera part («semidesnatada» / «semidesnatad»)
    if (a.startsWith(b) || b.startsWith(a)) return true
    if (curt >= 5 && Math.abs(a.length - b.length) <= 2) {
      let iguals = 0
      for (let i = 0; i < curt; i++) if (a[i] === b[i]) iguals++
      if (iguals / Math.max(a.length, b.length) >= 0.82) return true
    }
  }
  return false
}

/** Similitud entre el nom detectat i el d'un producte (0–1). */
export function puntuacioCoincidencia(detectat: string, producte: string): number {
  const na = normalitzar(detectat)
  const nb = normalitzar(producte)
  if (!na || !nb) return 0
  if (na === nb) return 1

  const ta = tokens(detectat)
  const tb = tokens(producte)
  let f1 = 0
  if (ta.length > 0 && tb.length > 0) {
    const usats = new Set<number>()
    let comuns = 0
    for (const t of ta) {
      const idx = tb.findIndex((u, i) => !usats.has(i) && tokensCoincideixen(t, u))
      if (idx >= 0) {
        usats.add(idx)
        comuns++
      }
    }
    f1 = (2 * comuns) / (ta.length + tb.length)
  }

  const dice = diceBigrames(na.replace(/ /g, ''), nb.replace(/ /g, ''))
  // el Dice sol ser més permissiu amb paraules llargues; es pondera una mica menys
  return Math.min(1, Math.max(f1, dice * 0.95))
}

/** Retorna els productes existents més semblants al nom detectat. */
export function millorsCoincidencies(
  nomDetectat: string,
  productes: Product[],
  maxim = 3,
): Coincidencia[] {
  const net = normalitzar(nomDetectat)
  if (!net) return []
  return productes
    .map((producte) => ({ producte, puntuacio: puntuacioCoincidencia(nomDetectat, producte.nom) }))
    .filter((c) => c.puntuacio >= 0.4)
    .sort((a, b) => b.puntuacio - a.puntuacio || a.producte.nom.localeCompare(b.producte.nom, 'ca'))
    .slice(0, maxim)
}

/** Proposa el producte existent més probable si supera el llindar. */
export function producteProbable(nomDetectat: string, productes: Product[]): Product | null {
  const [primera] = millorsCoincidencies(nomDetectat, productes, 1)
  return primera && primera.puntuacio >= LLINDAR_PROPOSTA ? primera.producte : null
}
