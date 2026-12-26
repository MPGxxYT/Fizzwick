import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { houseDrinks } from '../house-drinks/catalog'
import { experimentalHouseDrinks } from '../house-drinks/experimental'
import type { Drink } from '../riff-engine'
import { useSettings } from '../settings/use-settings'
import { deviceState, load, subscribe, type DeviceState, type Photos } from './store'

// What's saved on this device: Custom Drinks, their photos and Favorites.
export function useDevice(): DeviceState {
  useEffect(() => void load(), [])
  return useSyncExternalStore(subscribe, deviceState)
}

export type DrinksState = { status: 'loading' | 'ready'; drinks: Drink[]; photos: Photos }

const byName = (a: Drink, b: Drink) => a.name.localeCompare(b.name)
const NONE: { drinks: Drink[]; photos: Photos } = { drinks: [], photos: {} }

// Every Drink, House and Custom, by name. While Custom Drinks load (or when
// the device won't store them) the House Drinks show on their own.
export function useDrinks(): DrinksState {
  const device = useDevice()
  const { experimental } = useSettings()
  const status = device.status === 'loading' ? 'loading' : 'ready'
  // Only these two, so saving a Favorite doesn't make a new list of Drinks.
  const { drinks: custom, photos } = device.status === 'ready' ? device : NONE
  return useMemo(() => {
    const house = experimental ? experimentalHouseDrinks : houseDrinks
    return { status, drinks: custom.length > 0 ? [...house, ...custom].sort(byName) : house, photos }
  }, [status, custom, photos, experimental])
}
