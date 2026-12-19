import { describe, expect, it } from 'vitest'
import {
  detectarSupermercat,
  extreureFormat,
  extreurePreus,
  extreurePreusDeLinia,
  parsejarEtiqueta,
  parsejarTiquet,
  unitatBaseDeReferencia,
  type LiniaOcr,
} from './parseig'

function linia(text: string, alcada = 20, confianca = 90): LiniaOcr {
  return { text, alcada, confianca, x: 0, y: 0 }
}

describe('extreurePreus', () => {
  it('llegeix un preu amb coma i €', () => {
    expect(extreurePreusDeLinia('1,25 €').map((p) => p.valor)).toEqual([1.25])
  })

  it('llegeix un preu amb punt i € davant', () => {
    expect(extreurePreusDeLinia('€ 3.50').map((p) => p.valor)).toEqual([3.5])
  })

  it('ignora el preu per unitat (€/kg, €/L)', () => {
    expect(extreurePreusDeLinia('1,25 €/L')).toEqual([])
    expect(extreurePreusDeLinia('3,95 €/kg')).toEqual([])
    expect(extreurePreusDeLinia('€/kg 3,95')).toEqual([])
  })

  it('en una línia amb preu i preu per unitat només agafa el preu', () => {
    expect(extreurePreusDeLinia('1,25 € 1,25 €/L').map((p) => p.valor)).toEqual([1.25])
  })

  it('ignora estalvis, descomptes i percentatges', () => {
    expect(extreurePreusDeLinia('ESTALVIA 0,40 €')).toEqual([])
    expect(extreurePreusDeLinia('DTE 10% -0,20 €')).toEqual([])
  })

  it('en una promo «abans … ara …» es queda amb el preu actual', () => {
    expect(extreurePreusDeLinia('ABANS 2,10 € ARA 1,65 €').map((p) => p.valor)).toEqual([1.65])
  })

  it('descarta una línia que només té el preu «abans»', () => {
    expect(extreurePreusDeLinia('ABANS 2,10 €')).toEqual([])
  })

  it('agrega diverses línies, sense duplicats i amb els preus amb € primer', () => {
    const preus = extreurePreus(['1,25 €/L', 'ABANS 1,45 €', '1,25 €', '1,25', '3,10 €'])
    expect(preus.map((p) => p.valor)).toEqual([1.25, 3.1])
    expect(preus.every((p) => p.ambEuro)).toBe(true)
  })
})

describe('extreureFormat', () => {
  it('detecta grams, quilos, litres i mil·lilitres', () => {
    expect(extreureFormat('ARRÒS 1 kg')).toEqual({ qty: 1, unitat: 'kg' })
    expect(extreureFormat('CAFÈ 250 g')).toEqual({ qty: 250, unitat: 'g' })
    expect(extreureFormat('LLET 1,5L')).toEqual({ qty: 1.5, unitat: 'L' })
    expect(extreureFormat('PA 500g')).toEqual({ qty: 500, unitat: 'g' })
    expect(extreureFormat('REFRESC 33 cl')).toEqual({ qty: 330, unitat: 'ml' })
  })

  it('multiplica els packs (6 x 1,5 L = 9 L)', () => {
    expect(extreureFormat('AIGUA MINERAL 6 x 1,5 L')).toEqual({ qty: 9, unitat: 'L' })
    expect(extreureFormat('HAMBURGUESES 4 x 125 g')).toEqual({ qty: 500, unitat: 'g' })
  })

  it('detecta unitats', () => {
    expect(extreureFormat('OUS 12 uds')).toEqual({ qty: 12, unitat: 'unitat' })
  })

  it('no confon el preu per unitat amb un format', () => {
    expect(extreureFormat('OLI 0,75 L 6,95 €/L')).toEqual({ qty: 0.75, unitat: 'L' })
    expect(extreureFormat('3,95 €/kg')).toBeNull()
  })

  it('retorna null si no hi ha format', () => {
    expect(extreureFormat('PA DE MOTLLE')).toBeNull()
  })
})

describe('parsejarEtiqueta', () => {
  it('extreu nom, preu i format d’una etiqueta de prestatge', () => {
    const etiqueta = parsejarEtiqueta([
      linia('Mercadona', 16),
      linia('LLET SEMIDESNATADA 1 L', 34, 92),
      linia('1,25 €', 48, 95),
      linia('1,25 €/L', 14, 80),
      linia('ABANS 1,45 €', 14, 80),
    ])
    expect(etiqueta.nom).toBe('LLET SEMIDESNATADA')
    expect(etiqueta.preus.map((p) => p.valor)).toEqual([1.25])
    expect(etiqueta.format).toEqual({ qty: 1, unitat: 'L' })
    expect(etiqueta.unitatBase).toBe('L')
  })

  it('tria la línia més gran com a nom encara que el preu aparegui primer', () => {
    const etiqueta = parsejarEtiqueta([
      linia('OFERTA', 14),
      linia('2,15 €', 50),
      linia('FORMATGE CURAT', 30),
      linia('€/kg 21,50', 14),
    ])
    expect(etiqueta.nom).toBe('FORMATGE CURAT')
    expect(etiqueta.preus.map((p) => p.valor)).toEqual([2.15])
    // «€/kg 21,50» indica que es ven per pes encara que no s'hagi llegit el format
    expect(etiqueta.unitatBase).toBe('kg')
  })

  it('neteja el nom quan el preu és a la mateixa línia', () => {
    const etiqueta = parsejarEtiqueta([
      linia('OLI D’OLIVA VERGE EXTRA 1 L 6,95 €', 30),
      linia('13,90 €/L', 14),
    ])
    expect(etiqueta.nom).toBe("OLI D’OLIVA VERGE EXTRA")
    expect(etiqueta.preus.map((p) => p.valor)).toEqual([6.95])
    expect(etiqueta.format).toEqual({ qty: 1, unitat: 'L' })
  })

  it('infereix la unitat base a partir del format', () => {
    const kg = parsejarEtiqueta([linia('POMA FUJI', 30), linia('2,49 €', 40), linia('1 kg', 14)])
    expect(kg.format).toEqual({ qty: 1, unitat: 'kg' })
    expect(kg.unitatBase).toBe('kg')
  })

  it('no inventa noms amb línies que només són números o preus', () => {
    const etiqueta = parsejarEtiqueta([linia('1,25 €', 40), linia('12', 14)])
    expect(etiqueta.nom).toBe('')
  })

  it('descarta la capçalera del supermercat encara que tingui molt text', () => {
    const etiqueta = parsejarEtiqueta([
      linia('MERCADONA Hola, sóc el teu súper', 42, 95),
      linia('LLET SEMIDESNATADA', 65, 92),
      linia('1 L', 43, 92),
      linia('1,25 €', 120, 90),
    ])
    expect(etiqueta.nom).toBe('LLET SEMIDESNATADA')
    expect(etiqueta.preus.map((p) => p.valor)).toEqual([1.25])
  })
})

describe('parsejarTiquet', () => {
  const tiquet = [
    'MERCADONA S.A.',
    'C/ MAJOR 12',
    '12/05/2026 18:30',
    'LLET SEMIDESNATADA 1L    1,25 A',
    'PA DE MOTLLE 500G        0,95 A',
    '2 X IOGUR NATURAL        1,10 A',
    'TOTAL                    3,30',
    'TARGETA                  3,30',
    'IVA 10%                  0,30',
    '',
  ]

  it('extreu només les línies d’article amb el seu preu', () => {
    const files = parsejarTiquet(tiquet)
    expect(files).toHaveLength(3)
    expect(files[0]).toMatchObject({ nom: 'LLET SEMIDESNATADA 1L', preu: 1.25, quantitat: null, incloure: true })
    expect(files[1]).toMatchObject({ nom: 'PA DE MOTLLE 500G', preu: 0.95 })
    expect(files[2]).toMatchObject({ nom: 'IOGUR NATURAL', preu: 1.1, quantitat: 2 })
  })

  it('ignora línies sense preu final o amb imports negatius', () => {
    const files = parsejarTiquet([
      'GRÀCIES PER LA SEVA COMPRA',
      'DESCOMPTE -0,50',
      'OFERTA 3X2',
      'AIGUA 1,5L 0,45',
    ])
    expect(files).toHaveLength(1)
    expect(files[0]).toMatchObject({ nom: 'AIGUA 1,5L', preu: 0.45 })
  })
})

describe('detectarSupermercat', () => {
  it('reconeix el supermercat pel text del tiquet', () => {
    expect(detectarSupermercat('MERCADONA S.A.\nC/ MAJOR 12')).toBe('Mercadona')
    expect(detectarSupermercat('LIDL SUPERMERCATS\n...')).toBe('Lidl')
    expect(detectarSupermercat('BONÀREA\n...')).toBe('BonÀrea')
    expect(detectarSupermercat('PA DE MOTLLE 0,95')).toBeNull()
  })
})

describe('unitat base a partir del preu de referència', () => {
  it('dedueix litres, quilos o unitats del preu per unitat', () => {
    expect(unitatBaseDeReferencia('LLET 1,25 €/L')).toBe('L')
    expect(unitatBaseDeReferencia('PA 3,95 €/kg')).toBe('kg')
    expect(unitatBaseDeReferencia('FORMATGE 12,50 € / kg')).toBe('kg')
    expect(unitatBaseDeReferencia('DETERGENT 0,35 €/ud')).toBe('unitat')
    expect(unitatBaseDeReferencia('ARROS 0,42 €/100 g')).toBe('kg')
    expect(unitatBaseDeReferencia('PA 1,90 €/kilo')).toBe('kg')
    expect(unitatBaseDeReferencia('LLET 1,25 €')).toBeNull()
  })

  it("si no hi ha format, l'etiqueta adopta la unitat base del preu de referència", () => {
    const etiqueta = parsejarEtiqueta([
      linia('MERCADONA', 42, 95),
      linia('LLET SEMIDESNATADA', 65, 92),
      linia('1,25 €/L', 57, 89),
      linia('1,25 €', 120, 90),
    ])
    expect(etiqueta.format).toBeNull()
    expect(etiqueta.unitatBase).toBe('L')
  })
})
