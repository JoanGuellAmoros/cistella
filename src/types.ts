export type Unitat = 'kg' | 'g' | 'L' | 'ml' | 'unitat'
export type UnitatBase = 'kg' | 'L' | 'unitat'

/** Fila local: camps en camelCase + control de sincronització. */
interface FilaLocal {
  id: string
  workspaceId: string
  updatedAt: string
  deletedAt?: string
  dirty: 0 | 1
}

export interface Workspace {
  id: string
  codi: string
  nom: string
  updatedAt: string
}

export interface Store extends FilaLocal {
  nom: string
  color: string
  ordre: number
  actiu: boolean
}

export interface Product extends FilaLocal {
  nom: string
  categoria?: string
  unitatBase: UnitatBase
  actiu: boolean
}

export interface PriceEntry extends FilaLocal {
  productId: string
  storeId: string
  preu: number
  packQty: number
  packUnitat: Unitat
  data: string // YYYY-MM-DD
  nota?: string
}

export interface ShoppingList extends FilaLocal {
  nom: string
  estat: 'activa' | 'arxivada'
  /** Supermercat assignat a la llista (opcional): els ítems mostren l'últim preu d'aquest supermercat. */
  storeId?: string
}

export interface ListItem extends FilaLocal {
  listId: string
  productId: string
  quantitat: number
  unitat: Unitat
  marcat: boolean
  nota?: string
  ordre: number
}

export interface MetaRow {
  key: string
  value: unknown
}
