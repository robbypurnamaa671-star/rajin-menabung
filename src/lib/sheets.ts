// Opens the quick "add saving / withdrawal" sheet from anywhere in the app.
import { useSyncExternalStore } from 'react'
import type { TxType } from './types'

export interface TxSheetState {
  type: TxType
  goalId?: string
  editId?: string
  challengeId?: string
  /** Bumped on every open so the form resets. */
  key: number
}

let current: TxSheetState | null = null
let n = 0
const ls = new Set<() => void>()
const emit = () => ls.forEach((l) => l())

export function openTx(o: Omit<TxSheetState, 'key'>) {
  current = { ...o, key: ++n }
  emit()
}

export function closeTx() {
  current = null
  emit()
}

export function useTxSheet() {
  return useSyncExternalStore(
    (l) => {
      ls.add(l)
      return () => ls.delete(l)
    },
    () => current,
  )
}
