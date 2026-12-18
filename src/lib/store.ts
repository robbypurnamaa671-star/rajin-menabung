// A tiny global store with autosave. Components read it with useData(); every change goes
// through the actions below, which validate money rules before anything is saved.
import { useSyncExternalStore } from 'react'
import { ACHIEVEMENTS, newlyEarned } from './achievements'
import { todayISO } from './date'
import { createEmptyData } from './defaults'
import { validateChange, withTx, withoutTx, type ValidationResult } from './finance'
import { amountError, AMOUNT_ERROR_TEXT, setCurrencySpace } from './money'
import { clearAllStorage, loadData, saveData } from './storage'
import { toast } from './toast'
import type { AppData, Challenge, ChallengeStatus, Goal, GoalStatus, Prefs, Reminder, Transaction } from './types'

const initial = loadData()
let state: AppData = initial.data
setCurrencySpace(state.prefs.currencySpace)
export const startupRecovery = initial.recovered
// rewrite a damaged main copy straight away with the recovered data
if (startupRecovery === 'backup') saveData(state)
const listeners = new Set<() => void>()
let saveTimer: ReturnType<typeof setTimeout> | undefined
let saveFailed = false

function emit() {
  listeners.forEach((l) => l())
}

export function flushSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = undefined
  const ok = saveData(state)
  if (ok !== !saveFailed) {
    saveFailed = !ok
    emit()
  }
}

function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(flushSave, 200)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSave)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && flushSave())
}

export function getData() {
  return state
}

let celebrate = true
export function setData(updater: (d: AppData) => AppData) {
  state = updater(state)
  const earned = newlyEarned(state)
  if (earned.length) {
    const now = Date.now()
    state = { ...state, achievements: { ...state.achievements, ...Object.fromEntries(earned.map((id) => [id, now])) } }
    if (celebrate) {
      const a = ACHIEVEMENTS.find((x) => x.id === earned[earned.length - 1])!
      setTimeout(() => toast(`${a.icon} Pencapaian baru: ${a.title}`, 'ok'), 400)
    }
  }
  setCurrencySpace(state.prefs.currencySpace)
  scheduleSave()
  emit()
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useData(): AppData {
  return useSyncExternalStore(subscribe, () => state)
}

export function useSaveFailed() {
  return useSyncExternalStore(subscribe, () => saveFailed)
}

export function setPrefs(patch: Partial<Prefs>) {
  setData((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }))
}

// ---------- goals ----------

export const getGoal = (id?: string) => (id ? state.goals.find((g) => g.id === id) : undefined)

export function saveGoal(goal: Goal): ValidationResult {
  const e = amountError(goal.target)
  if (e) return { ok: false, message: 'Nominal target: ' + AMOUNT_ERROR_TEXT[e].toLowerCase() }
  if (!goal.name.trim()) return { ok: false, message: 'Beri nama untuk targetmu.' }
  if (goal.dueDate && goal.dueDate < goal.startDate) return { ok: false, message: 'Tanggal selesai harus setelah tanggal mulai.' }
  const stamped = { ...goal, name: goal.name.trim(), updatedAt: Date.now() }
  setData((d) => {
    const i = d.goals.findIndex((g) => g.id === goal.id)
    return { ...d, goals: i === -1 ? [stamped, ...d.goals] : d.goals.map((g, j) => (j === i ? stamped : g)) }
  })
  return { ok: true }
}

export function setGoalStatus(id: string, status: GoalStatus) {
  setData((d) => ({
    ...d,
    goals: d.goals.map((g) => (g.id === id ? { ...g, status, completedAt: status === 'done' ? Date.now() : undefined, updatedAt: Date.now() } : g)),
  }))
}

/** Deletes the goal and its history. Linked challenges keep their settings but lose those deposits. */
export function deleteGoal(id: string) {
  setData((d) => ({
    ...d,
    goals: d.goals.filter((g) => g.id !== id),
    transactions: d.transactions.filter((t) => t.goalId !== id),
    challenges: d.challenges.map((c) => (c.goalId === id ? { ...c, goalId: undefined } : c)),
    prefs: d.prefs.lastGoalId === id ? { ...d.prefs, lastGoalId: undefined } : d.prefs,
  }))
}

// ---------- transactions ----------

export function checkTx(tx: Transaction, d: AppData = state): ValidationResult {
  const e = amountError(tx.amount)
  if (e) return { ok: false, message: AMOUNT_ERROR_TEXT[e] }
  if (!d.goals.some((g) => g.id === tx.goalId)) return { ok: false, message: 'Pilih target tabungan terlebih dahulu.' }
  if (tx.date > todayISO()) return { ok: false, message: 'Tanggal tidak boleh di masa depan.' }
  const before = d.transactions.find((t) => t.id === tx.id)
  return validateChange(withTx(d.transactions, tx), [tx.goalId, ...(before ? [before.goalId] : [])])
}

/** Insert or update a transaction by id (so a double tap can never add it twice). */
export function saveTx(tx: Transaction): ValidationResult {
  const r = checkTx(tx)
  if (!r.ok) return r
  const stamped = { ...tx, note: tx.note.trim(), updatedAt: Date.now() }
  setData((d) => ({ ...d, transactions: withTx(d.transactions, stamped), prefs: { ...d.prefs, lastGoalId: tx.goalId } }))
  return { ok: true }
}

export function checkDeleteTx(id: string, d: AppData = state): ValidationResult {
  const tx = d.transactions.find((t) => t.id === id)
  if (!tx) return { ok: true }
  if (tx.type === 'withdraw') return { ok: true }
  const r = validateChange(withoutTx(d.transactions, id), [tx.goalId])
  return r.ok ? r : { ok: false, message: 'Setoran ini tidak bisa dihapus karena sudah dipakai untuk penarikan. Hapus atau ubah penarikannya dulu.' }
}

export function deleteTx(id: string): ValidationResult {
  const r = checkDeleteTx(id)
  if (!r.ok) return r
  setData((d) => ({ ...d, transactions: withoutTx(d.transactions, id) }))
  return { ok: true }
}

/** Put back a deleted transaction (undo). */
export function restoreTx(tx: Transaction) {
  if (state.transactions.some((t) => t.id === tx.id)) return
  if (!state.goals.some((g) => g.id === tx.goalId)) return
  setData((d) => ({ ...d, transactions: [...d.transactions, tx] }))
}

// ---------- challenges ----------

export function saveChallenge(c: Challenge) {
  const stamped = { ...c, updatedAt: Date.now() }
  setData((d) => {
    const i = d.challenges.findIndex((x) => x.id === c.id)
    return { ...d, challenges: i === -1 ? [stamped, ...d.challenges] : d.challenges.map((x, j) => (j === i ? stamped : x)) }
  })
}

export function setChallengeStatus(id: string, status: ChallengeStatus) {
  setData((d) => ({
    ...d,
    challenges: d.challenges.map((c) => (c.id === id ? { ...c, status, completedAt: status === 'done' ? Date.now() : undefined, updatedAt: Date.now() } : c)),
  }))
}

/** Removes the challenge but keeps the money: its deposits stay in the goal, untagged. */
export function deleteChallenge(id: string) {
  setData((d) => ({
    ...d,
    challenges: d.challenges.filter((c) => c.id !== id),
    transactions: d.transactions.map((t) => {
      if (t.challengeId !== id) return t
      const { challengeId: _c, slot: _s, ...rest } = t
      return rest as Transaction
    }),
  }))
}

// ---------- reminders ----------

export function saveReminders(list: Reminder[]) {
  setData((d) => ({ ...d, reminders: list }))
}

// ---------- whole data ----------

export function replaceAll(data: AppData) {
  celebrate = false
  setData(() => data)
  celebrate = true
  flushSave()
}

export function deleteEverything() {
  clearAllStorage()
  const keep = state.prefs
  setData(() => ({ ...createEmptyData(), prefs: { ...createEmptyData().prefs, theme: keep.theme, onboarded: true } }))
  flushSave()
}
