import type { Unitat, UnitatBase } from '../types'

const INFO: Record<Unitat, { base: UnitatBase; factor: number }> = {
  kg: { base: 'kg', factor: 1 },
  g: { base: 'kg', factor: 0.001 },
  L: { base: 'L', factor: 1 },
  ml: { base: 'L', factor: 0.001 },
  unitat: { base: 'unitat', factor: 1 },
}

export const UNITATS: Unitat[] = ['kg', 'g', 'L', 'ml', 'unitat']
export const UNITATS_BASE: UnitatBase[] = ['kg', 'L', 'unitat']

export function unitatsCompatibles(base: UnitatBase): Unitat[] {
  return UNITATS.filter((u) => INFO[u].base === base)
}

export function unitatBaseDe(u: Unitat): UnitatBase {
  return INFO[u].base
}

export function aBase(quantitat: number, unitat: Unitat): number {
  return quantitat * INFO[unitat].factor
}

export function preuPerUnitat(preu: number, packQty: number, packUnitat: Unitat): number | null {
  const q = aBase(packQty, packUnitat)
  if (!Number.isFinite(q) || q <= 0) return null
  return preu / q
}

export function etiquetaUnitat(base: UnitatBase): string {
  return base === 'unitat' ? 'unitat' : base
}

export function etiquetaPreuUnitat(base: UnitatBase): string {
  return base === 'unitat' ? '€/u' : `€/${base}`
}

export function formatPreuUnitat(valor: number, base: UnitatBase): string {
  const decimals = base === 'unitat' ? 2 : 3
  const fmt = new Intl.NumberFormat('ca-ES', {
    minimumFractionDigits: 2,
    maximumFractionDigits: decimals,
  })
  return `${fmt.format(valor)} ${etiquetaPreuUnitat(base)}`
}

export function formatQuantitat(quantitat: number, unitat: Unitat): string {
  return formatPack(quantitat, unitat)
}

export function formatPack(quantitat: number, unitat: Unitat): string {
  const fmt = new Intl.NumberFormat('ca-ES', { maximumFractionDigits: 3 })
  const etiqueta = unitat === 'unitat' ? (quantitat === 1 ? 'unitat' : 'unitats') : unitat
  return `${fmt.format(quantitat)} ${etiqueta}`
}
