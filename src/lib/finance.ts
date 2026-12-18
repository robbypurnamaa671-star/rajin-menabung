// Central money calculations. Everything is derived from the stored transactions with
// integer arithmetic, so totals cannot drift from the history the user sees.
import { addDays, addMonths, diffDays, fmtDate, monthKey, todayISO } from './date'
import { ceilDiv, percent, rp } from './money'
import type { AppData, Goal, ISODate, Transaction } from './types'

export const signed = (t: Transaction) => (t.type === 'deposit' ? t.amount : -t.amount)

/** Oldest first: by date, then by the time the entry was made. */
export function chronological(a: Transaction, b: Transaction) {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : a.createdAt - b.createdAt
}
/** Newest first. */
export const newestFirst = (a: Transaction, b: Transaction) => -chronological(a, b)

export function goalBalance(txs: Transaction[], goalId: string): number {
  let s = 0
  for (const t of txs) if (t.goalId === goalId) s += signed(t)
  return s
}

export function balancesByGoal(txs: Transaction[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const t of txs) m.set(t.goalId, (m.get(t.goalId) ?? 0) + signed(t))
  return m
}

export interface Totals {
  balance: number
  deposited: number
  withdrawn: number
  depositCount: number
  withdrawCount: number
}

export function totals(txs: Transaction[]): Totals {
  const r: Totals = { balance: 0, deposited: 0, withdrawn: 0, depositCount: 0, withdrawCount: 0 }
  for (const t of txs) {
    if (t.type === 'deposit') {
      r.deposited += t.amount
      r.depositCount++
    } else {
      r.withdrawn += t.amount
      r.withdrawCount++
    }
  }
  r.balance = r.deposited - r.withdrawn
  return r
}

/**
 * Check that a goal's balance never drops below zero when its transactions are
 * replayed in date order. Returns the first date where it would, or null if valid.
 * Used before saving, editing or deleting any transaction.
 */
export function ledgerProblem(txs: Transaction[], goalId: string): { date: ISODate; shortBy: number } | null {
  let bal = 0
  const list = txs.filter((t) => t.goalId === goalId).sort(chronological)
  for (const t of list) {
    bal += signed(t)
    if (bal < 0) return { date: t.date, shortBy: -bal }
  }
  return null
}

/** Apply a change to the list without touching the original (for validation and saving). */
export function withTx(txs: Transaction[], tx: Transaction): Transaction[] {
  const i = txs.findIndex((t) => t.id === tx.id)
  return i === -1 ? [...txs, tx] : txs.map((t, j) => (j === i ? tx : t))
}
export const withoutTx = (txs: Transaction[], id: string) => txs.filter((t) => t.id !== id)

/** The most that can be withdrawn from a goal on a date without any day going negative. */
export function maxWithdrawable(txs: Transaction[], goalId: string, date: ISODate, ignoreId?: string): number {
  const list = txs.filter((t) => t.goalId === goalId && t.id !== ignoreId).sort(chronological)
  // balance at the chosen date, then the lowest point after it
  let bal = 0
  let i = 0
  for (; i < list.length && list[i].date <= date; i++) bal += signed(list[i])
  let min = bal
  for (; i < list.length; i++) {
    bal += signed(list[i])
    if (bal < min) min = bal
  }
  return Math.max(0, min)
}

export type ValidationResult = { ok: true } | { ok: false; message: string }

export function validateChange(after: Transaction[], goalIds: string[]): ValidationResult {
  for (const g of new Set(goalIds)) {
    const p = ledgerProblem(after, g)
    if (p) return { ok: false, message: `Saldo target akan minus ${rp(p.shortBy)} pada ${fmtDate(p.date)}. Penarikan tidak boleh melebihi saldo yang tersedia.` }
  }
  return { ok: true }
}

// ---------- goals ----------

export interface GoalSummary {
  goal: Goal
  saved: number
  remaining: number
  pct: number
  reached: boolean
  daysLeft: number | null // inclusive of today; null without a due date
  overdue: boolean
  perDay: number
  perWeek: number
  perMonth: number
}

/** Whole months from today to the due date, at least 1 (part months count as one). */
export function monthsUntil(today: ISODate, due: ISODate): number {
  let n = 0
  while (n < 1200 && addMonths(today, n) <= due) n++
  return Math.max(1, n)
}

export function summarizeGoal(goal: Goal, txs: Transaction[], today = todayISO()): GoalSummary {
  const saved = goalBalance(txs, goal.id)
  const remaining = Math.max(0, goal.target - saved)
  const reached = saved >= goal.target && goal.target > 0
  let daysLeft: number | null = null
  let overdue = false
  let perDay = 0
  let perWeek = 0
  let perMonth = 0
  if (goal.dueDate) {
    const d = diffDays(today, goal.dueDate)
    overdue = d < 0 && !reached
    daysLeft = Math.max(1, d + 1)
    if (remaining > 0) {
      perDay = ceilDiv(remaining, daysLeft)
      perWeek = ceilDiv(remaining, ceilDiv(daysLeft, 7))
      perMonth = ceilDiv(remaining, overdue ? 1 : monthsUntil(today, goal.dueDate))
    }
  }
  return { goal, saved, remaining, pct: percent(saved, goal.target), reached, daysLeft: goal.dueDate ? daysLeft : null, overdue, perDay, perWeek, perMonth }
}

/** Average saved per day since the goal started (net), used for a gentle forecast. */
export function forecastDate(goal: Goal, txs: Transaction[], today = todayISO()): ISODate | null {
  const s = summarizeGoal(goal, txs, today)
  if (s.reached || s.saved <= 0) return null
  const first = txs.filter((t) => t.goalId === goal.id).sort(chronological)[0]
  if (!first) return null
  const days = Math.max(1, diffDays(first.date, today) + 1)
  if (days < 7) return null // too little history to say anything useful
  const perDay = s.saved / days
  return addDays(today, Math.ceil(s.remaining / perDay))
}

// ---------- simulation ----------

export interface SimPlan {
  daily: number
  weekly: number
  monthly: number
}

export interface SimResult {
  reachable: boolean
  days: number // days from today until the target date (0 = today)
  date: ISODate | null
  deposits: number // number of deposits made
  totalSaved: number // amount added (may slightly overshoot the target)
}

const SIM_LIMIT_DAYS = 365 * 50

/**
 * Replays a saving plan day by day, starting today: the daily amount every day,
 * the weekly amount every 7 days and the monthly amount on the same date each month.
 * The first deposit of every kind is made today.
 */
export function simulate(target: number, current: number, plan: SimPlan, start = todayISO()): SimResult {
  const need = target - current
  if (need <= 0) return { reachable: true, days: 0, date: start, deposits: 0, totalSaved: 0 }
  const { daily, weekly, monthly } = plan
  if (daily <= 0 && weekly <= 0 && monthly <= 0) return { reachable: false, days: 0, date: null, deposits: 0, totalSaved: 0 }

  // Fast path for a single frequency (exact, no loop).
  const kinds = [daily > 0, weekly > 0, monthly > 0].filter(Boolean).length
  if (kinds === 1) {
    const amt = daily || weekly || monthly
    const n = ceilDiv(need, amt)
    const approxDays = (n - 1) * (daily ? 1 : weekly ? 7 : 31)
    if (approxDays > SIM_LIMIT_DAYS) return { reachable: false, days: approxDays, date: null, deposits: n, totalSaved: n * amt }
    let date: ISODate
    if (daily) date = addDays(start, n - 1)
    else if (weekly) date = addDays(start, (n - 1) * 7)
    else date = addMonths(start, n - 1)
    const days = diffDays(start, date)
    if (days > SIM_LIMIT_DAYS) return { reachable: false, days, date: null, deposits: n, totalSaved: n * amt }
    return { reachable: true, days, date, deposits: n, totalSaved: n * amt }
  }

  let saved = 0
  let deposits = 0
  let nextMonth = start
  let monthIndex = 0
  for (let day = 0; day <= SIM_LIMIT_DAYS; day++) {
    const date = addDays(start, day)
    if (daily > 0) {
      saved += daily
      deposits++
    }
    if (weekly > 0 && day % 7 === 0) {
      saved += weekly
      deposits++
    }
    if (monthly > 0 && date === nextMonth) {
      saved += monthly
      deposits++
      monthIndex++
      nextMonth = addMonths(start, monthIndex)
    }
    if (saved >= need) return { reachable: true, days: day, date, deposits, totalSaved: saved }
  }
  return { reachable: false, days: SIM_LIMIT_DAYS, date: null, deposits, totalSaved: saved }
}

/** How much to put aside per day / week / month to reach the target by a date. */
export function requiredFor(target: number, current: number, byDate: ISODate, today = todayISO()) {
  const need = Math.max(0, target - current)
  const days = Math.max(1, diffDays(today, byDate) + 1)
  return {
    need,
    days,
    perDay: ceilDiv(need, days),
    perWeek: ceilDiv(need, ceilDiv(days, 7)),
    perMonth: ceilDiv(need, monthsUntil(today, byDate)),
  }
}

// ---------- statistics ----------

export type RangeKey = '7d' | '30d' | 'month' | '3m' | '6m' | 'year' | 'all'

export const RANGES: { key: RangeKey; label: string }[] = [
  { key: '7d', label: '7 hari' },
  { key: '30d', label: '30 hari' },
  { key: 'month', label: 'Bulan ini' },
  { key: '3m', label: '3 bulan' },
  { key: '6m', label: '6 bulan' },
  { key: 'year', label: 'Tahun ini' },
  { key: 'all', label: 'Semua' },
]

/** Inclusive [from, to] dates for a range; 'all' starts at the first transaction. */
export function rangeBounds(key: RangeKey, txs: Transaction[], today = todayISO()): { from: ISODate; to: ISODate } {
  switch (key) {
    case '7d':
      return { from: addDays(today, -6), to: today }
    case '30d':
      return { from: addDays(today, -29), to: today }
    case 'month':
      return { from: today.slice(0, 7) + '-01', to: today }
    case '3m':
      return { from: addMonths(today.slice(0, 7) + '-01', -2), to: today }
    case '6m':
      return { from: addMonths(today.slice(0, 7) + '-01', -5), to: today }
    case 'year':
      return { from: today.slice(0, 4) + '-01-01', to: today }
    case 'all': {
      let from = today
      for (const t of txs) if (t.date < from) from = t.date
      return { from, to: today }
    }
  }
}

export const inRange = (txs: Transaction[], from: ISODate, to: ISODate) => txs.filter((t) => t.date >= from && t.date <= to)

export interface MonthRow {
  key: string // YYYY-MM
  deposited: number
  withdrawn: number
  net: number
  count: number
  endBalance: number
}

/** One row per month from `fromMonth` to `toMonth` inclusive, with the running balance. */
export function monthlySeries(txs: Transaction[], fromMonth: string, toMonth: string): MonthRow[] {
  const rows: MonthRow[] = []
  let key = fromMonth
  let guard = 0
  while (key <= toMonth && guard++ < 1200) {
    rows.push({ key, deposited: 0, withdrawn: 0, net: 0, count: 0, endBalance: 0 })
    key = monthKey(addMonths(key + '-01', 1))
  }
  const idx = new Map(rows.map((r, i) => [r.key, i]))
  let before = 0
  for (const t of txs) {
    const k = monthKey(t.date)
    if (k < fromMonth) {
      before += signed(t)
      continue
    }
    const i = idx.get(k)
    if (i === undefined) continue
    const r = rows[i]
    if (t.type === 'deposit') r.deposited += t.amount
    else r.withdrawn += t.amount
    r.count++
  }
  let bal = before
  for (const r of rows) {
    r.net = r.deposited - r.withdrawn
    bal += r.net
    r.endBalance = bal
  }
  return rows
}

export interface DaySummary {
  deposited: number
  withdrawn: number
  count: number
}

export function byDay(txs: Transaction[]): Map<ISODate, DaySummary> {
  const m = new Map<ISODate, DaySummary>()
  for (const t of txs) {
    const d = m.get(t.date) ?? { deposited: 0, withdrawn: 0, count: 0 }
    if (t.type === 'deposit') d.deposited += t.amount
    else d.withdrawn += t.amount
    d.count++
    m.set(t.date, d)
  }
  return m
}

/** Distinct days with at least one deposit. */
export function savingDays(txs: Transaction[]): Set<ISODate> {
  const s = new Set<ISODate>()
  for (const t of txs) if (t.type === 'deposit') s.add(t.date)
  return s
}

/** Weeks in a row (Mon–Sun, ending with this or last week) that had at least one deposit. */
export function weekStreak(txs: Transaction[], today = todayISO()): number {
  const days = savingDays(txs)
  const weekHas = (mon: ISODate) => {
    for (let i = 0; i < 7; i++) if (days.has(addDays(mon, i))) return true
    return false
  }
  let mon = addDays(today, -((new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7))
  if (!weekHas(mon)) mon = addDays(mon, -7) // this week may simply not have started yet
  let n = 0
  while (weekHas(mon) && n < 1000) {
    n++
    mon = addDays(mon, -7)
  }
  return n
}

export function overview(data: AppData, today = todayISO()) {
  const t = totals(data.transactions)
  const active = data.goals.filter((g) => g.status === 'active')
  const summaries = data.goals.map((g) => summarizeGoal(g, data.transactions, today))
  return { ...t, activeCount: active.length, doneCount: data.goals.filter((g) => g.status === 'done').length, summaries }
}
