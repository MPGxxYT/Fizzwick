import type { Restore } from '../custom-drinks/backup'
import type { Favorite } from '../favorites/favorite'
import { updateMyBar } from '../my-bar/use-my-bar'
import { parseDrinkFile, type Drink } from '../riff-engine'
import { transact, type StoreName } from './db'

// Everything you save on this device's database (ADR 0002): Custom Drinks,
// stored as Drink files (ADR 0001), their photos, keyed by Drink ID, and
// Favorites. It's loaded once and kept in memory. Each change below is one
// transaction, so it happens completely or not at all, and the screens only
// see it once it's written. Each rejects if the device won't store it.
export type DeviceState =
  | { status: 'loading' }
  | ({ status: 'ready' } & Saved)
  | { status: 'unavailable' } // IndexedDB blocked or broken

export interface Saved {
  drinks: Drink[]
  photos: Photos
  favorites: Favorite[] // newest first
}

// Object URLs the cards can show, by Drink ID.
export type Photos = Record<string, string>

interface StoredPhoto {
  id: string
  blob: Blob
}

let state: DeviceState = { status: 'loading' }
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function set(next: DeviceState) {
  state = next
  for (const listener of listeners) listener()
}

export const deviceState = () => state

export function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Loads what's saved, once. A load that fails is tried again by the next
// screen or change that needs it.
export function load(): Promise<void> {
  return (loading ??= readAll().then(
    ({ drinks, photos, favorites }) =>
      set({
        status: 'ready',
        drinks,
        photos: Object.fromEntries(Object.entries(photos).map(([id, blob]) => [id, URL.createObjectURL(blob)])),
        favorites,
      }),
    () => {
      loading = null
      set({ status: 'unavailable' })
    },
  ))
}

const newestFirst = (a: Favorite, b: Favorite) => b.createdAt - a.createdAt

// What's saved, straight from the database, with the photos themselves, for
// a Backup. A stored Drink that no longer parses is left out rather than
// breaking the list. The editor only saves Drinks that parse, so that
// shouldn't happen.
export async function readAll(): Promise<{ drinks: Drink[]; photos: Record<string, Blob>; favorites: Favorite[] }> {
  const stored = await transact('readonly', (store) => {
    const drinks: IDBRequest<unknown[]> = store('drinks').getAll()
    const photos: IDBRequest<StoredPhoto[]> = store('photos').getAll()
    const favorites: IDBRequest<Favorite[]> = store('favorites').getAll()
    return () => ({ drinks: drinks.result, photos: photos.result, favorites: favorites.result })
  })
  return {
    drinks: stored.drinks.flatMap((contents) => {
      const result = parseDrinkFile(contents)
      return result.ok ? [result.drink] : []
    }),
    photos: Object.fromEntries(stored.photos.map(({ id, blob }) => [id, blob])),
    favorites: stored.favorites.sort(newestFirst),
  }
}

// Adds or replaces a Custom Drink. `photo` is a new photo, null to remove the
// one it has, or undefined to leave it as it is.
export function saveDrink(drink: Drink, photo?: Blob | null): Promise<void> {
  return change(
    (store) => {
      store('drinks').put(drink)
      if (photo !== undefined) writePhoto(store, drink.id, photo)
    },
    (saved) => ({
      drinks: withItems(saved.drinks, [drink]),
      ...(photo !== undefined ? { photos: withPhotos(saved.photos, [[drink.id, photo]]) } : {}),
    }),
  )
}

// Deletes a Custom Drink with its photo and every Favorite of it, including
// any saved in another tab. `onDeleted` runs once they're gone and before the
// lists change, so the Drink's page can leave first and never show it as
// missing.
export function deleteDrink(id: string, onDeleted: () => void): Promise<void> {
  return change(
    (store) => {
      store('drinks').delete(id)
      store('photos').delete(id)
      const favorites: IDBRequest<Favorite[]> = store('favorites').getAll()
      favorites.onsuccess = () => {
        for (const favorite of favorites.result) {
          if (favorite.drinkId === id) store('favorites').delete(favorite.id)
        }
      }
    },
    (saved) => {
      onDeleted()
      return {
        drinks: saved.drinks.filter((drink) => drink.id !== id),
        photos: withPhotos(saved.photos, [[id, null]]),
        favorites: saved.favorites.filter((favorite) => favorite.drinkId !== id),
      }
    },
  )
}

// Adds and replaces everything in a Backup. My Bar is in local storage, out
// of the transaction's reach, so it goes last, once the rest is written.
export async function restoreBackup({ drinks, favorites, myBar }: Restore): Promise<void> {
  await change(
    (store) => {
      for (const { drink, photo } of drinks) {
        store('drinks').put(drink)
        writePhoto(store, drink.id, photo)
      }
      for (const favorite of favorites) store('favorites').put(favorite)
    },
    (saved) => ({
      drinks: withItems(saved.drinks, drinks.map(({ drink }) => drink)),
      photos: withPhotos(saved.photos, drinks.map(({ drink, photo }) => [drink.id, photo])),
      favorites: withItems(saved.favorites, favorites).sort(newestFirst),
    }),
  )
  if (myBar) updateMyBar(myBar)
}

// Adds or replaces a Favorite.
export function saveFavorite(favorite: Favorite): Promise<void> {
  return change(
    (store) => void store('favorites').put(favorite),
    (saved) => ({ favorites: withItems(saved.favorites, [favorite]).sort(newestFirst) }),
  )
}

export function deleteFavorite(id: string): Promise<void> {
  return change(
    (store) => void store('favorites').delete(id),
    (saved) => ({ favorites: saved.favorites.filter((favorite) => favorite.id !== id) }),
  )
}

type Stores = (name: StoreName) => IDBObjectStore

// Writes a change, then shows it. It waits for the load first and is refused
// if that fails, so a change never replaces lists it hasn't seen.
async function change(write: (store: Stores) => void, show: (saved: Saved) => Partial<Saved>): Promise<void> {
  await load()
  saved()
  await transact('readwrite', (store) => {
    write(store)
    return () => undefined
  })
  // Read again, since another change may have finished in the meantime.
  const now = saved()
  set({ ...now, ...show(now) })
}

function saved() {
  if (state.status !== 'ready') throw new Error("What's saved on this device couldn't be loaded")
  return state
}

function writePhoto(store: Stores, id: string, blob: Blob | null) {
  if (blob) store('photos').put({ id, blob } satisfies StoredPhoto)
  else store('photos').delete(id)
}

// The items with these added, each replacing one with the same ID.
function withItems<T extends { id: string }>(items: T[], added: T[]): T[] {
  const byId = new Map(added.map((item) => [item.id, item]))
  return [...items.filter(({ id }) => !byId.has(id)), ...byId.values()]
}

// The photos with these changed, or removed with null.
function withPhotos(photos: Photos, changes: [string, Blob | null][]): Photos {
  const next = { ...photos }
  for (const [id, blob] of changes) {
    if (next[id]) URL.revokeObjectURL(next[id])
    delete next[id]
    if (blob) next[id] = URL.createObjectURL(blob)
  }
  return next
}
