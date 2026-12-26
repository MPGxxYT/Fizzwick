import { METHOD_NAMES, TOOL_NAMES } from '../drink-page/format'
import {
  filterChoices,
  ingredientChoices,
  ingredientLabel,
  searchDrinks,
  toolChoices,
  type FoundDrink,
  type IngredientChoice,
} from '../house-drinks/search'
import type { MyBar } from '../my-bar/my-bar'
import { FLAVOR_TAGS, METHODS, TOOLS, type Drink, type FlavorTag, type Method, type Tool } from '../riff-engine'
import { MARKS, marksByDrink } from './marks'

// The Drink list's search and Filters. They live in the list's address, so
// coming back from a Drink, or opening a link, shows the same list. Can make
// is the exception: it's saved in Settings and never in the address, so a
// shared link doesn't carry it. An address here is its search part, without
// the "?".

// What tapping something on the list does: go to an address, or change the
// Can make setting.
export type FilterChange = { address: string } | { canMake: boolean }

// A Filter that is on, and the change that turns it off.
export interface OnFilter {
  key: string
  name: string
  off: FilterChange
}

// A Filter that turns on and off with a tap.
export interface FilterChoice {
  key: string
  name: string
  on: boolean
  tap: FilterChange
}

// A Filter picked from a sheet of its own.
export interface FilterPicker<Choice, Value> {
  name: string // what is picked, such as "Shaker" or "3 tools"
  choices: Choice[]
  picked: Value[]
}

export interface ListView {
  query: string
  found: FoundDrink[]
  // The Filters that are on, Can make included, in the order to show them.
  on: OnFilter[]
  // Whether any Filter in the address is on. Can make and the search don't count.
  filtered: boolean
  // The address with every Filter off. The search stays.
  cleared: string
  // The Filters worth offering: only those that some Drink fits.
  marks: FilterChoice[]
  flavors: FilterChoice[]
  methods: FilterChoice[]
  tools: FilterPicker<Tool, Tool>
  ingredients: FilterPicker<IngredientChoice, string>
}

export interface FilterValues {
  query: string
  method: Method | undefined
  flavor: FlavorTag | undefined
  tools: Tool[]
  ingredients: string[]
}

// Yours leads the Filters, as its Shelf leads the list.
const FILTER_MARKS = [...MARKS.filter((mark) => mark.id === 'yours'), ...MARKS.filter((mark) => mark.id !== 'yours')]

// Everything the Drink list shows for an address. `myBar` is My Bar while Can
// make is on, and nothing while it's off.
export function readList(address: string, drinks: Drink[], myBar: MyBar | undefined, today: Date = new Date()): ListView {
  const { query, method, flavor, tools, ingredients } = readValues(address)
  const marks = marksByDrink(drinks, today)
  const hasMark = (drink: Drink, id: string) => marks.get(drink.id)?.some((mark) => mark.id === id) ?? false
  const params = new URLSearchParams(address)
  const pickedMarks = FILTER_MARKS.filter((mark) => params.get(mark.id) === '1')

  const found = searchDrinks(
    drinks.filter((drink) => pickedMarks.every((mark) => hasMark(drink, mark.id))),
    { query, method, flavor, ingredients, tools: tools.length > 0 ? tools : undefined, myBar },
  )

  const to = (values: Partial<FilterValues>): FilterChange => ({ address: changeFilters(address, values) })
  const toMark = (id: string, on: boolean): FilterChange => ({ address: withValue(address, id, on ? '1' : undefined) })
  const toolsName = countName(tools, (tool) => TOOL_NAMES[tool], 'tools')

  const onMarks = pickedMarks.map(({ id, name }) => ({ key: id, name, off: toMark(id, false) }))
  const onCanMake = myBar ? [{ key: 'can-make', name: 'Can make', off: { canMake: false } }] : []
  const onRest = [
    ...(method ? [{ key: 'method', name: METHOD_NAMES[method], off: to({ method: undefined }) }] : []),
    ...(flavor ? [{ key: 'flavor', name: flavorName(flavor), off: to({ flavor: undefined }) }] : []),
    ...(toolsName ? [{ key: 'tools', name: toolsName, off: to({ tools: [] }) }] : []),
    ...ingredients.map((value) => ({
      key: `ing-${value}`,
      name: ingredientLabel(value),
      off: to({ ingredients: ingredients.filter((other) => other !== value) }),
    })),
  ]

  const choices = choicesFor(drinks)
  return {
    query,
    found,
    on: [...onMarks, ...onCanMake, ...onRest],
    filtered: onMarks.length + onRest.length > 0,
    cleared: changeFilters('', { query }),
    marks: FILTER_MARKS.filter((mark) => drinks.some((drink) => hasMark(drink, mark.id))).map(({ id, name }) => {
      const on = pickedMarks.some((mark) => mark.id === id)
      return { key: id, name, on, tap: toMark(id, !on) }
    }),
    flavors: byName(
      choices.flavors.map((value) => {
        const on = value === flavor
        return { key: value, name: flavorName(value), on, tap: to({ flavor: on ? undefined : value }) }
      }),
    ),
    methods: byName(
      choices.methods.map((value) => {
        const on = value === method
        return { key: value, name: METHOD_NAMES[value], on, tap: to({ method: on ? undefined : value }) }
      }),
    ),
    tools: { name: toolsName ?? 'Tools', choices: choices.tools, picked: tools },
    ingredients: {
      name: countName(ingredients, ingredientLabel, 'ingredients') ?? 'Ingredients',
      choices: choices.ingredients,
      picked: ingredients,
    },
  }
}

// The address with these values changed and the rest of it as it was. Start
// from '' for a link to the list from another page.
export function changeFilters(address: string, values: Partial<FilterValues>): string {
  let next = address
  if ('query' in values) next = withValue(next, 'q', values.query)
  if ('method' in values) next = withValue(next, 'method', values.method)
  if ('flavor' in values) next = withValue(next, 'flavor', values.flavor)
  if (values.tools) next = withValues(next, 'tool', values.tools)
  if (values.ingredients) next = withValues(next, 'ing', values.ingredients)
  return next
}

// The values in an address. A Method, Flavor Tag or tool this version doesn't
// have is ignored.
function readValues(address: string): FilterValues {
  const params = new URLSearchParams(address)
  return {
    query: params.get('q') ?? '',
    method: METHODS.find((method) => method === params.get('method')),
    flavor: FLAVOR_TAGS.find((flavor) => flavor === params.get('flavor')),
    tools: params.getAll('tool').filter((tool): tool is Tool => (TOOLS as readonly string[]).includes(tool)),
    ingredients: params.getAll('ing'),
  }
}

function withValue(address: string, key: string, value: string | undefined): string {
  const params = new URLSearchParams(address)
  if (value) params.set(key, value)
  else params.delete(key)
  return params.toString()
}

function withValues(address: string, key: string, values: string[]): string {
  const params = new URLSearchParams(address)
  params.delete(key)
  for (const value of values) params.append(key, value)
  return params.toString()
}

// The Methods, Flavor Tags, tools and ingredients some Drink uses. Worked out
// once per list of Drinks, since the list is read again on every keystroke.
const choicesCache = new WeakMap<Drink[], ReturnType<typeof findChoices>>()
const findChoices = (drinks: Drink[]) => ({
  ...filterChoices(drinks),
  tools: toolChoices(drinks),
  ingredients: ingredientChoices(drinks),
})

function choicesFor(drinks: Drink[]) {
  const cached = choicesCache.get(drinks)
  if (cached) return cached
  const choices = findChoices(drinks)
  choicesCache.set(drinks, choices)
  return choices
}

const flavorName = (flavor: FlavorTag) => flavor[0].toUpperCase() + flavor.slice(1)

// "Shaker" for one, "3 tools" for more, and nothing for none.
function countName<T>(picked: T[], nameOf: (value: T) => string, many: string): string | undefined {
  if (picked.length === 0) return undefined
  return picked.length === 1 ? nameOf(picked[0]) : `${picked.length} ${many}`
}

const byName = (choices: FilterChoice[]) => [...choices].sort((a, b) => a.name.localeCompare(b.name))
