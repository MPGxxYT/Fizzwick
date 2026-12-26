// The app's one IndexedDB database on this device (ADR 0002): Favorites,
// from version 2 Custom Drinks, and from version 3 their photos. An upgrade only adds the stores that are
// missing, so Favorites saved under version 1 stay.
const DB_NAME = 'fizzwick'
const VERSION = 3
export type StoreName = 'favorites' | 'drinks' | 'photos'
const STORES: StoreName[] = ['favorites', 'drinks', 'photos']

let database: Promise<IDBDatabase> | null = null

function open(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, VERSION)
    request.onupgradeneeded = () => {
      for (const name of STORES) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  // A failed open can be tried again later.
  database.catch(() => (database = null))
  return database
}

// Runs `work`'s requests in one transaction across every store: they all
// happen, or, if any fails, none do and this rejects. `work` has to make its
// requests at once or from another request's onsuccess, since a transaction
// left waiting for anything else closes itself. It returns how to read the
// result, which is called once everything is written.
export async function transact<T>(mode: IDBTransactionMode, work: (store: (name: StoreName) => IDBObjectStore) => () => T): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const transaction = db.transaction(STORES, mode)
    let result: () => T
    transaction.oncomplete = () => resolve(result())
    // A failed request aborts its transaction, so this hears about those too.
    transaction.onabort = () => reject(transaction.error ?? new Error('The transaction was undone'))
    try {
      result = work((name) => transaction.objectStore(name))
    } catch (error) {
      // An exception here doesn't undo the requests already made by itself.
      reject(error)
      transaction.abort()
    }
  })
}
