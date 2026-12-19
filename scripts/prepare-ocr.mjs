// Prepara els fitxers de Tesseract.js per servir-los des de la mateixa app
// (sense CDN extern): així l'OCR funciona també sense connexió un cop cachejat.
//
// Ús: node scripts/prepare-ocr.mjs   (s'executa sol abans de `dev` i `build`)
//
// Els fitxers resultants van a public/tesseract/ (ignorat per git).

import { createWriteStream, existsSync, mkdirSync, copyFileSync, statSync } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..')
const desti = join(arrel, 'public', 'tesseract')
const destiLang = join(desti, 'lang')

// Models ràpids de tessdata (més lleugers que els «best»: ~1,8 MB en total).
// Es pot canviar per https://tessdata.projectnaptha.com/4.0.0 si cal més precisió.
const BASE_MODELS = process.env.CISTELLA_OCR_MODELS ?? 'https://tessdata.projectnaptha.com/4.0.0_fast'
const IDIOMES = ['cat', 'spa']

// Nuclis LSTM: el worker tria el que suporti el navegador (relaxed SIMD → SIMD → estàndard).
const NUCLIS = [
  'tesseract-core-relaxedsimd-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-lstm.wasm.js',
]

mkdirSync(destiLang, { recursive: true })

function copiar(si, nom) {
  const sortida = join(desti, nom)
  const origen = join(arrel, 'node_modules', si, nom)
  if (!existsSync(origen)) {
    throw new Error(`No es troba ${origen}. Executa abans «npm install».`)
  }
  if (existsSync(sortida) && statSync(sortida).size === statSync(origen).size) return
  copyFileSync(origen, sortida)
}

copiar(join('tesseract.js', 'dist'), 'worker.min.js')
for (const nucli of NUCLIS) copiar(join('tesseract.js-core'), nucli)

async function descarregar(url, sortida) {
  if (existsSync(sortida) && statSync(sortida).size > 1000) return
  const resposta = await fetch(url)
  if (!resposta.ok || !resposta.body) {
    throw new Error(`No s'ha pogut descarregar ${url} (${resposta.status})`)
  }
  const temporal = `${sortida}.tmp`
  await pipeline(Readable.fromWeb(resposta.body), createWriteStream(temporal))
  const { renameSync } = await import('node:fs')
  renameSync(temporal, sortida)
}

await Promise.all(
  IDIOMES.map((idioma) =>
    descarregar(`${BASE_MODELS}/${idioma}.traineddata.gz`, join(destiLang, `${idioma}.traineddata.gz`)),
  ),
)

console.log('[ocr] Fitxers de Tesseract llestos a public/tesseract/')
