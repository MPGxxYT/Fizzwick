import type { Ingredient, Riff } from '../riff-engine'

// Which background animations a Riff gets. Each Drink may get its own later.

// Bubbles for fizzy Riffs: every House Drink that is topped up is topped
// with something carbonated.
export function isFizzy(riff: Riff): boolean {
  return riff.ingredients.some((ingredient) => ingredient.unit === 'top')
}

// The ice that goes into the glass, if any. Ice measured in cups goes into
// the blender instead. (\b keeps "juice" from counting.)
export function iceInGlass(riff: Riff): Ingredient | undefined {
  return riff.ingredients.find(
    ({ name, unit }) => /\bice\b/i.test(name) && (unit === 'fill' || /\bcube\b/i.test(name)),
  )
}

// Ice cubes for rocks drinks served on ice.
export function hasIceInGlass(riff: Riff): boolean {
  return riff.glass === 'rocks' && iceInGlass(riff) !== undefined
}
