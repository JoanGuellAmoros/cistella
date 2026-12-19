const COSTAT_MAX = 1800

export interface ImatgePreparada {
  blob: Blob
  amplada: number
  alcada: number
}

function carregarImatge(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("No s'ha pogut obrir la foto. Prova amb una altra imatge."))
    img.src = url
  })
}

/**
 * Redueix la foto (màxim 1800 px de costat), la passa a escala de grisos i
 * estira el contrast per facilitar la lectura del text.
 */
export async function prepararImatge(fitxer: Blob): Promise<ImatgePreparada> {
  const url = URL.createObjectURL(fitxer)
  try {
    const img = await carregarImatge(url)
    const origenAmplada = img.naturalWidth || img.width
    const origenAlcada = img.naturalHeight || img.height
    if (!origenAmplada || !origenAlcada) {
      throw new Error("La imatge no és vàlida.")
    }
    const escala = Math.min(1, COSTAT_MAX / Math.max(origenAmplada, origenAlcada))
    const amplada = Math.max(1, Math.round(origenAmplada * escala))
    const alcada = Math.max(1, Math.round(origenAlcada * escala))

    const canvas = document.createElement('canvas')
    canvas.width = amplada
    canvas.height = alcada
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) throw new Error('Aquest navegador no permet processar la imatge.')
    ctx.drawImage(img, 0, 0, amplada, alcada)

    const dades = ctx.getImageData(0, 0, amplada, alcada)
    const p = dades.data

    const histograma = new Uint32Array(256)
    for (let i = 0; i < p.length; i += 4) {
      const gris = Math.round(p[i] * 0.299 + p[i + 1] * 0.587 + p[i + 2] * 0.114)
      p[i] = gris
      p[i + 1] = gris
      p[i + 2] = gris
      histograma[gris]++
    }

    // Percentils 2 % i 98 % per estirar el contrast.
    const total = amplada * alcada
    const minim = total * 0.02
    let baix = 0
    let acumulat = 0
    for (let v = 0; v < 256; v++) {
      acumulat += histograma[v]
      if (acumulat >= minim) {
        baix = v
        break
      }
    }
    let alt = 255
    acumulat = 0
    for (let v = 255; v >= 0; v--) {
      acumulat += histograma[v]
      if (acumulat >= minim) {
        alt = v
        break
      }
    }
    const rang = alt - baix
    if (rang > 16) {
      const lut = new Uint8ClampedArray(256)
      for (let v = 0; v < 256; v++) {
        lut[v] = Math.round(((v - baix) * 255) / rang)
      }
      for (let i = 0; i < p.length; i += 4) {
        const gris = lut[p[i]]
        p[i] = gris
        p[i + 1] = gris
        p[i + 2] = gris
      }
    }
    ctx.putImageData(dades, 0, 0)

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("No s'ha pogut preparar la imatge."))),
        'image/jpeg',
        0.92,
      )
    })
    return { blob, amplada, alcada }
  } finally {
    URL.revokeObjectURL(url)
  }
}
