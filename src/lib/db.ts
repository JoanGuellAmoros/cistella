import Dexie, { type Table } from 'dexie'
import type { ListItem, MetaRow, PriceEntry, Product, ShoppingList, Store } from '../types'

export class CistellaDB extends Dexie {
  stores!: Table<Store, string>
  products!: Table<Product, string>
  prices!: Table<PriceEntry, string>
  lists!: Table<ShoppingList, string>
  items!: Table<ListItem, string>
  meta!: Table<MetaRow, string>

  constructor() {
    super('cistella')
    this.version(1).stores({
      stores: 'id, workspaceId, dirty',
      products: 'id, workspaceId, dirty',
      prices: 'id, workspaceId, productId, storeId, dirty',
      lists: 'id, workspaceId, dirty',
      items: 'id, workspaceId, listId, dirty',
      meta: 'key',
    })
  }
}

export const db = new CistellaDB()
