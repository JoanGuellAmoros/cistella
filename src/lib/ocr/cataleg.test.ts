import { describe, expect, it } from 'vitest'
import type { Product } from '../../types'
import { millorsCoincidencies, producteProbable, puntuacioCoincidencia } from './cataleg'

function prod(id: string, nom: string, unitatBase: Product['unitatBase'] = 'unitat'): Product {
  return {
    id,
    workspaceId: 'ws',
    nom,
    unitatBase,
    actiu: true,
    updatedAt: '2026-01-01T00:00:00.000Z',
    dirty: 0,
  }
}

const cataleg = [
  prod('1', 'Llet semidesnatada', 'L'),
  prod('2', 'Pa de motlle'),
  prod('3', 'Oli d’oliva verge extra', 'L'),
  prod('4', 'Ous grans'),
]

describe('puntuacioCoincidencia', () => {
  it('dona 1 a noms idèntics (ignorant majúscules i accents)', () => {
    expect(puntuacioCoincidencia('LLET SEMIDESNATADA', 'Llet semidesnatada')).toBe(1)
    expect(puntuacioCoincidencia('oli d’oliva verge extra', 'Oli d’oliva verge extra')).toBe(1)
  })

  it('tolera el format afegit al nom detectat', () => {
    expect(puntuacioCoincidencia('LLET SEMIDESNATADA 1 L', 'Llet semidesnatada')).toBeGreaterThan(0.72)
  })

  it('tolera errades petites d’OCR', () => {
    expect(puntuacioCoincidencia('LLET SEMIDESNATAD', 'Llet semidesnatada')).toBeGreaterThan(0.72)
    expect(puntuacioCoincidencia('PA DE MOTLLE', 'Pa de motlle')).toBeGreaterThan(0.72)
  })

  it('no confon productes diferents', () => {
    expect(puntuacioCoincidencia('Llet sencera', 'Llet semidesnatada')).toBeLessThan(0.72)
    expect(puntuacioCoincidencia('Cafè moltuat', 'Llet semidesnatada')).toBeLessThan(0.4)
  })
})

describe('millorsCoincidencies i producteProbable', () => {
  it('retorna les coincidències ordenades per puntuació', () => {
    const res = millorsCoincidencies('LLET SEMIDESNATADA 1 L', cataleg)
    expect(res.length).toBeGreaterThan(0)
    expect(res[0].producte.id).toBe('1')
  })

  it('proposa un producte existent només si supera el llindar', () => {
    expect(producteProbable('OUS GRANS', cataleg)?.id).toBe('4')
    expect(producteProbable('Xocolata amb llet', cataleg)).toBeNull()
    expect(producteProbable('Llet sencera', cataleg)).toBeNull()
  })
})
