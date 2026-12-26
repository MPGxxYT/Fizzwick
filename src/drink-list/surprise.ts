import { useNavigate } from 'react-router'
import { useDrinks } from '../custom-drinks/store'
import { surprisePick } from '../house-drinks/search'
import { useCanMakeBar } from '../my-bar/use-my-bar'
import { riffLink } from '../riff-engine'
import { readList } from './filters'

// The Drink "Surprise me" last opened, so it doesn't come up twice in a row,
// even after going back to the list in between.
let lastSurprise: string | undefined

// Opens a random Riff from the list that address shows. The Drink page
// replaces itself, so Back still goes to the list.
export function useSurprise(listSearch: string) {
  const navigate = useNavigate()
  const { drinks } = useDrinks()
  const myBar = useCanMakeBar()
  return ({ replace = false } = {}) => {
    const pick = surprisePick(readList(listSearch, drinks, myBar).found, lastSurprise)
    if (!pick) return
    lastSurprise = pick.drink.id
    navigate(riffLink(pick.drink, pick.picks), { replace, state: { listSearch, surprise: true } })
  }
}
