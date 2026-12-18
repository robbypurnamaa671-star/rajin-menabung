// Local persistence. All data is kept in one localStorage key, with a mirror copy of
// the last good save. Daily restore points are kept in IndexedDB (see snapshots.ts).
// Everything read from storage or from an import file goes through sanitize().
import { isISODate, todayISO } from './date'
import { DATA_VERSION, DEFAULT_PREFS, createEmptyData } from './defaults'
import { MAX_AMOUNT } from './money'
import type { AppData, Challenge, Goal, Reminder, Transaction } from './types'
import { uid } from './util'

export const STORAGE_KEY = 'rajin-menabung:data'
const BACKUP_KEY = STORAGE_KEY + ':backup'
const CORRUPT_KEY = STORAGE_KEY + ':corrupt'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown, d = '') => (typeof v === 'string' ? v : d)
const time = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : Date.now())
const validAmount = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= MAX_AMOUNT
const id = (v: unknown) => (typeof v === 'string' && v.trim() ? v : uid())

function cleanGoal(r: unknown): Goal | null {
  if (!isObj(r)) return null
  // amounts saved as decimals by hand-edited files are rounded to whole Rupiah
  const target = typeof r.target === 'number' ? Math.round(r.target) : NaN
  if (!validAmount(target)) return null
  const status = r.status === 'paused' || r.status === 'done' ? r.status : 'active'
  return {
    id: id(r.id),
    name: str(r.name).trim().slice(0, 60) || 'Target tabungan',
    target,
    startDate: isISODate(r.startDate) ? r.startDate : todayISO(),
    dueDate: isISODate(r.dueDate) ? r.dueDate : undefined,
    category: str(r.category, 'lainnya'),
    icon: str(r.icon, '⭐').slice(0, 8) || '⭐',
    note: str(r.note).slice(0, 500),
    status,
    completedAt: status === 'done' ? time(r.completedAt) : undefined,
    createdAt: time(r.createdAt),
    updatedAt: time(r.updatedAt),
  }
}

function cleanTx(r: unknown, goalIds: Set<string>): Transaction | null {
  if (!isObj(r)) return null
  const amount = typeof r.amount === 'number' ? Math.round(r.amount) : NaN
  if (!validAmount(amount)) return null
  if (typeof r.goalId !== 'string' || !goalIds.has(r.goalId)) return null
  if (!isISODate(r.date)) return null
  const tx: Transaction = {
    id: id(r.id),
    goalId: r.goalId,
    type: r.type === 'withdraw' ? 'withdraw' : 'deposit',
    amount,
    date: r.date,
    note: str(r.note).slice(0, 300),
    createdAt: time(r.createdAt),
    updatedAt: time(r.updatedAt),
  }
  if (typeof r.challengeId === 'string' && tx.type === 'deposit') tx.challengeId = r.challengeId
  if (typeof r.slot === 'number' && Number.isInteger(r.slot) && r.slot >= 0 && tx.challengeId) tx.slot = r.slot
  return tx
}

function cleanChallenge(r: unknown, goalIds: Set<string>): Challenge | null {
  if (!isObj(r)) return null
  const mode = r.mode === 'slots' ? 'slots' : 'free'
  const slots = Array.isArray(r.slots) ? r.slots.filter(validAmount).slice(0, 400) : []
  if (mode === 'slots' && !slots.length) return null
  const target = mode === 'slots' ? slots.reduce((a, b) => a + b, 0) : typeof r.target === 'number' ? Math.round(r.target) : NaN
  if (!validAmount(target)) return null
  const status = r.status === 'paused' || r.status === 'done' ? r.status : 'active'
  const days = typeof r.durationDays === 'number' && r.durationDays >= 1 ? Math.min(3650, Math.round(r.durationDays)) : 30
  return {
    id: id(r.id),
    templateId: str(r.templateId, 'bebas'),
    name: str(r.name).slice(0, 80) || 'Tantangan menabung',
    description: str(r.description).slice(0, 400),
    mode,
    slots,
    target,
    durationDays: days,
    startDate: isISODate(r.startDate) ? r.startDate : todayISO(),
    goalId: typeof r.goalId === 'string' && goalIds.has(r.goalId) ? r.goalId : undefined,
    status,
    completedAt: status === 'done' ? time(r.completedAt) : undefined,
    createdAt: time(r.createdAt),
    updatedAt: time(r.updatedAt),
  }
}

function cleanReminder(r: unknown): Reminder | null {
  if (!isObj(r)) return null
  const t = str(r.time)
  return {
    id: id(r.id),
    enabled: r.enabled !== false,
    time: /^([01]\d|2[0-3]):[0-5]\d$/.test(t) ? t : '19:00',
    frequency: r.frequency === 'weekdays' || r.frequency === 'custom' ? r.frequency : 'daily',
    days: Array.isArray(r.days) ? [...new Set(r.days.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6))].sort() : [],
    message: str(r.message).slice(0, 160) || 'Yuk, sisihkan sedikit uang untuk tujuanmu hari ini.',
  }
}

function dedupe<T extends { id: string }>(list: (T | null)[]): T[] {
  const seen = new Set<string>()
  const out: T[] = []
  for (const x of list) {
    if (!x || seen.has(x.id)) continue
    seen.add(x.id)
    out.push(x)
  }
  return out
}

/** Validate and repair anything that claims to be app data. Throws if it is not recognisable at all. */
export function sanitize(raw: unknown): AppData {
  if (!isObj(raw)) throw new Error('Ini bukan file data Rajin Menabung.')
  if (!Array.isArray(raw.goals) && !Array.isArray(raw.transactions)) throw new Error('File ini tidak berisi data Rajin Menabung.')
  const prefsIn = isObj(raw.prefs) ? raw.prefs : {}
  const prefs = { ...DEFAULT_PREFS }
  if (prefsIn.theme === 'light' || prefsIn.theme === 'dark' || prefsIn.theme === 'system') prefs.theme = prefsIn.theme
  prefs.currencySpace = prefsIn.currencySpace === true
  prefs.hideAmounts = prefsIn.hideAmounts === true
  prefs.onboarded = prefsIn.onboarded !== false
  if (typeof prefsIn.lastGoalId === 'string') prefs.lastGoalId = prefsIn.lastGoalId
  if (isISODate(prefsIn.lastAutoSnapshot)) prefs.lastAutoSnapshot = prefsIn.lastAutoSnapshot

  const goals = dedupe((Array.isArray(raw.goals) ? raw.goals : []).map(cleanGoal))
  const goalIds = new Set(goals.map((g) => g.id))
  const challenges = dedupe((Array.isArray(raw.challenges) ? raw.challenges : []).map((c) => cleanChallenge(c, goalIds)))
  const challengeIds = new Set(challenges.map((c) => c.id))
  const transactions = dedupe((Array.isArray(raw.transactions) ? raw.transactions : []).map((t) => cleanTx(t, goalIds))).map((t) => {
    if (t.challengeId && !challengeIds.has(t.challengeId)) {
      const { challengeId: _c, slot: _s, ...rest } = t
      return rest as Transaction
    }
    return t
  })
  const achievements: Record<string, number> = {}
  if (isObj(raw.achievements)) for (const [k, v] of Object.entries(raw.achievements)) if (typeof v === 'number' && v > 0) achievements[k] = v
  return {
    version: DATA_VERSION,
    prefs,
    goals,
    transactions,
    challenges,
    reminders: dedupe((Array.isArray(raw.reminders) ? raw.reminders : []).map(cleanReminder)).slice(0, 5),
    achievements,
  }
}

export interface LoadResult {
  data: AppData
  recovered: 'none' | 'backup' | 'reset'
}

export function loadData(): LoadResult {
  let text: string | null = null
  try {
    text = localStorage.getItem(STORAGE_KEY)
  } catch {
    return { data: createEmptyData(), recovered: 'none' }
  }
  if (!text) return { data: createEmptyData(), recovered: 'none' }
  try {
    return { data: sanitize(JSON.parse(text)), recovered: 'none' }
  } catch {
    try {
      localStorage.setItem(CORRUPT_KEY, text)
    } catch { /* storage full */ }
    try {
      const b = localStorage.getItem(BACKUP_KEY)
      if (b) return { data: sanitize(JSON.parse(b)), recovered: 'backup' }
    } catch { /* fall through */ }
    return { data: createEmptyData(), recovered: 'reset' }
  }
}

let lastGood: string | null = null

export function saveData(data: AppData): boolean {
  try {
    const text = JSON.stringify(data)
    if (text === lastGood) return true
    localStorage.setItem(STORAGE_KEY, text)
    try {
      localStorage.setItem(BACKUP_KEY, text)
    } catch { /* the mirror is best effort */ }
    lastGood = text
    return true
  } catch {
    return false
  }
}

export function clearAllStorage() {
  for (const k of [STORAGE_KEY, BACKUP_KEY, CORRUPT_KEY]) {
    try {
      localStorage.removeItem(k)
    } catch { /* ignore */ }
  }
  lastGood = null
}

export function exportPayload(data: AppData) {
  return JSON.stringify({ app: 'rajin-menabung', exportedAt: new Date().toISOString(), ...data }, null, 2)
}

export function parseImport(text: string): AppData {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('File bukan JSON yang valid.')
  }
  return sanitize(raw)
}
