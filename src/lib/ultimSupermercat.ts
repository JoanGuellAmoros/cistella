import { db } from './db'

const META_ULTIM_SUPER = 'ultimSupermercat'

/** Recorda l'últim supermercat on s'ha registrat un preu per proposar-lo després. */
export async function recordarUltimSupermercat(storeId: string): Promise<void> {
  try {
    await db.meta.put({ key: META_ULTIM_SUPER, value: storeId })
  } catch {
    // no és crític
  }
}

export async function llegirUltimSupermercat(): Promise<string | null> {
  try {
    const fila = await db.meta.get(META_ULTIM_SUPER)
    return typeof fila?.value === 'string' ? fila.value : null
  } catch {
    return null
  }
}
