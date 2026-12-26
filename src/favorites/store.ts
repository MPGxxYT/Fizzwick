import { useEffect, useSyncExternalStore } from 'react'
import { randomId, run } from '../db'
import type { Favorite } from './favorite'

// Favorites in IndexedDB on this device (ADR 0002). The list is loaded once
// and kept in memory; every change writes through and then updates the list,
// so screens using useFavorites stay in step.
export type FavoritesState =
  | { status: 'loading' }
  | { status: 'ready'; favorites: Favorite[] } // newest first
  | { status: 'unavailable' } // IndexedDB blocked or broken

let state: FavoritesState = { status: 'loading' }
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function set(next: FavoritesState) {
  state = next
  for (const listener of listeners) listener()
}

const newestFirst = (a: Favorite, b: Favorite) => b.createdAt - a.createdAt

// A load that fails is tried again by the next screen or change that needs it.
function load(): Promise<void> {
  return (loading ??= run<Favorite[]>('favorites', 'readonly', (store) => store.getAll()).then(
    (favorites) => set({ status: 'ready', favorites: favorites.sort(newestFirst) }),
    () => {
      loading = null
      set({ status: 'unavailable' })
    },
  ))
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useFavorites(): FavoritesState {
  useEffect(() => void load(), [])
  return useSyncExternalStore(subscribe, () => state)
}

// The list as it is now. Throws if it couldn't be loaded, so a change never
// replaces a list it hasn't seen.
function current(): Favorite[] {
  if (state.status !== 'ready') throw new Error("Favorites couldn't be loaded")
  return state.favorites
}

const others = (id: string) => current().filter((favorite) => favorite.id !== id)

// Adds or replaces a Favorite. Rejects if the device won't store it.
export async function putFavorite(favorite: Favorite): Promise<void> {
  await load()
  current()
  await run('favorites', 'readwrite', (store) => store.put(favorite))
  set({ status: 'ready', favorites: [favorite, ...others(favorite.id)].sort(newestFirst) })
}

export async function deleteFavorite(id: string): Promise<void> {
  await load()
  current()
  await run('favorites', 'readwrite', (store) => store.delete(id))
  set({ status: 'ready', favorites: others(id) })
}

export const favoriteId = randomId
