import { describe, expect, test } from 'vitest'
import { houseDrinks } from '../house-drinks/catalog'
import type { Drink } from '../riff-engine'
import { marksByDrink } from './marks'

const drink = (id: string, fields: Partial<Drink> = {}): Drink => ({
  ...houseDrinks[0],
  id,
  added: undefined,
  occasion: undefined,
  ...fields,
})

const idsMarked = (name: string, drinks: Drink[], today: string) =>
  [...marksByDrink(drinks, new Date(today))].filter(([, marks]) => marks.some((mark) => mark.name === name)).map(([id]) => id)

describe('New', () => {
  const drinks = [
    drink('old', { added: '2026-10-21' }),
    drink('fresh-1', { added: '2026-11-05' }),
    drink('fresh-2', { added: '2026-11-05' }),
    drink('my-copy', { added: '2026-11-20' }),
    drink('undated'),
  ]

  test('marks the latest batch of House Drinks, never a Custom Drink', () => {
    expect(idsMarked('New', drinks, '2026-11-06T12:00:00')).toEqual(['fresh-1', 'fresh-2'])
  })

  test('drops the mark 30 days after the batch', () => {
    expect(idsMarked('New', drinks, '2026-12-04T23:00:00')).toHaveLength(2)
    expect(idsMarked('New', drinks, '2026-12-05T00:00:00')).toHaveLength(0)
  })
})

test('a Drink shows its marks in order, and one with none is left out', () => {
  const marks = marksByDrink(
    [
      drink('plain'),
      drink('nog', { added: '2026-11-05', occasion: 'holiday' }),
      drink('my-nog', { occasion: 'holiday' }),
    ],
    new Date('2026-11-06T12:00:00'),
  )
  expect(marks.get('nog')?.map((mark) => mark.name)).toEqual(['New', 'Holiday'])
  expect(marks.get('my-nog')?.map((mark) => mark.name)).toEqual(['Holiday', 'Yours'])
  expect(marks.has('plain')).toBe(false)
})
