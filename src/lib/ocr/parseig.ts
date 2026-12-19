import type { Unitat, UnitatBase } from '../../types'

/** Una línia de text retornada pel motor OCR, amb la seva geometria dins la foto. */
export interface LiniaOcr {
  text: string
  confianca: number
  alcada: number
  x: number
  y: number
}

export interface CanditatPreu {
  valor: number
  text: string
  ambEuro: boolean
}

export interface FormatPack {
  qty: number
  unitat: Unitat
}

export interface EtiquetaLlegida {
  text: string
  nom: string
  preus: CanditatPreu[]
  format: FormatPack | null
  unitatBase: UnitatBase
}

export interface LiniaTiquet {
  nom: string
  preu: number | null
  quantitat: number | null
  incloure: boolean
}

/* ---------- Utilitats de text ---------- */

export function normalitzarEspais(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

/** Minúscules, sense accents i només lletres i xifres separades per un espai. */
export function normalitzar(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function formatNumeroInput(valor: number, decimals = 2): string {
  return valor.toFixed(decimals).replace('.', ',')
}

/* ---------- Preus ---------- */

// Un preu: 1-4 xifres, separador decimal (coma o punt) i exactament 2 decimals.
// Pot portar € davant o darrere i un sufix de preu per unitat (/kg, /L…) que el descarta.
const RE_PREU =
  /(€\s*)?(\d{1,4})\s*[.,]\s*(\d{2})(\s*€)?(\s*\/\s*(?:kg|kgs|kilo|kilos|l|lt|litre|litres|litro|litros|ud|uds|u|unitat|unitats|unidad|unidades|100\s*g|100\s*ml))?(\s*%)?/gi

const RE_LINIA_DESCOMPTE = /(estalvia|estalvi|ahorro|descompte|descuento|\bdto\b|\d\s*%|%\s*(?:dte|desc))/i
const RE_ABANS = /\b(abans|antes|anterior)\b/i
const RE_ARA = /\b(ara|ahora|now|oferta)\b/i

/**
 * Extreu els possibles preus d'una línia de text.
 * S'ignoren imports per unitat (€/kg, €/L), descomptes i el preu «abans» de les promocions.
 * Si la línia té algun preu amb €, només es retornen els que en porten.
 */
export function extreurePreusDeLinia(llinia: string): CanditatPreu[] {
  const text = normalitzarEspais(llinia)
  if (!text || RE_LINIA_DESCOMPTE.test(text)) return []

  let desde = 0
  if (RE_ABANS.test(text)) {
    const ara = RE_ARA.exec(text)
    if (!ara) return []
    desde = ara.index + ara[0].length
  }

  const ambEuro: CanditatPreu[] = []
  const senseEuro: CanditatPreu[] = []
  const re = new RegExp(RE_PREU.source, 'gi')
  re.lastIndex = desde
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    if (m[5] || m[6]) continue
    const abans = text.slice(0, m.index)
    // «€/kg 3,95», «€/L 1,25» o «3,95 €/kg» és un preu de referència, no el preu de l'article.
    if (/(?:€\s*\/\s*\w+|€\s*\/|\/\s*\w+)\s*$/.test(abans)) continue
    const valor = Number(`${m[2]}.${m[3]}`)
    if (!Number.isFinite(valor) || valor <= 0 || valor >= 10000) continue
    const teEuro = Boolean(m[1] || m[4])
    const candidat: CanditatPreu = { valor, text: formatNumeroInput(valor) + ' €', ambEuro: teEuro }
    ;(teEuro ? ambEuro : senseEuro).push(candidat)
  }

  const triats = ambEuro.length > 0 ? ambEuro : senseEuro
  const vistos = new Set<string>()
  const resultat: CanditatPreu[] = []
  for (const c of triats) {
    const clau = c.valor.toFixed(2)
    if (vistos.has(clau)) continue
    vistos.add(clau)
    resultat.push(c)
  }
  return resultat.slice(0, 6)
}

/** Agrega i ordena els preus de totes les línies (primer els que porten €). */
export function extreurePreus(llinies: string[]): CanditatPreu[] {
  const ambEuro: CanditatPreu[] = []
  const senseEuro: CanditatPreu[] = []
  const vistos = new Set<string>()
  for (const linia of llinies) {
    for (const c of extreurePreusDeLinia(linia)) {
      const clau = c.valor.toFixed(2)
      if (vistos.has(clau)) continue
      vistos.add(clau)
      ;(c.ambEuro ? ambEuro : senseEuro).push(c)
    }
  }
  return [...ambEuro, ...senseEuro].slice(0, 6)
}

/* ---------- Format del pack ---------- */

type InfoUnitat = { unitat: Unitat; factor: number }

function infoUnitat(token: string): InfoUnitat | null {
  const t = token.toLowerCase()
  if (/^(kg|kgs|kilo|kilos)$/.test(t)) return { unitat: 'kg', factor: 1 }
  if (/^(g|gr|grs|gram|grams|gramo|gramos)$/.test(t)) return { unitat: 'g', factor: 1 }
  if (/^(l|lt|litre|litres|litro|litros)$/.test(t)) return { unitat: 'L', factor: 1 }
  if (/^(ml|mililitres|mililitros|mililitre|mililitro)$/.test(t)) return { unitat: 'ml', factor: 1 }
  if (/^(cl|cc)$/.test(t)) return { unitat: 'ml', factor: 10 }
  if (/^(ud|uds|u\.d\.|u\.d|unitat|unitats|unidad|unidades)$/.test(t)) return { unitat: 'unitat', factor: 1 }
  return null
}

const RE_UNITAT_TOKENS =
  'kg|kgs|kilos?|gramos?|grams?|gram|gr|grs|g|litros?|litres?|litre|lt|l|mililitros?|mililitres?|ml|cl|cc|unidades?|unitat?s?|uds?|u\\.?d\\.?'
const RE_MULTIPACK = new RegExp(
  `(?<![\\d.,])(\\d{1,3})\\s*[x×*]\\s*(\\d{1,4}(?:[.,]\\d{1,3})?)\\s*(${RE_UNITAT_TOKENS})\\b`,
  'gi',
)
const RE_FORMAT_SIMPLE = new RegExp(
  `(?<![\\d.,])(\\d{1,4}(?:[.,]\\d{1,3})?)\\s*(${RE_UNITAT_TOKENS})\\b`,
  'gi',
)

function aNumero(text: string): number {
  return Number(text.replace(',', '.'))
}

function convertirQuantitat(q: number, info: InfoUnitat): FormatPack | null {
  const total = q * info.factor
  if (!Number.isFinite(total) || total <= 0 || total > 100000) return null
  return { qty: Math.round(total * 1000) / 1000, unitat: info.unitat }
}

/** Detecta el format del pack: «500 g», «1,5 L», «6 x 33 cl», «12 uds»… */
export function extreureFormat(text: string): FormatPack | null {
  RE_MULTIPACK.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = RE_MULTIPACK.exec(text)) !== null) {
    const info = infoUnitat(m[3])
    if (!info || info.unitat === 'unitat') continue
    const unitats = Number(m[1])
    const perUnitat = aNumero(m[2])
    if (!Number.isFinite(unitats) || !Number.isFinite(perUnitat) || unitats <= 0 || perUnitat <= 0) continue
    const res = convertirQuantitat(unitats * perUnitat, info)
    if (res) return res
  }

  RE_FORMAT_SIMPLE.lastIndex = 0
  while ((m = RE_FORMAT_SIMPLE.exec(text)) !== null) {
    const abans = text.slice(Math.max(0, m.index - 4), m.index)
    if (/€\s*\/\s*$/.test(abans)) continue
    const info = infoUnitat(m[2])
    if (!info) continue
    const q = aNumero(m[1])
    if (!Number.isFinite(q) || q <= 0) continue
    if (info.unitat === 'unitat' && !Number.isInteger(q)) continue
    const res = convertirQuantitat(q, info)
    if (res) return res
  }
  return null
}

export function unitatBaseDeFormat(format: FormatPack | null): UnitatBase {
  if (!format) return 'unitat'
  if (format.unitat === 'kg' || format.unitat === 'g') return 'kg'
  if (format.unitat === 'L' || format.unitat === 'ml') return 'L'
  return 'unitat'
}

/**
 * Dedueix la unitat base a partir d'un preu de referència («1,25 €/L», «3,95 €/kg»,
 * «0,80 €/ud»…) quan a la foto no s'ha pogut llegir el format del pack.
 */
export function unitatBaseDeReferencia(text: string): UnitatBase | null {
  const unitats = String.raw`(?:kg|kgs?|kilos?|g|gr|grs|grams?|gramos?|l|lt|litres?|litros?|ml|cl|cc|100\s*g|100\s*ml|ud|uds|u|unitat|unitats|unidad|unidades)`
  const re = new RegExp(
    `(?:€\\s*\\/\\s*(${unitats})|(${unitats})\\s*(?:€|eur))\\b`,
    'gi',
  )
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const token = (m[1] ?? m[2]).replace(/\s+/g, '').replace(/^100/, '')
    const info = infoUnitat(token)
    if (!info) continue
    if (info.unitat === 'kg' || info.unitat === 'g') return 'kg'
    if (info.unitat === 'L' || info.unitat === 'ml') return 'L'
    return 'unitat'
  }
  return null
}

/* ---------- Nom del producte (etiqueta de prestatge) ---------- */

const SUPERMERCATS_CONEGUTS = new Set([
  'mercadona',
  'lidl',
  'carrefour',
  'carrefour express',
  'carrefour market',
  'plusfresc',
  'dia',
  'bonarea',
  'consum',
  'caprabo',
  'aldi',
  'eroski',
  'bonpreu',
  'alcampo',
  'hipercor',
  'supercor',
  'spar',
  'condis',
  'sorli',
  'suma',
  'froiz',
  'gadis',
  'el corte ingles',
  'hiperdino',
])

const RE_NO_NOM =
  /\b(consumir preferentment|consumir antes|lot|lot[.:]|caducitat|caducidad|nif|cif|www\.|https?:|tel\.?|tel[eè]fon|tel[eé]fono|codi postal|c[oó]digo postal)\b/i

const RE_TOKEN_UNITAT =
  /\b\d+(?:[.,]\d+)?\s*(?:kg|kgs|kilos?|g|gr|grs|grams?|gramos?|l|lt|litres?|litros?|ml|cl|cc|uds?|unitats?|unidades?|u)\b\.?/gi

/** Neteja una línia perquè només quedi el possible nom del producte. */
export function netejarNomEtiqueta(llinia: string): string {
  let t = normalitzarEspais(llinia)
  // preus amb € i imports per unitat
  t = t.replace(/€\s*\d{1,4}\s*[.,]\s*\d{2}/g, ' ')
  t = t.replace(/\d{1,4}\s*[.,]\s*\d{2}\s*(?:€|eur(?:os?)?)/gi, ' ')
  t = t.replace(/\d{1,4}\s*[.,]\s*\d{2}\s*€?\s*\/\s*(?:kg|g|l|ml|ud|uds|u|100\s*g|100\s*ml)\b/gi, ' ')
  t = t.replace(/€\s*\/\s*(?:kg|g|l|ml|ud|uds|u|100\s*g|100\s*ml)\b/gi, ' ')
  // percentatges i sufixos de preu per unitat solts
  t = t.replace(/\b\d+(?:[.,]\d+)?\s*%/g, ' ')
  t = t.replace(/\/\s*(?:kg|g|l|ml|ud|uds|u|100\s*g|100\s*ml)\b/gi, ' ')
  // format del pack
  t = t.replace(RE_MULTIPACK, ' ')
  t = t.replace(RE_TOKEN_UNITAT, ' ')
  // paraules de preu soltes
  t = t.replace(/\b(p\.?\s?v\.?\s?p\.?|preu|precio|oferta|ara|abans|antes|estalvia|ahorro|iva\s*(incl[oò]s|inclos|inclosa)?)\b\.?/gi, ' ')
  t = normalitzarEspais(t).replace(/^[\s|·•\-–—:;,.(]+|[\s|·•\-–—:;,.]+$/g, '')
  return normalitzarEspais(t)
}

/** Tria el nom més probable del producte a partir de les línies de l'etiqueta. */
export function extreureNomEtiqueta(llinies: LiniaOcr[]): string {
  let millor = ''
  let millorPuntuacio = -Infinity
  const alcades = llinies.map((l) => l.alcada).filter((h) => h > 0)
  const alcadaMax = alcades.length > 0 ? Math.max(...alcades) : 0

  llinies.forEach((linia, index) => {
    const net = netejarNomEtiqueta(linia.text)
    if (!net) return
    const lletres = (net.match(/\p{L}/gu) ?? []).length
    const digits = (net.match(/\d/g) ?? []).length
    if (lletres < 3 || digits > lletres) return
    const clau = normalitzar(net)
    if (!clau || SUPERMERCATS_CONEGUTS.has(clau)) return
    // les capçaleres amb el nom del súper o l'eslògan no són el producte
    if (clau.split(' ').some((t) => SUPERMERCATS_CONEGUTS.has(t))) return
    if (/\bbon area\b/.test(clau)) return
    if (RE_NO_NOM.test(net)) return
    const paraulesAmbLletres = clau.split(' ').filter((p) => /[a-z]/.test(p)).length
    if (paraulesAmbLletres === 0) return
    // una línia amb un sol mot molt curt (p. ex. «kg», «ara») no és un nom
    if (lletres < 4 && paraulesAmbLletres < 2) return

    const alcadaRelativa = alcadaMax > 0 ? (linia.alcada / alcadaMax) * 14 : 0
    const confianca = Math.max(0, Math.min(100, linia.confianca)) * 0.03
    // les primeres línies tenen preferència lleugera; les de dalt solen ser el nom
    const posicio = Math.max(0, 3 - index) * 1.5
    const puntuacio = lletres * 0.55 + alcadaRelativa + confianca + posicio - (digits > 0 ? digits * 0.8 : 0)
    if (puntuacio > millorPuntuacio) {
      millorPuntuacio = puntuacio
      millor = net.slice(0, 80)
    }
  })

  return millor
}

/** Analitza les línies OCR d'una etiqueta de prestatge. */
export function parsejarEtiqueta(llinies: LiniaOcr[]): EtiquetaLlegida {
  const text = llinies.map((l) => l.text).join('\n')
  const preus = extreurePreus(llinies.map((l) => l.text))
  const textPla = llinies.map((l) => l.text).join(' ')
  const format = extreureFormat(textPla)
  const nom = extreureNomEtiqueta(llinies)
  const unitatBase = format
    ? unitatBaseDeFormat(format)
    : (unitatBaseDeReferencia(textPla) ?? 'unitat')
  return { text, nom, preus, format, unitatBase }
}

/* ---------- Tiquet de compra ---------- */

const RE_FINAL_PREU = /(-?\d{1,4}[.,]\d{2})\s*(?:€|eur\.?|[A-Za-z])?\s*$/
const RE_TRAILING_QTY =
  /\s+\d{1,3}\s*(?:x|×|\*|ud\.?|uds\.?|u\.?d\.?|unitats?|unidades?)\s*$/i
// línies que mai no són un article
const RE_NO_ARTICLE =
  /^(total|totales?|subtotal|suma|import|importe|base|iva|cuota|canvi|cambio|canvio|pagat|pagado|efectiu|efectivo|targeta|tarjeta|visa|mastercard|maestro|contactless|devoluci|devolucion|descompte|descuento|estalvi|ahorro|punts|puntos|saldo|client|cliente|tiquet|ticket|factura|data|fecha|hora|codi|codigo|nif|cif|tel|telefon|telefono|www|gracias|gracies|operacio|operacion|autoritzacio|autorizacion|numero|num|caixer|cajero|venda|venta|article|articles|unitats|unidades|preu|precio|descripcio|descripcion|efectivo|entregado|canvi|canvio|diner|dinero|bono|cupo|cupon|puntos|targeta|tarjeta|pin|signatura|firma|duplicat|duplicado|copia|còpia|resumen|resum)\b/
const RE_NO_ARTICLE_MIG =
  /(targeta|tarjeta|efectiu|efectivo|visa|mastercard|canvi|canvio|cambio|total|subtotal|iva|base imponible|import total|a pagar|gracias por su compra|gracies per la seva compra|gracias por su visita|tiquet|ticket|factura|nif|cif|tel[eè]fon|tel[eé]fono|www\.)/i

/** Converteix el text d'un tiquet en possibles línies d'article (nom + preu). */
export function parsejarTiquet(llinies: string[]): LiniaTiquet[] {
  const resultat: LiniaTiquet[] = []
  for (const crua of llinies) {
    const linia = normalitzarEspais(crua)
    if (linia.length < 3) continue
    const clau = normalitzar(linia)
    if (RE_NO_ARTICLE.test(clau)) continue
    if (RE_NO_ARTICLE_MIG.test(linia)) continue

    const m = RE_FINAL_PREU.exec(linia)
    if (!m) continue
    if (m[1].startsWith('-')) continue
    const preu = aNumero(m[1])
    if (!Number.isFinite(preu) || preu <= 0 || preu >= 10000) continue

    let nom = linia.slice(0, m.index).trim()
    let quantitat: number | null = null
    const q = /^(\d{1,3})\s*(?:x|×|\*|ud\.?|uds\.?|u\.?d\.?)\s+(.+)$/i.exec(nom)
    if (q) {
      quantitat = Number(q[1])
      nom = q[2].trim()
    }
    nom = nom.replace(RE_TRAILING_QTY, '').trim()
    nom = nom.replace(/^[\s|·•\-–—:;,.]+|[\s|·•\-–—:;,.]+$/g, '')
    nom = normalitzarEspais(nom)

    const lletres = (nom.match(/\p{L}/gu) ?? []).length
    const digits = (nom.match(/\d/g) ?? []).length
    if (lletres < 2 || digits > lletres * 2) continue
    if (quantitat !== null && (!Number.isInteger(quantitat) || quantitat <= 0 || quantitat > 999)) {
      quantitat = null
    }
    // evita codis numèrics i imports solts
    if (/^\d+[.,]?\d*$/.test(nom)) continue

    resultat.push({ nom: nom.slice(0, 80), preu, quantitat, incloure: true })
  }
  return resultat
}

const SUPERMERCATS_TIQUET: ReadonlyArray<readonly [string, RegExp]> = [
  ['Mercadona', /\bmercadona\b/],
  ['Lidl', /\blidl\b/],
  ['Carrefour', /\bcarrefour\b/],
  ['Plusfresc', /\bplusfresc\b/],
  ['BonÀrea', /\bbon\s?area\b/],
  ['Dia', /\bdia\b/],
  ['Consum', /\bconsum\b/],
  ['Caprabo', /\bcaprabo\b/],
  ['Aldi', /\baldi\b/],
  ['Eroski', /\beroski\b/],
  ['Bonpreu', /\bbonpreu\b/],
  ['Alcampo', /\balcampo\b/],
  ['Hipercor', /\bhipercor\b/],
  ['Supercor', /\bsupercor\b/],
]

/** Intenta endevinar el supermercat a partir del text del tiquet. */
export function detectarSupermercat(text: string): string | null {
  const norm = normalitzar(text)
  if (!norm) return null
  for (const [nom, re] of SUPERMERCATS_TIQUET) {
    if (re.test(norm)) return nom
  }
  return null
}
