// Restore points in IndexedDB: one automatic copy a day (last 7 kept) plus manual ones.
// They live on the device only and disappear if the app is uninstalled.
import type { AppData } from './types'

export interface Snapshot {
  id: string
  at: number
  kind: 'auto' | 'manual'
  goals: number
  transactions: number
  data: AppData
}

const DB = 'rajin-menabung'
const STORE = 'snapshots'
const KEEP_AUTO = 7
const KEEP_MANUAL = 10

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') return reject(new Error('IndexedDB tidak tersedia'))
    const req = indexedDB.open(DB, 1)
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' })
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  return open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const t = db.transaction(STORE, mode)
        const req = fn(t.objectStore(STORE))
        t.oncomplete = () => {
          db.close()
          resolve(req ? (req.result as T) : undefined)
        }
        t.onerror = () => {
          db.close()
          reject(t.error)
        }
      }),
  )
}

export async function listSnapshots(): Promise<Snapshot[]> {
  const all = ((await tx<Snapshot[]>('readonly', (s) => s.getAll())) ?? []) as Snapshot[]
  return all.sort((a, b) => b.at - a.at)
}

export async function saveSnapshot(data: AppData, kind: Snapshot['kind']): Promise<void> {
  const snap: Snapshot = {
    id: `${kind}-${Date.now()}`,
    at: Date.now(),
    kind,
    goals: data.goals.length,
    transactions: data.transactions.length,
    data: structuredClone(data),
  }
  await tx('readwrite', (s) => s.put(snap))
  const all = await listSnapshots()
  const old = [...all.filter((x) => x.kind === 'auto').slice(KEEP_AUTO), ...all.filter((x) => x.kind === 'manual').slice(KEEP_MANUAL)]
  if (old.length) await tx('readwrite', (s) => void old.forEach((o) => s.delete(o.id)))
}

export async function deleteSnapshot(id: string): Promise<void> {
  await tx('readwrite', (s) => s.delete(id))
}

export async function clearSnapshots(): Promise<void> {
  await tx('readwrite', (s) => s.clear())
}
