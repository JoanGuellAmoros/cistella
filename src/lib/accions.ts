import { db } from './db'
import { araISO, nouCodi, nouId } from './id'
import { buscarEspaiPerCodi, demanarSync } from './sync'
import { teSupabase } from './supabase'
import type {
  ListItem,
  PriceEntry,
  Product,
  ShoppingList,
  Store,
  Unitat,
  UnitatBase,
  Workspace,
} from '../types'

export const COLORS_SUPER = [
  '#2F7D5B',
  '#2563EB',
  '#DC2626',
  '#EA580C',
  '#DB2777',
  '#CA8A04',
  '#0891B2',
  '#7C3AED',
  '#65A30D',
  '#475569',
]

const SUPERMERCATS_INICIALS: ReadonlyArray<readonly [string, string]> = [
  ['Carrefour Express', '#2F7D5B'],
  ['Mercadona', '#16A34A'],
  ['Lidl', '#2563EB'],
  ['Plusfresc', '#0891B2'],
  ['Dia', '#DC2626'],
  ['BonÀrea', '#7C3AED'],
  ['Consum', '#EA580C'],
  ['Caprabo', '#DB2777'],
]

/* ---------- Espai de treball ---------- */

export async function obtenirWorkspace(): Promise<Workspace | undefined> {
  const fila = await db.meta.get('workspace')
  return fila ? (fila.value as Workspace) : undefined
}

export async function desarWorkspace(ws: Workspace): Promise<void> {
  await db.meta.put({ key: 'workspace', value: ws })
}

export async function crearEspai(nom: string): Promise<Workspace> {
  const now = araISO()
  const ws: Workspace = {
    id: nouId(),
    codi: nouCodi(),
    nom: nom.trim() || 'Casa',
    updatedAt: now,
  }
  const botigues: Store[] = SUPERMERCATS_INICIALS.map(([nomBotiga, color], index) => ({
    id: nouId(),
    workspaceId: ws.id,
    nom: nomBotiga,
    color,
    ordre: index,
    actiu: true,
    updatedAt: now,
    dirty: 1,
  }))
  await db.transaction('rw', db.meta, db.stores, async () => {
    await db.meta.put({ key: 'workspace', value: ws })
    await db.stores.bulkPut(botigues)
  })
  return ws
}

export async function unirEspai(codi: string): Promise<{ ws: Workspace | null; motiu?: string }> {
  const net = codi.trim().toLowerCase()
  if (!net) return { ws: null, motiu: 'Escriu un codi.' }
  if (teSupabase) {
    if (!navigator.onLine) return { ws: null, motiu: 'Cal connexió a internet per unir-te a un espai.' }
    const trobat = await buscarEspaiPerCodi(net)
    if (!trobat) return { ws: null, motiu: 'No existeix cap espai amb aquest codi.' }
    await desarWorkspace(trobat)
    return { ws: trobat }
  }
  const local = await obtenirWorkspace()
  if (local && local.codi === net) return { ws: local }
  return {
    ws: null,
    motiu: 'Aquest dispositiu encara no està connectat al núvol, així que només pot obrir el seu propi espai.',
  }
}

export async function canviarNomEspai(ws: Workspace, nom: string): Promise<void> {
  const nou = { ...ws, nom: nom.trim() || ws.nom, updatedAt: araISO() }
  await desarWorkspace(nou)
  demanarSync()
}

/* ---------- Llistes ---------- */

export async function crearLlista(ws: Workspace, nom: string): Promise<ShoppingList> {
  const now = araISO()
  const llista: ShoppingList = {
    id: nouId(),
    workspaceId: ws.id,
    nom: nom.trim() || 'Llista sense nom',
    estat: 'activa',
    updatedAt: now,
    dirty: 1,
  }
  await db.lists.put(llista)
  demanarSync()
  return llista
}

export async function reanomenarLlista(id: string, nom: string): Promise<void> {
  await db.lists.update(id, { nom: nom.trim() || 'Llista', updatedAt: araISO(), dirty: 1 })
  demanarSync()
}

export async function canviarEstatLlista(id: string, estat: ShoppingList['estat']): Promise<void> {
  await db.lists.update(id, { estat, updatedAt: araISO(), dirty: 1 })
  demanarSync()
}

export async function assignarSupermercatLlista(
  id: string,
  storeId: string | undefined,
): Promise<void> {
  await db.lists.update(id, { storeId: storeId || undefined, updatedAt: araISO(), dirty: 1 })
  demanarSync()
}

export async function esborrarLlista(id: string): Promise<void> {
  const now = araISO()
  await db.transaction('rw', db.lists, db.items, async () => {
    await db.lists.update(id, { deletedAt: now, updatedAt: now, dirty: 1 })
    await db.items
      .where('listId')
      .equals(id)
      .modify({ deletedAt: now, updatedAt: now, dirty: 1 })
  })
  demanarSync()
}

/* ---------- Ítems de llista ---------- */

export async function afegirItem(
  ws: Workspace,
  listId: string,
  productId: string,
  quantitat: number,
  unitat: Unitat,
): Promise<void> {
  const existents = await db.items.where('listId').equals(listId).toArray()
  const actius = existents.filter((i) => !i.deletedAt)
  const ordre = actius.reduce((m, i) => Math.max(m, i.ordre), -1) + 1
  const item: ListItem = {
    id: nouId(),
    workspaceId: ws.id,
    listId,
    productId,
    quantitat,
    unitat,
    marcat: false,
    ordre,
    updatedAt: araISO(),
    dirty: 1,
  }
  await db.items.put(item)
  demanarSync()
}

export async function actualitzarItem(
  id: string,
  canvis: Partial<Pick<ListItem, 'quantitat' | 'unitat' | 'marcat' | 'nota'>>,
): Promise<void> {
  await db.items.update(id, { ...canvis, updatedAt: araISO(), dirty: 1 })
  demanarSync()
}

export async function esborrarItem(id: string): Promise<void> {
  const now = araISO()
  await db.items.update(id, { deletedAt: now, updatedAt: now, dirty: 1 })
  demanarSync()
}

/* ---------- Productes ---------- */

export async function crearProducte(
  ws: Workspace,
  nom: string,
  unitatBase: UnitatBase,
  categoria?: string,
): Promise<Product> {
  const producte: Product = {
    id: nouId(),
    workspaceId: ws.id,
    nom: nom.trim(),
    categoria: categoria?.trim() || undefined,
    unitatBase,
    actiu: true,
    updatedAt: araISO(),
    dirty: 1,
  }
  await db.products.put(producte)
  demanarSync()
  return producte
}

export async function actualitzarProducte(
  id: string,
  canvis: Partial<Pick<Product, 'nom' | 'categoria' | 'unitatBase'>>,
): Promise<void> {
  await db.products.update(id, { ...canvis, updatedAt: araISO(), dirty: 1 })
  demanarSync()
}

export async function esborrarProducte(id: string): Promise<void> {
  const now = araISO()
  await db.products.update(id, { deletedAt: now, updatedAt: now, dirty: 1 })
  demanarSync()
}

/* ---------- Supermercats ---------- */

export async function crearSupermercat(ws: Workspace, nom: string, color: string): Promise<Store> {
  const existents = await db.stores.where('workspaceId').equals(ws.id).toArray()
  const ordre = existents.reduce((m, s) => Math.max(m, s.ordre), -1) + 1
  const botiga: Store = {
    id: nouId(),
    workspaceId: ws.id,
    nom: nom.trim(),
    color,
    ordre,
    actiu: true,
    updatedAt: araISO(),
    dirty: 1,
  }
  await db.stores.put(botiga)
  demanarSync()
  return botiga
}

export async function actualitzarSupermercat(
  id: string,
  canvis: Partial<Pick<Store, 'nom' | 'color'>>,
): Promise<void> {
  await db.stores.update(id, { ...canvis, updatedAt: araISO(), dirty: 1 })
  demanarSync()
}

export async function esborrarSupermercat(id: string): Promise<void> {
  const now = araISO()
  await db.stores.update(id, { deletedAt: now, updatedAt: now, dirty: 1 })
  demanarSync()
}

/* ---------- Preus ---------- */

export interface DadesPreu {
  productId: string
  storeId: string
  preu: number
  packQty: number
  packUnitat: Unitat
  data: string
  nota?: string
}

export async function afegirPreu(ws: Workspace, dades: DadesPreu): Promise<PriceEntry> {
  const entrada: PriceEntry = {
    id: nouId(),
    workspaceId: ws.id,
    productId: dades.productId,
    storeId: dades.storeId,
    preu: dades.preu,
    packQty: dades.packQty,
    packUnitat: dades.packUnitat,
    data: dades.data,
    nota: dades.nota?.trim() || undefined,
    updatedAt: araISO(),
    dirty: 1,
  }
  await db.prices.put(entrada)
  demanarSync()
  return entrada
}

export async function esborrarPreu(id: string): Promise<void> {
  const now = araISO()
  await db.prices.update(id, { deletedAt: now, updatedAt: now, dirty: 1 })
  demanarSync()
}

/* ---------- Utilitats ---------- */

export function linkEspai(ws: Workspace): string {
  const base = `${window.location.origin}${window.location.pathname}`
  return `${base}#/w/${ws.codi}`
}
