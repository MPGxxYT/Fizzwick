import { describe, expect, test } from 'vitest'
import { houseDrinks } from '../house-drinks/catalog'
import type { MyBar } from '../my-bar/my-bar'
import type { Drink } from '../riff-engine'
import { changeFilters, readList } from './filters'

const mine: Drink = { ...houseDrinks.find((drink) => drink.id === 'nojito')!, id: 'my-nojito', name: 'My Nojito', added: undefined }
const drinks = [...houseDrinks, mine]
const latest = houseDrinks.map((drink) => drink.added ?? '').sort().at(-1)!
const NEW_SHOWING = new Date(`${latest}T12:00:00`)
const LONG_AFTER = new Date('2030-01-01T12:00:00')

const read = (address: string, { myBar, today = NEW_SHOWING }: { myBar?: MyBar; today?: Date } = {}) =>
  readList(address, drinks, myBar, today)
const ids = (address: string) => read(address).found.map(({ drink }) => drink.id)
const expected = (fits: (drink: Drink) => boolean) => drinks.filter(fits).map((drink) => drink.id).sort()
const names = (choices: { name: string }[]) => choices.map((choice) => choice.name)

describe('the Drinks found', () => {
  test('are all of them with no Filters on', () => {
    expect(ids('')).toHaveLength(drinks.length)
  })

  test('fit each Filter on its own', () => {
    expect(ids('yours=1')).toEqual(['my-nojito'])
    expect(ids('holiday=1').sort()).toEqual(expected((drink) => drink.occasion === 'holiday'))
    expect(ids('new=1').sort()).toEqual(expected((drink) => drink.added === latest))
    expect(ids('flavor=citrus').sort()).toEqual(expected((drink) => drink.flavorTags.includes('citrus')))
    expect(ids('method=blend')).toContain('nada-colada')
    expect(ids('method=blend')).not.toContain('nojito')
    expect(ids('ing=raspberry-syrup')).toContain('raspberry-lime-rickey')
    expect(ids('ing=raspberry-syrup')).not.toContain('nojito')
    expect(ids('tool=jigger')).not.toContain('nada-colada') // needs a blender
    expect(ids('tool=jigger&tool=blender')).toContain('nada-colada')
  })

  test('fit every Filter that is on, and the search', () => {
    const both = ids('holiday=1&method=blend')
    expect(both).toEqual(ids('holiday=1').filter((id) => ids('method=blend').includes(id)))
    expect(both.length).toBeGreaterThan(0)
    expect(ids('yours=1&holiday=1')).toEqual([])
    expect(ids('q=nojito&yours=1')).toEqual(['my-nojito'])
  })
})

describe('the Filters that are on', () => {
  const everything = 'q=lime&ing=limes&tool=shaker&tool=jigger&flavor=citrus&method=shake&holiday=1&new=1&yours=1'
  const myBar: MyBar = { tools: ['jigger'], items: ['limes'] }

  test('are named in a fixed order, whatever the order in the address', () => {
    expect(names(read(everything, { myBar }).on)).toEqual([
      'Yours', 'New', 'Holiday', 'Can make', 'Shake', 'Citrus', '2 tools', 'Limes',
    ])
  })

  test('each turn off alone, leaving the rest and the search', () => {
    const { on } = read(everything)
    for (const { name, off } of on) {
      if (!('address' in off)) throw new Error(`${name} should change the address`)
      const after = read(off.address)
      expect(names(after.on)).toEqual(names(on).filter((other) => other !== name))
      expect(after.query).toBe('lime')
    }
  })

  test('Can make changes the setting, not the address', () => {
    const { on, filtered, cleared } = read('q=lime', { myBar })
    expect(on).toEqual([{ key: 'can-make', name: 'Can make', off: { canMake: false } }])
    expect(filtered).toBe(false)
    expect(cleared).toBe('q=lime')
  })

  test('clearing them keeps the search and Can make', () => {
    const { cleared } = read(everything, { myBar })
    expect(cleared).toBe('q=lime')
    expect(names(read(cleared, { myBar }).on)).toEqual(['Can make'])
    expect(read('holiday=1').cleared).toBe('')
  })
})

describe('the Filters offered', () => {
  test('turn on with a tap, and off with another', () => {
    const { marks, flavors, methods } = read('q=lime')
    for (const choice of [...marks, ...flavors, ...methods]) {
      expect(choice.on).toBe(false)
      if (!('address' in choice.tap)) throw new Error(`${choice.name} should change the address`)
      const after = read(choice.tap.address)
      expect(names(after.on)).toEqual([choice.name])
      const again = [...after.marks, ...after.flavors, ...after.methods].find((other) => other.on)
      expect(again).toMatchObject({ name: choice.name, tap: { address: 'q=lime' } })
    }
  })

  test('picking another Method replaces the first', () => {
    const stir = read('method=shake').methods.find((choice) => choice.name === 'Stir')
    expect(stir?.tap).toEqual({ address: 'method=stir' })
  })

  test('leave out a mark no Drink has', () => {
    expect(names(read('').marks)).toEqual(['Yours', 'New', 'Holiday'])
    expect(names(read('', { today: LONG_AFTER }).marks)).toEqual(['Yours', 'Holiday'])
    expect(names(readList('', houseDrinks, undefined, NEW_SHOWING).marks)).toEqual(['New', 'Holiday'])
    expect(readList('', [{ ...mine, id: 'plain', occasion: undefined }], undefined, NEW_SHOWING).marks).toEqual([])
  })

  test('say what is picked for tools and ingredients', () => {
    expect([read('').tools.name, read('').ingredients.name]).toEqual(['Tools', 'Ingredients'])
    expect(read('tool=shaker').tools).toMatchObject({ name: 'Shaker', picked: ['shaker'] })
    expect(read('ing=limes&ing=lemons').ingredients).toMatchObject({ name: '2 ingredients', picked: ['limes', 'lemons'] })
  })
})

describe('an address', () => {
  test('reads back what was written, however the name is spelled', () => {
    const ingredients = ['raspberry-syrup', 'mint sprig, for garnish', 'piña & lime']
    const address = changeFilters('', { query: 'gin & tonic', method: 'dry-shake', flavor: 'citrus', tools: ['fine-strainer'], ingredients })
    const list = read(address)
    expect(list.query).toBe('gin & tonic')
    expect(list.ingredients.picked).toEqual(ingredients)
    expect(list.tools.picked).toEqual(['fine-strainer'])
    expect(names(list.on).slice(0, 3)).toEqual(['Dry shake', 'Citrus', 'Fine strainer'])
  })

  test('keeps the spelling that shared links already use', () => {
    expect(changeFilters('', { query: 'cherry lime', method: 'blend', flavor: 'citrus', tools: ['shaker'], ingredients: ['limes'] })).toBe(
      'q=cherry+lime&method=blend&flavor=citrus&tool=shaker&ing=limes',
    )
  })

  test('ignores values this version does not have', () => {
    const list = read('method=nope&flavor=nope&tool=nope&holiday=yes&other=1')
    expect(list.on).toEqual([])
    expect(list.found).toHaveLength(drinks.length)
  })
})
