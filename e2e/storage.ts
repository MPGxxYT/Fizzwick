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
