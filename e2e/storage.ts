import type { Page } from '@playwright/test'

// Makes the next page load's first try at the device's database fail, as a
// phone short on memory might. Later tries work.
export async function failNextDatabaseOpen(page: Page) {
  await page.evaluate(`sessionStorage.setItem('fail-open', '1')`)
  await page.addInitScript(`if (sessionStorage.getItem('fail-open')) {
    sessionStorage.removeItem('fail-open')
    const open = IDBFactory.prototype.open
    IDBFactory.prototype.open = function () {
      IDBFactory.prototype.open = open
      throw new Error('blocked once')
    }
  }`)
}

// Makes saving Favorites fail on this page until the next page load, as a
// full phone might.
export async function failFavoriteWrites(page: Page) {
  await page.evaluate(`(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args) {
      if (this.name === 'favorites') throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })()`)
}
