import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { run } from '../db'
import { houseDrinks } from '../house-drinks/catalog'
import { experimentalHouseDrinks } from '../house-drinks/experimental'
import { useSettings } from '../settings/use-settings'
import { parseDrinkFile, type Drink } from '../riff-engine'

// Custom Drinks in IndexedDB on this device, stored as Drink files (ADR 0001),
// with their photos in a store of their own, keyed by Drink ID. Like
// Favorites, the list is loaded once and kept in memory, and every change
// writes through and then updates the list. Photos are kept as object URLs
// the cards can show.
export type CustomDrinksState =
  | { status: 'loading' }
  | { status: 'ready'; drinks: Drink[]; photos: Photos }
  | { status: 'unavailable' } // IndexedDB blocked or broken

export type Photos = Record<string, string>
interface StoredPhoto {
  id: string
  blob: Blob
}

let state: CustomDrinksState = { status: 'loading' }
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function set(next: CustomDrinksState) {
  state = next
  for (const listener of listeners) listener()
}

// A stored Drink that no longer parses is left out rather than breaking the
// list. The editor only saves Drinks that parse, so this shouldn't happen.
// A load that fails is tried again by the next screen or change that needs it.
function load(): Promise<void> {
  return (loading ??= Promise.all([
    run<unknown[]>('drinks', 'readonly', (store) => store.getAll()),
    run<StoredPhoto[]>('photos', 'readonly', (store) => store.getAll()),
  ]).then(
    ([stored, photos]) =>
      set({
        status: 'ready',
        drinks: stored.flatMap((contents) => {
          const result = parseDrinkFile(contents)
          return result.ok ? [result.drink] : []
        }),
        photos: Object.fromEntries(photos.map(({ id, blob }) => [id, URL.createObjectURL(blob)])),
      }),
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

export function useCustomDrinks(): CustomDrinksState {
  useEffect(() => void load(), [])
  return useSyncExternalStore(subscribe, () => state)
}

// The Custom Drinks as they are now. Throws if they couldn't be loaded, so a
// change never replaces a list it hasn't seen.
function current() {
  if (state.status !== 'ready') throw new Error("Custom Drinks couldn't be loaded")
  return state
}

// Adds or replaces a Custom Drink. Rejects if the device won't store it.
export async function putCustomDrink(drink: Drink): Promise<void> {
  await load()
  current()
  await run('drinks', 'readwrite', (store) => store.put(drink))
  const ready = current()
  set({ ...ready, drinks: [...ready.drinks.filter((other) => other.id !== drink.id), drink] })
}

// Sets a Custom Drink's photo, or removes it with null.
export async function putCustomPhoto(id: string, blob: Blob | null): Promise<void> {
  await load()
  current()
  if (blob) await run('photos', 'readwrite', (store) => store.put({ id, blob } satisfies StoredPhoto))
  else await run('photos', 'readwrite', (store) => store.delete(id))
  const ready = current()
  const { [id]: old, ...photos } = ready.photos
  if (old) URL.revokeObjectURL(old)
  set({ ...ready, photos: blob ? { ...photos, [id]: URL.createObjectURL(blob) } : photos })
}

// The stored photos themselves, by Drink ID, for the backup.
export async function customPhotoBlobs(): Promise<Record<string, Blob>> {
  const photos = await run<StoredPhoto[]>('photos', 'readonly', (store) => store.getAll())
  return Object.fromEntries(photos.map(({ id, blob }) => [id, blob]))
}

// `onDeleted` runs once the Drink is off the device and before the list
// changes, so its page can leave first and never show it as missing.
export async function deleteCustomDrink(id: string, onDeleted: () => void): Promise<void> {
  await load()
  current()
  await run('drinks', 'readwrite', (store) => store.delete(id))
  onDeleted()
  const ready = current()
  set({ ...ready, drinks: ready.drinks.filter((drink) => drink.id !== id) })
  await putCustomPhoto(id, null)
}

// Eight lowercase letters and digits, for the random part of a Custom Drink ID.
export function shortId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (byte) => '0123456789abcdefghijklmnopqrstuvwxyz'[byte % 36]).join('')
}

export type DrinksState = { status: 'loading' | 'ready'; drinks: Drink[]; photos: Photos }

const byName = (a: Drink, b: Drink) => a.name.localeCompare(b.name)

// Every Drink, House and Custom, by name. While Custom Drinks load (or when
// the device won't store them) the House Drinks show on their own.
export function useDrinks(): DrinksState {
  const custom = useCustomDrinks()
  const { experimental } = useSettings()
  return useMemo(() => {
    const house = experimental ? experimentalHouseDrinks : houseDrinks
    return custom.status === 'ready'
      ? { status: 'ready', drinks: [...house, ...custom.drinks].sort(byName), photos: custom.photos }
      : { status: custom.status === 'loading' ? 'loading' : 'ready', drinks: house, photos: {} }
  }, [custom, experimental])
}
