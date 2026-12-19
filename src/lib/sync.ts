import { useSyncExternalStore } from 'react'
import type { Table } from 'dexie'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { db } from './db'
import { supabase, teSupabase } from './supabase'
import { araISO } from './id'
import type { ListItem, PriceEntry, Product, ShoppingList, Store, Workspace } from '../types'

export type EstatSync = 'local' | 'inactiu' | 'sincronitzant' | 'offline' | 'error'

export interface SyncInfo {
  estat: EstatSync
  pendents: number
  ultimaSincro?: string
  error?: string
}

let info: SyncInfo = { estat: teSupabase ? 'inactiu' : 'local', pendents: 0 }
const oients = new Set<() => void>()

function emetre() {
  oients.forEach((f) => f())
}

export function setInfo(parcial: Partial<SyncInfo>) {
  info = { ...info, ...parcial }
  emetre()
}

export function getInfo(): SyncInfo {
  return info
}

function subscriu(f: () => void) {
  oients.add(f)
  return () => {
    oients.delete(f)
  }
}

export function useSyncInfo(): SyncInfo {
  return useSyncExternalStore(subscriu, getInfo)
}

type Fila = { id: string; updatedAt: string; dirty: 0 | 1 }
type Remot = Record<string, unknown>

function text(v: unknown): string {
  return v == null ? '' : String(v)
}

function textOpcional(v: unknown): string | undefined {
  return v == null ? undefined : String(v)
}

function storeAremot(s: Store): Remot {
  return {
    id: s.id,
    workspace_id: s.workspaceId,
    nom: s.nom,
    color: s.color,
    ordre: s.ordre,
    actiu: s.actiu,
    updated_at: s.updatedAt,
    deleted_at: s.deletedAt ?? null,
  }
}

function remotAstore(r: Remot): Store {
  return {
    id: text(r.id),
    workspaceId: text(r.workspace_id),
    nom: text(r.nom),
    color: text(r.color) || '#2F7D5B',
    ordre: Number(r.ordre ?? 0),
    actiu: Boolean(r.actiu),
    updatedAt: text(r.updated_at),
    deletedAt: textOpcional(r.deleted_at),
    dirty: 0,
  }
}

function productAremot(p: Product): Remot {
  return {
    id: p.id,
    workspace_id: p.workspaceId,
    nom: p.nom,
    categoria: p.categoria ?? null,
    unitat_base: p.unitatBase,
    actiu: p.actiu,
    updated_at: p.updatedAt,
    deleted_at: p.deletedAt ?? null,
  }
}

function remotAproduct(r: Remot): Product {
  return {
    id: text(r.id),
    workspaceId: text(r.workspace_id),
    nom: text(r.nom),
    categoria: textOpcional(r.categoria),
    unitatBase: (text(r.unitat_base) || 'unitat') as Product['unitatBase'],
    actiu: Boolean(r.actiu),
    updatedAt: text(r.updated_at),
    deletedAt: textOpcional(r.deleted_at),
    dirty: 0,
  }
}

function preuAremot(p: PriceEntry): Remot {
  return {
    id: p.id,
    workspace_id: p.workspaceId,
    product_id: p.productId,
    store_id: p.storeId,
    preu: p.preu,
    pack_qty: p.packQty,
    pack_unitat: p.packUnitat,
    data: p.data,
    nota: p.nota ?? null,
    updated_at: p.updatedAt,
    deleted_at: p.deletedAt ?? null,
  }
}

function remotApreu(r: Remot): PriceEntry {
  return {
    id: text(r.id),
    workspaceId: text(r.workspace_id),
    productId: text(r.product_id),
    storeId: text(r.store_id),
    preu: Number(r.preu ?? 0),
    packQty: Number(r.pack_qty ?? 1),
    packUnitat: (text(r.pack_unitat) || 'unitat') as PriceEntry['packUnitat'],
    data: text(r.data),
    nota: textOpcional(r.nota),
    updatedAt: text(r.updated_at),
    deletedAt: textOpcional(r.deleted_at),
    dirty: 0,
  }
}

function llistaAremot(l: ShoppingList): Remot {
  return {
    id: l.id,
    workspace_id: l.workspaceId,
    nom: l.nom,
    estat: l.estat,
    store_id: l.storeId ?? null,
    updated_at: l.updatedAt,
    deleted_at: l.deletedAt ?? null,
  }
}

/** Igual que llistaAremot però sense store_id, per si la migració 0002 encara no s'ha aplicat. */
function llistaAremotSenseBotiga(l: ShoppingList): Remot {
  return {
    id: l.id,
    workspace_id: l.workspaceId,
    nom: l.nom,
    estat: l.estat,
    updated_at: l.updatedAt,
    deleted_at: l.deletedAt ?? null,
  }
}

function remotAllista(r: Remot): ShoppingList {
  return {
    id: text(r.id),
    workspaceId: text(r.workspace_id),
    nom: text(r.nom),
    estat: text(r.estat) === 'arxivada' ? 'arxivada' : 'activa',
    storeId: textOpcional(r.store_id),
    updatedAt: text(r.updated_at),
    deletedAt: textOpcional(r.deleted_at),
    dirty: 0,
  }
}

function itemAremot(i: ListItem): Remot {
  return {
    id: i.id,
    workspace_id: i.workspaceId,
    list_id: i.listId,
    product_id: i.productId,
    quantitat: i.quantitat,
    unitat: i.unitat,
    marcat: i.marcat,
    nota: i.nota ?? null,
    ordre: i.ordre,
    updated_at: i.updatedAt,
    deleted_at: i.deletedAt ?? null,
  }
}

function remotAitem(r: Remot): ListItem {
  return {
    id: text(r.id),
    workspaceId: text(r.workspace_id),
    listId: text(r.list_id),
    productId: text(r.product_id),
    quantitat: Number(r.quantitat ?? 1),
    unitat: (text(r.unitat) || 'unitat') as ListItem['unitat'],
    marcat: Boolean(r.marcat),
    nota: textOpcional(r.nota),
    ordre: Number(r.ordre ?? 0),
    updatedAt: text(r.updated_at),
    deletedAt: textOpcional(r.deleted_at),
    dirty: 0,
  }
}

export async function comptarPendents(): Promise<number> {
  const comptes = await Promise.all([
    db.stores.where('dirty').equals(1).count(),
    db.products.where('dirty').equals(1).count(),
    db.prices.where('dirty').equals(1).count(),
    db.lists.where('dirty').equals(1).count(),
    db.items.where('dirty').equals(1).count(),
  ])
  return comptes.reduce((a, b) => a + b, 0)
}

export async function actualitzarPendents(): Promise<void> {
  const pendents = await comptarPendents()
  if (pendents !== info.pendents) setInfo({ pendents })
}

async function pujar<T extends { id: string; dirty: 0 | 1 }>(
  taula: Table<T, string>,
  taulaRemota: string,
  filaAremot: (r: T) => Remot,
): Promise<void> {
  const brutes = await taula.where('dirty').equals(1).toArray()
  if (brutes.length === 0) return
  for (let i = 0; i < brutes.length; i += 200) {
    const lot = brutes.slice(i, i + 200)
    const { error } = await supabase!.from(taulaRemota).upsert(lot.map(filaAremot))
    if (error) throw new Error(`${taulaRemota}: ${error.message}`)
    const ids = lot.map((r) => r.id)
    await taula
      .where('id')
      .anyOf(ids)
      .modify((fila) => {
        fila.dirty = 0
      })
  }
}

async function baixar<T extends Fila>(
  taula: Table<T, string>,
  taulaRemota: string,
  remotATaula: (r: Remot) => T,
  wsId: string,
): Promise<void> {
  const { data, error } = await supabase!.from(taulaRemota).select('*').eq('workspace_id', wsId)
  if (error) throw new Error(`${taulaRemota}: ${error.message}`)
  const remots = ((data ?? []) as Remot[]).map(remotATaula)
  const locals = await taula.where('workspaceId').equals(wsId).toArray()
  const perId = new Map<string, T>(locals.map((r) => [r.id, r]))
  const aPosar: T[] = []
  for (const rem of remots) {
    const loc = perId.get(rem.id)
    if (!loc) {
      aPosar.push(rem)
      continue
    }
    // Last-write-wins: si el canvi local és més nou i encara no s'ha pujat, es respecta.
    if (loc.dirty === 1 && loc.updatedAt >= rem.updatedAt) continue
    aPosar.push(rem)
  }
  if (aPosar.length > 0) await taula.bulkPut(aPosar)
}

/** null = encara no ho sabem, true = la columna store_id existeix, false = migració 0002 pendent. */
let storeIdAlServidor: boolean | null = null

async function pujarLlistes(): Promise<void> {
  const brutes = await db.lists.where('dirty').equals(1).toArray()
  if (brutes.length === 0) return
  const portaBotiga = brutes.some((l) => l.storeId !== undefined)
  // Si sabem del cert que la columna no hi és i cap llista en porta, evitem l'intent fallit.
  if (storeIdAlServidor === false && !portaBotiga) {
    await pujar(db.lists, 'lists', llistaAremotSenseBotiga)
    return
  }
  try {
    await pujar(db.lists, 'lists', llistaAremot)
    storeIdAlServidor = true
  } catch (e) {
    const missatge = e instanceof Error ? e.message : String(e)
    if (!/store_id/i.test(missatge)) throw e
    // La columna store_id encara no existeix al servidor (migració 0002 pendent):
    // es puja la resta de camps per no bloquejar la sincronització i es reintentarà.
    storeIdAlServidor = false
    const ambBotiga = brutes.filter((l) => l.storeId !== undefined).map((l) => l.id)
    await pujar(db.lists, 'lists', llistaAremotSenseBotiga)
    if (ambBotiga.length > 0) {
      await db.lists.where('id').anyOf(ambBotiga).modify({ dirty: 1 })
    }
  }
}

let enCurs = false
let reintentar = false

export async function sincronitzar(ws: Workspace): Promise<void> {
  if (!supabase) {
    setInfo({ estat: 'local' })
    return
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    setInfo({ estat: 'offline', pendents: await comptarPendents() })
    return
  }
  if (enCurs) {
    reintentar = true
    return
  }
  enCurs = true
  setInfo({ estat: 'sincronitzant', error: undefined })
  try {
    const { error: eWs } = await supabase.from('workspaces').upsert({
      id: ws.id,
      codi: ws.codi,
      nom: ws.nom,
      updated_at: ws.updatedAt,
    })
    if (eWs) throw new Error(`workspaces: ${eWs.message}`)

    await pujar(db.stores, 'stores', storeAremot)
    await pujar(db.products, 'products', productAremot)
    await pujarLlistes()
    await pujar(db.prices, 'price_entries', preuAremot)
    await pujar(db.items, 'list_items', itemAremot)

    await baixar(db.stores, 'stores', remotAstore, ws.id)
    await baixar(db.products, 'products', remotAproduct, ws.id)
    await baixar(db.lists, 'lists', remotAllista, ws.id)
    await baixar(db.prices, 'price_entries', remotApreu, ws.id)
    await baixar(db.items, 'list_items', remotAitem, ws.id)

    const pendents = await comptarPendents()
    setInfo({ estat: 'inactiu', pendents, ultimaSincro: araISO(), error: undefined })
  } catch (e) {
    const missatge = e instanceof Error ? e.message : String(e)
    setInfo({ estat: 'error', error: missatge, pendents: await comptarPendents() })
  } finally {
    enCurs = false
    if (reintentar) {
      reintentar = false
      window.setTimeout(() => {
        if (wsActual) void sincronitzar(wsActual)
      }, 600)
    }
  }
}

let wsActual: Workspace | null = null
let canal: RealtimeChannel | null = null
let temporitzador: number | undefined

export function demanarSync(): void {
  void actualitzarPendents()
  if (!wsActual || !supabase) return
  if (temporitzador) window.clearTimeout(temporitzador)
  temporitzador = window.setTimeout(() => {
    if (wsActual) void sincronitzar(wsActual)
  }, 700)
}

const TAULES_REALTIME = ['stores', 'products', 'price_entries', 'lists', 'list_items']

export function engegarSync(ws: Workspace): () => void {
  wsActual = ws
  void actualitzarPendents()
  if (!supabase) {
    setInfo({ estat: 'local' })
    return () => {
      wsActual = null
    }
  }

  if (canal) {
    void supabase.removeChannel(canal)
    canal = null
  }
  const client = supabase
  canal = client.channel(`cistella-${ws.id}`)
  for (const taula of TAULES_REALTIME) {
    canal.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: taula, filter: `workspace_id=eq.${ws.id}` },
      () => {
        demanarSync()
      },
    )
  }
  canal.subscribe()

  const enLinia = () => {
    void sincronitzar(ws)
  }
  const enFora = () => {
    setInfo({ estat: 'offline' })
  }
  const visibilitat = () => {
    if (document.visibilityState === 'visible') enLinia()
  }
  window.addEventListener('online', enLinia)
  window.addEventListener('offline', enFora)
  document.addEventListener('visibilitychange', visibilitat)
  const interval = window.setInterval(() => {
    if (document.visibilityState === 'visible' && navigator.onLine) enLinia()
  }, 30_000)

  enLinia()

  return () => {
    window.clearInterval(interval)
    window.removeEventListener('online', enLinia)
    window.removeEventListener('offline', enFora)
    document.removeEventListener('visibilitychange', visibilitat)
    if (temporitzador) window.clearTimeout(temporitzador)
    if (canal) {
      void client.removeChannel(canal)
      canal = null
    }
    wsActual = null
  }
}

/** Comprova si un espai amb aquest codi existeix remotament (per unir-se amb enllaç). */
export async function buscarEspaiPerCodi(codi: string): Promise<Workspace | null> {
  const net = codi.trim().toLowerCase()
  if (!net) return null
  if (!supabase) return null
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null
  const { data, error } = await supabase
    .from('workspaces')
    .select('id, codi, nom, updated_at')
    .eq('codi', net)
    .maybeSingle()
  if (error || !data) return null
  const r = data as Remot
  return {
    id: text(r.id),
    codi: text(r.codi),
    nom: text(r.nom),
    updatedAt: text(r.updated_at),
  }
}
