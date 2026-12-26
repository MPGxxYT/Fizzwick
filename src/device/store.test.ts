import { IDBFactory, IDBObjectStore } from 'fake-indexeddb'
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Restore } from '../custom-drinks/backup'
import type { Favorite } from '../favorites/favorite'
import { houseDrinks } from '../house-drinks/catalog'
import type { Drink } from '../riff-engine'

const drink = (id: string, name = id): Drink => ({ ...houseDrinks[0], id, name, photo: undefined, added: undefined })
const favorite = (id: string, drinkId: string, createdAt = 1): Favorite => ({
  id,
  drinkId,
  picks: {},
  name: id,
  note: '',
  createdAt,
  updatedAt: createdAt,
  formatVersion: 1,
})
const photo = (text: string) => new Blob([text], { type: 'image/jpeg' })
const restore = (parts: Partial<Restore>): Restore => ({
  drinks: [],
  favorites: [],
  myBar: null,
  skipped: [],
  skippedFavorites: 0,
  adding: { drinks: 0, favorites: 0 },
  replacing: { drinks: 0, favorites: 0 },
  ...parts,
})

// The store as a newly opened tab has it. The database stays.
async function openTab() {
  vi.resetModules()
  return import('./store')
}
type Tab = Awaited<ReturnType<typeof openTab>>

function shown(tab: Tab) {
  const state = tab.deviceState()
  if (state.status !== 'ready') throw new Error(`The store is ${state.status}`)
  return {
    drinks: state.drinks.map(({ name }) => name).sort(),
    photos: Object.keys(state.photos).sort(),
    favorites: state.favorites.map(({ id }) => id),
  }
}

// What's written, as a new tab would load it, photos read back as text.
async function written() {
  const tab = await openTab()
  await tab.load()
  const { photos } = await tab.readAll()
  const texts = await Promise.all(Object.entries(photos).map(async ([id, blob]) => [id, await blob.text()]))
  return { ...shown(tab), photos: Object.fromEntries(texts) as Record<string, string> }
}

let localValues: Map<string, string>
beforeEach(() => {
  vi.restoreAllMocks()
  vi.stubGlobal('indexedDB', new IDBFactory())
  localValues = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => localValues.get(key) ?? null,
    setItem: (key: string, value: string) => void localValues.set(key, value),
  })
})

// Two Drinks with photos, and Favorites of the first, a House Drink and the second.
async function withThingsSaved() {
  const tab = await openTab()
  await tab.saveDrink(drink('my-a', 'Apple'), photo('apple'))
  await tab.saveDrink(drink('my-b', 'Berry'), photo('berry'))
  await tab.saveFavorite(favorite('fav-a', 'my-a', 1))
  await tab.saveFavorite(favorite('fav-house', 'nojito', 2))
  await tab.saveFavorite(favorite('fav-b', 'my-b', 3))
  return tab
}
const THINGS = {
  drinks: ['Apple', 'Berry'],
  photos: { 'my-a': 'apple', 'my-b': 'berry' },
  favorites: ['fav-b', 'fav-house', 'fav-a'],
}

describe('each change shows at once and is there after a fresh load', () => {
  test('saving Drinks, photos and Favorites', async () => {
    const tab = await withThingsSaved()
    expect(shown(tab)).toEqual({ ...THINGS, photos: ['my-a', 'my-b'] })
    expect(await written()).toEqual(THINGS)
  })

  test('saving a Drink again replaces it, and leaves its photo unless told', async () => {
    const tab = await withThingsSaved()
    await tab.saveDrink(drink('my-a', 'Apricot'))
    expect(await written()).toEqual({ ...THINGS, drinks: ['Apricot', 'Berry'] })
    await tab.saveDrink(drink('my-a', 'Apricot'), photo('apricot'))
    expect((await written()).photos).toEqual({ 'my-a': 'apricot', 'my-b': 'berry' })
    await tab.saveDrink(drink('my-a', 'Apricot'), null)
    expect(shown(tab).photos).toEqual(['my-b'])
    expect((await written()).photos).toEqual({ 'my-b': 'berry' })
  })

  test('deleting a Drink takes its photo and Favorites, and no others', async () => {
    const tab = await withThingsSaved()
    const listWhenLeaving = vi.fn(() => shown(tab).drinks)
    await tab.deleteDrink('my-a', listWhenLeaving)
    expect(listWhenLeaving).toHaveReturnedWith(['Apple', 'Berry'])
    const left = { drinks: ['Berry'], photos: { 'my-b': 'berry' }, favorites: ['fav-b', 'fav-house'] }
    expect(shown(tab)).toEqual({ ...left, photos: ['my-b'] })
    expect(await written()).toEqual(left)
  })

  test('deleting a Drink takes a Favorite saved in another tab', async () => {
    const tab = await withThingsSaved()
    const other = await openTab()
    await other.saveFavorite(favorite('fav-other', 'my-a', 4))
    await tab.deleteDrink('my-a', () => {})
    expect((await written()).favorites).toEqual(['fav-b', 'fav-house'])
  })

  test('deleting a Favorite', async () => {
    const tab = await withThingsSaved()
    await tab.deleteFavorite('fav-house')
    expect(shown(tab).favorites).toEqual(['fav-b', 'fav-a'])
    expect((await written()).favorites).toEqual(['fav-b', 'fav-a'])
  })

  test('changes made together all stay', async () => {
    const tab = await withThingsSaved()
    await Promise.all([tab.deleteFavorite('fav-a'), tab.deleteFavorite('fav-b'), tab.saveDrink(drink('my-c', 'Cocoa'))])
    const after = { drinks: ['Apple', 'Berry', 'Cocoa'], favorites: ['fav-house'] }
    expect(shown(tab)).toMatchObject(after)
    expect(await written()).toMatchObject(after)
  })

  test('restoring a Backup, which adds, replaces and sets My Bar', async () => {
    const tab = await withThingsSaved()
    await tab.restoreBackup(BACKUP)
    const after = {
      drinks: ['Berry', 'Cocoa', 'Restored Apple'],
      photos: { 'my-b': 'berry', 'my-c': 'cocoa' },
      favorites: ['fav-c', 'fav-b', 'fav-house', 'fav-a'],
    }
    expect(shown(tab)).toEqual({ ...after, photos: ['my-b', 'my-c'] })
    expect(await written()).toEqual(after)
    expect(JSON.parse(localValues.get('fizzwick.my-bar')!)).toEqual({ tools: ['shaker'], items: ['limes'] })
  })
})

// Replaces my-a, dropping its photo, and adds my-c.
const BACKUP = restore({
  drinks: [
    { drink: drink('my-a', 'Restored Apple'), photo: null },
    { drink: drink('my-c', 'Cocoa'), photo: photo('cocoa') },
  ],
  favorites: [favorite('fav-a', 'my-a', 1), favorite('fav-c', 'my-c', 9)],
  myBar: { tools: ['shaker'], items: ['limes'] },
})

// Makes the nth write from now fail, in one of two ways: the browser refuses
// the request, or it takes it and the transaction fails later, as a full
// phone does. Returns how many writes were tried.
function failWrite(n: number, how: 'refused' | 'later') {
  let tried = 0
  for (const method of ['put', 'delete'] as const) {
    const write = IDBObjectStore.prototype[method] as (...args: unknown[]) => unknown
    vi.spyOn(IDBObjectStore.prototype, method).mockImplementation(function (this: IDBObjectStore, ...args: unknown[]) {
      tried++
      if (tried === n && how === 'refused') throw new Error('refused')
      const request = write.apply(this, args)
      if (tried === n) queueMicrotask(() => this.transaction.abort())
      return request as never
    })
  }
  return () => tried
}

describe('a change that fails at any write changes nothing', () => {
  const changes: [string, number, (tab: Tab) => Promise<void>][] = [
    ['saving a Drink with a new photo', 2, (tab) => tab.saveDrink(drink('my-a', 'Changed'), photo('changed'))],
    ['saving a Drink without its photo', 2, (tab) => tab.saveDrink(drink('my-a', 'Changed'), null)],
    ['deleting a Drink', 3, (tab) => tab.deleteDrink('my-a', () => expect.unreachable('left the page'))],
    ['restoring a Backup', 6, (tab) => tab.restoreBackup(BACKUP)],
    ['saving a Favorite', 1, (tab) => tab.saveFavorite(favorite('fav-new', 'nojito', 9))],
    ['deleting a Favorite', 1, (tab) => tab.deleteFavorite('fav-a')],
  ]
  for (const [name, writes, make] of changes) {
    test(name, async () => {
      for (const how of ['refused', 'later'] as const) {
        for (let n = 1; n <= writes; n++) {
          vi.stubGlobal('indexedDB', new IDBFactory())
          const tab = await withThingsSaved()
          const tried = failWrite(n, how)
          await expect(make(tab), `write ${n}, ${how}`).rejects.toThrow()
          expect(tried(), 'the failing write was reached').toBeGreaterThanOrEqual(n)
          vi.restoreAllMocks()
          expect(shown(tab)).toEqual({ ...THINGS, photos: ['my-a', 'my-b'] })
          expect(await written(), `write ${n}, ${how}`).toEqual(THINGS)
          expect(localValues.has('fizzwick.my-bar')).toBe(false)
        }
      }
      // And `writes` really is all of them.
      const tab = await withThingsSaved()
      const tried = failWrite(Infinity, 'refused')
      await (name === 'deleting a Drink' ? tab.deleteDrink('my-a', () => {}) : make(tab))
      expect(tried()).toBe(writes)
    })
  }
})

describe('a load that fails', () => {
  test('is tried again by the next change, which keeps what was saved', async () => {
    await withThingsSaved()
    const tab = await openTab()
    vi.spyOn(IDBFactory.prototype, 'open').mockImplementationOnce(() => {
      throw new Error('blocked once')
    })
    await tab.load()
    expect(tab.deviceState().status).toBe('unavailable')
    await tab.saveFavorite(favorite('fav-new', 'nojito', 9))
    expect(shown(tab).favorites).toEqual(['fav-new', ...THINGS.favorites])
    expect(shown(tab).drinks).toEqual(THINGS.drinks)
  })

  test('refuses a change while it keeps failing', async () => {
    const tab = await openTab()
    vi.spyOn(IDBFactory.prototype, 'open').mockImplementation(() => {
      throw new Error('blocked')
    })
    await expect(tab.saveFavorite(favorite('fav-new', 'nojito'))).rejects.toThrow()
    expect(tab.deviceState().status).toBe('unavailable')
  })
})
