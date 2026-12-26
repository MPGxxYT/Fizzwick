// Where the Drink list was scrolled when you left it, and for which search
// and filters, so coming back from a Drink shows the same spot. Kept for the
// browser tab only, and only the last one.
const KEY = 'fizzwick:list-scroll'

export function saveListScroll(listSearch: string, y: number) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ listSearch, y }))
  } catch {
    // Storage can be blocked; the list just starts at the top.
  }
}

// The saved spot, if it was for this same search and filters.
export function readListScroll(listSearch: string): number | undefined {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return undefined
    const { listSearch: savedSearch, y } = saved as { listSearch?: unknown; y?: unknown }
    return savedSearch === listSearch && typeof y === 'number' ? y : undefined
  } catch {
    return undefined
  }
}
