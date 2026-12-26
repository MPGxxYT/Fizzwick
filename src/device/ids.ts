// Random IDs for what's saved on this device.

// crypto.randomUUID needs a secure page, which a plain-HTTP home server isn't.
export function favoriteId(): string {
  return crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

// Eight lowercase letters and digits, for the random part of a Custom Drink ID.
export function shortId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (byte) => '0123456789abcdefghijklmnopqrstuvwxyz'[byte % 36]).join('')
}
