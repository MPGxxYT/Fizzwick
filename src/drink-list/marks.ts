import { isCustomDrinkId } from '../custom-drinks/copy-drink'
import type { Drink } from '../riff-engine'

// A mark on a Drink's row, which is also a filter on the list. `id` is the
// filter's key in the address and the end of the row mark's CSS class.
export interface Mark {
  id: string
  name: string
  // The Drinks that have it, out of every Drink on the list.
  drinksWith: (drinks: Drink[], today: Date) => Drink[]
}

// In the order a row shows them. A new mark needs only its entry here, and a
// CSS rule if it has a look of its own.
export const MARKS: readonly Mark[] = [
  { id: 'new', name: 'New', drinksWith: latestBatch },
  { id: 'holiday', name: 'Holiday', drinksWith: (drinks) => drinks.filter((drink) => drink.occasion === 'holiday') },
  { id: 'yours', name: 'Yours', drinksWith: (drinks) => drinks.filter((drink) => isCustomDrinkId(drink.id)) },
]

// Each Drink's marks, by Drink ID. Give it every Drink, not a filtered list,
// since New depends on which batch is the latest. A Drink with none is left out.
export function marksByDrink(drinks: Drink[], today: Date = new Date()): Map<string, Mark[]> {
  const marks = new Map<string, Mark[]>()
  for (const mark of MARKS) {
    for (const { id } of mark.drinksWith(drinks, today)) marks.set(id, [...(marks.get(id) ?? []), mark])
  }
  return marks
}

// How long the latest batch keeps its New mark.
const NEW_FOR_DAYS = 30

// The House Drinks added on the latest added date, while that date is less
// than NEW_FOR_DAYS before today. The next batch takes the mark over.
function latestBatch(drinks: Drink[], today: Date): Drink[] {
  const dated = drinks.filter((drink) => drink.added && !isCustomDrinkId(drink.id))
  if (dated.length === 0) return []
  const latest = dated.map((drink) => drink.added!).reduce((a, b) => (a > b ? a : b))
  const age = (today.getTime() - new Date(`${latest}T00:00:00`).getTime()) / 86_400_000
  return age < NEW_FOR_DAYS ? dated.filter((drink) => drink.added === latest) : []
}
