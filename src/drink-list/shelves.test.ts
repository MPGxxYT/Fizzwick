import { describe, expect, test } from 'vitest'
import { houseDrinks } from '../house-drinks/catalog'
import type { Drink } from '../riff-engine'
import { groupByShelf } from './shelves'

const drink = (id: string, fields: Partial<Drink> = {}): Drink => ({ ...houseDrinks[0], id, ...fields })

describe('groupByShelf', () => {
  test('puts Custom Drinks first, then the Shelves in order, and leaves out empty ones', () => {
    const drinks = [
      drink('a', { shelf: 'warm-savory' }),
      drink('my-b'),
      drink('c', { shelf: 'fizzy-fruity' }),
      drink('d', { shelf: undefined }),
      drink('e', { shelf: 'fizzy-fruity' }),
    ]
    const groups = groupByShelf(drinks, (item) => item)
    expect(groups.map((group) => [group.name, group.items.map((item) => item.id)])).toEqual([
      ['Yours', ['my-b']],
      ['Fizzy & fruity', ['c', 'e']],
      ['Warm & savory', ['a']],
      ['Everything else', ['d']],
    ])
  })
})
