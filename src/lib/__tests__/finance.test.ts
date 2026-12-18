import { describe, expect, it } from 'vitest'
import { buildPlan, challengeProgress, templateById } from '../challenges'
import {
  goalBalance, ledgerProblem, maxWithdrawable, monthlySeries, rangeBounds, requiredFor, simulate, summarizeGoal, totals, weekStreak, withTx, withoutTx,
} from '../finance'
import type { Challenge, Goal, Transaction } from '../types'

let n = 0
const tx = (p: Partial<Transaction>): Transaction => ({
  id: 't' + ++n, goalId: 'g1', type: 'deposit', amount: 10_000, date: '2026-12-01', note: '', createdAt: n, updatedAt: n, ...p,
})
const goal = (p: Partial<Goal> = {}): Goal => ({
  id: 'g1', name: 'HP baru', target: 3_000_000, startDate: '2026-12-01', category: 'gadget', icon: '📱', note: '', status: 'active', createdAt: 1, updatedAt: 1, ...p,
})

describe('balances', () => {
  it('derives balance from deposits minus withdrawals', () => {
    const list = [tx({ amount: 50_000 }), tx({ amount: 20_000, type: 'withdraw', date: '2026-12-02' }), tx({ amount: 5_000, goalId: 'g2' })]
    expect(goalBalance(list, 'g1')).toBe(30_000)
    expect(totals(list)).toMatchObject({ balance: 35_000, deposited: 55_000, withdrawn: 20_000, depositCount: 2, withdrawCount: 1 })
  })
  it('keeps exact integer totals where floats would drift', () => {
    const list = Array.from({ length: 1000 }, () => tx({ amount: 3_333 }))
    expect(totals(list).balance).toBe(3_333_000)
  })
  it('blocks a withdrawal larger than the balance', () => {
    const list = [tx({ amount: 50_000 })]
    expect(ledgerProblem(withTx(list, tx({ type: 'withdraw', amount: 60_000, date: '2026-12-05' })), 'g1')).toMatchObject({ shortBy: 10_000 })
    expect(ledgerProblem(withTx(list, tx({ type: 'withdraw', amount: 50_000, date: '2026-12-05' })), 'g1')).toBeNull()
  })
  it('blocks a withdrawal dated before the money was saved', () => {
    const list = [tx({ amount: 50_000, date: '2026-12-10' })]
    expect(ledgerProblem(withTx(list, tx({ type: 'withdraw', amount: 10_000, date: '2026-12-05' })), 'g1')).not.toBeNull()
  })
  it('blocks deleting or shrinking a deposit that a withdrawal depends on', () => {
    const d = tx({ amount: 50_000 })
    const w = tx({ type: 'withdraw', amount: 40_000, date: '2026-12-03' })
    const list = [d, w]
    expect(ledgerProblem(withoutTx(list, d.id), 'g1')).not.toBeNull()
    expect(ledgerProblem(withTx(list, { ...d, amount: 30_000 }), 'g1')).not.toBeNull()
    expect(ledgerProblem(withTx(list, { ...d, amount: 40_000 }), 'g1')).toBeNull()
    expect(ledgerProblem(withoutTx(list, w.id), 'g1')).toBeNull()
  })
  it('limits withdrawals by the lowest later balance', () => {
    const list = [tx({ amount: 100_000, date: '2026-12-01' }), tx({ type: 'withdraw', amount: 70_000, date: '2026-12-10' })]
    expect(maxWithdrawable(list, 'g1', '2026-12-05')).toBe(30_000)
    expect(maxWithdrawable(list, 'g1', '2026-12-12')).toBe(30_000)
    expect(maxWithdrawable(list, 'g1', '2026-11-30')).toBe(0)
    // editing the existing withdrawal ignores it
    expect(maxWithdrawable(list, 'g1', '2026-12-10', list[1].id)).toBe(100_000)
  })
})

describe('goal estimates', () => {
  it('splits the remaining amount by days, weeks and months, rounding up', () => {
    const s = summarizeGoal(goal({ target: 1_000_000, dueDate: '2026-12-31' }), [tx({ amount: 100_000 })], '2026-12-02')
    expect(s.remaining).toBe(900_000)
    expect(s.daysLeft).toBe(30)
    expect(s.perDay).toBe(30_000)
    expect(s.perWeek).toBe(180_000) // 5 weeks (30 days)
    expect(s.perMonth).toBe(900_000)
    expect(s.pct).toBe(10)
  })
  it('never asks for more once reached', () => {
    const s = summarizeGoal(goal({ target: 50_000, dueDate: '2026-12-31' }), [tx({ amount: 60_000 })], '2026-12-02')
    expect(s.reached).toBe(true)
    expect(s.remaining).toBe(0)
    expect(s.perDay).toBe(0)
  })
})

describe('simulation', () => {
  it('Rp5.000.000 at Rp250.000 a week takes 20 weekly deposits', () => {
    const r = simulate(5_000_000, 0, { daily: 0, weekly: 250_000, monthly: 0 }, '2026-12-18')
    expect(r.deposits).toBe(20)
    expect(r.date).toBe('2027-04-30') // today + 19 weeks
    expect(r.totalSaved).toBe(5_000_000)
  })
  it('counts current savings and monthly steps by calendar month', () => {
    const r = simulate(1_000_000, 400_000, { daily: 0, weekly: 0, monthly: 200_000 }, '2027-01-31')
    expect(r.deposits).toBe(3)
    expect(r.date).toBe('2027-03-31')
  })
  it('combines several frequencies day by day', () => {
    const r = simulate(100_000, 0, { daily: 10_000, weekly: 20_000, monthly: 0 }, '2026-12-18')
    // day 0: 10k + 20k; day 6: 70k + 20k = 90k; day 7: 80k + 40k = 120k
    expect(r.days).toBe(7)
    expect(r.deposits).toBe(10)
  })
  it('reports when the target is already met or unreachable', () => {
    expect(simulate(100, 200, { daily: 1, weekly: 0, monthly: 0 }).days).toBe(0)
    expect(simulate(100, 0, { daily: 0, weekly: 0, monthly: 0 }).reachable).toBe(false)
    expect(simulate(1e12, 0, { daily: 1, weekly: 0, monthly: 0 }).reachable).toBe(false)
  })
  it('works out what to save to finish by a date', () => {
    const r = requiredFor(3_000_000, 0, '2027-03-17', '2026-12-18')
    expect(r.days).toBe(90)
    expect(r.perDay).toBe(33_334)
    expect(r.perWeek).toBe(Math.ceil(3_000_000 / 13))
    expect(r.perMonth).toBe(1_000_000)
  })
})

describe('statistics', () => {
  it('builds monthly rows across a year change with running balance', () => {
    const list = [
      tx({ amount: 100_000, date: '2026-10-05' }),
      tx({ amount: 50_000, date: '2026-11-30' }),
      tx({ amount: 30_000, date: '2026-12-01', type: 'withdraw' }),
      tx({ amount: 20_000, date: '2027-01-01' }),
    ]
    const rows = monthlySeries(list, '2026-11', '2027-01')
    expect(rows.map((r) => r.key)).toEqual(['2026-11', '2026-12', '2027-01'])
    expect(rows[0]).toMatchObject({ deposited: 50_000, endBalance: 150_000 })
    expect(rows[1]).toMatchObject({ withdrawn: 30_000, endBalance: 120_000 })
    expect(rows[2]).toMatchObject({ deposited: 20_000, endBalance: 140_000 })
  })
  it('computes range bounds on month and year starts', () => {
    expect(rangeBounds('month', [], '2026-12-18')).toEqual({ from: '2026-12-01', to: '2026-12-18' })
    expect(rangeBounds('3m', [], '2026-12-18')).toEqual({ from: '2026-10-01', to: '2026-12-18' })
    expect(rangeBounds('7d', [], '2026-12-18').from).toBe('2026-12-12')
    expect(rangeBounds('all', [tx({ date: '2025-03-04' })], '2026-12-18').from).toBe('2025-03-04')
  })
  it('counts week streaks without punishing the current week', () => {
    const list = [tx({ date: '2026-12-08' }), tx({ date: '2026-12-01' }), tx({ date: '2026-11-24' })]
    expect(weekStreak(list, '2026-12-14')).toBe(3) // Monday of a new week with no deposit yet
  })
})

describe('challenges', () => {
  it('builds the 52-week plan', () => {
    const p = buildPlan(templateById('w52')!, 10_000, 0)
    expect(p.slots.length).toBe(52)
    expect(p.target).toBe(13_780_000)
  })
  it('builds the rising 30-day plan', () => {
    expect(buildPlan(templateById('h30')!, 1_000, 30).target).toBe(465_000)
  })
  it('keeps progress when days are skipped and slots are ticked out of order', () => {
    const c: Challenge = {
      id: 'c1', templateId: 'd10', name: 'x', description: '', mode: 'slots', slots: Array(30).fill(10_000), target: 300_000, durationDays: 30,
      startDate: '2026-12-01', status: 'active', createdAt: 1, updatedAt: 1,
    }
    const list = [tx({ challengeId: 'c1', slot: 0 }), tx({ challengeId: 'c1', slot: 7 }), tx({ challengeId: 'c1', slot: 7 }), tx({ amount: 99_000 })]
    const p = challengeProgress(c, list, '2026-12-18')
    expect(p.doneSlots.size).toBe(2)
    expect(p.dayNumber).toBe(18)
    expect(p.daysLeft).toBe(13)
    expect(p.pct).toBe(6)
  })
})
