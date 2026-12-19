import { db } from './db'
import { demanarSync } from './sync'
import type { ListItem, PriceEntry, Product, ShoppingList, Store, Workspace } from '../types'

export interface Backup {
  versio: 1
  exportat: string
  workspace: Workspace
  stores: Store[]
  products: Product[]
  priceEntries: PriceEntry[]
  lists: ShoppingList[]
  listItems: ListItem[]
}

export async function exportarBackup(ws: Workspace): Promise<Backup> {
  const [stores, products, priceEntries, lists, listItems] = await Promise.all([
    db.stores.where('workspaceId').equals(ws.id).toArray(),
    db.products.where('workspaceId').equals(ws.id).toArray(),
    db.prices.where('workspaceId').equals(ws.id).toArray(),
    db.lists.where('workspaceId').equals(ws.id).toArray(),
    db.items.where('workspaceId').equals(ws.id).toArray(),
  ])
  return {
    versio: 1,
    exportat: new Date().toISOString(),
    workspace: ws,
    stores,
    products,
    priceEntries,
    lists,
    listItems,
  }
}

export function descarregarJson(contingut: unknown, nomFitxer: string): void {
  const blob = new Blob([JSON.stringify(contingut, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomFitxer
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

function esArray(v: unknown): v is unknown[] {
  return Array.isArray(v)
}

export async function importarBackup(ws: Workspace, text: string): Promise<{ importades: number }> {
  let backup: Partial<Backup>
  try {
    backup = JSON.parse(text) as Partial<Backup>
  } catch {
    throw new Error('El fitxer no és un JSON vàlid.')
  }
  if (!backup || backup.versio !== 1) {
    throw new Error('El fitxer no té el format de còpia de Cistella.')
  }
  const camps = ['stores', 'products', 'priceEntries', 'lists', 'listItems'] as const
  for (const camp of camps) {
    if (backup[camp] !== undefined && !esArray(backup[camp])) {
      throw new Error(`El camp "${camp}" del fitxer no és vàlid.`)
    }
  }
  const now = new Date().toISOString()
  const stores = ((backup.stores ?? []) as Store[]).map((r) => ({
    ...r,
    workspaceId: ws.id,
    dirty: 1 as const,
    updatedAt: r.updatedAt || now,
  }))
  const products = ((backup.products ?? []) as Product[]).map((r) => ({
    ...r,
    workspaceId: ws.id,
    dirty: 1 as const,
    updatedAt: r.updatedAt || now,
  }))
  const priceEntries = ((backup.priceEntries ?? []) as PriceEntry[]).map((r) => ({
    ...r,
    workspaceId: ws.id,
    dirty: 1 as const,
    updatedAt: r.updatedAt || now,
  }))
  const lists = ((backup.lists ?? []) as ShoppingList[]).map((r) => ({
    ...r,
    workspaceId: ws.id,
    dirty: 1 as const,
    updatedAt: r.updatedAt || now,
  }))
  const listItems = ((backup.listItems ?? []) as ListItem[]).map((r) => ({
    ...r,
    workspaceId: ws.id,
    dirty: 1 as const,
    updatedAt: r.updatedAt || now,
  }))
  await db.transaction('rw', db.stores, db.products, db.prices, db.lists, db.items, async () => {
    if (stores.length) await db.stores.bulkPut(stores)
    if (products.length) await db.products.bulkPut(products)
    if (priceEntries.length) await db.prices.bulkPut(priceEntries)
    if (lists.length) await db.lists.bulkPut(lists)
    if (listItems.length) await db.items.bulkPut(listItems)
  })
  demanarSync()
  return {
    importades: stores.length + products.length + priceEntries.length + lists.length + listItems.length,
  }
}

export async function esborrarDadesLocals(): Promise<void> {
  await db.transaction(
    'rw',
    [db.stores, db.products, db.prices, db.lists, db.items, db.meta],
    async () => {
      await Promise.all([
        db.stores.clear(),
        db.products.clear(),
        db.prices.clear(),
        db.lists.clear(),
        db.items.clear(),
        db.meta.clear(),
      ])
    },
  )
}
