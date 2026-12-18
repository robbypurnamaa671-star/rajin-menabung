// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { exportPayload, parseImport, sanitize, STORAGE_KEY } from '../storage'

const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}`

describe('storage', () => {
  it('drops broken records, duplicates and orphans', () => {
    const d = sanitize({
      goals: [
        { id: 'g1', name: 'HP', target: 3_000_000 },
        { id: 'g1', name: 'dup', target: 1 },
        { id: 'g2', name: 'bad', target: -5 },
      ],
      transactions: [
        { id: 't1', goalId: 'g1', type: 'deposit', amount: 10_000, date: day(1) },
        { id: 't1', goalId: 'g1', type: 'deposit', amount: 10_000, date: day(1) },
        { id: 't2', goalId: 'gone', type: 'deposit', amount: 10_000, date: day(1) },
        { id: 't3', goalId: 'g1', type: 'deposit', amount: 0, date: day(1) },
        { id: 't4', goalId: 'g1', type: 'deposit', amount: 12_500.4, date: day(2), challengeId: 'nope', slot: 1 },
        { id: 't5', goalId: 'g1', type: 'deposit', amount: 5_000, date: '2026-13-01' },
      ],
    })
    expect(d.goals.map((g) => g.id)).toEqual(['g1'])
    expect(d.transactions.map((t) => t.id)).toEqual(['t1', 't4'])
    expect(d.transactions[1].amount).toBe(12_500)
    expect(d.transactions[1].challengeId).toBeUndefined()
  })
  it('round-trips an export and rejects other files', () => {
    const d = sanitize({ goals: [{ id: 'g1', name: 'HP', target: 3_000_000, startDate: day(1) }], transactions: [] })
    expect(parseImport(exportPayload(d))).toEqual(d)
    expect(() => parseImport('{"hello":1}')).toThrow()
    expect(() => parseImport('not json')).toThrow()
  })
})

describe('store actions', () => {
  it('validates, saves, cascades and awards badges', async () => {
    localStorage.clear()
    const s = await import('../store')
    const now = Date.now()
    expect(s.saveGoal({ id: 'g1', name: 'Laptop', target: 0, startDate: day(1), category: 'gadget', icon: '💻', note: '', status: 'active', createdAt: now, updatedAt: now }).ok).toBe(false)
    expect(s.saveGoal({ id: 'g1', name: 'Laptop', target: 100_000, startDate: day(1), category: 'gadget', icon: '💻', note: '', status: 'active', createdAt: now, updatedAt: now }).ok).toBe(true)
    const dep = { id: 'd1', goalId: 'g1', type: 'deposit' as const, amount: 5_000, date: day(1), note: '', createdAt: now, updatedAt: now }
    expect(s.saveTx(dep).ok).toBe(true)
    expect(s.saveTx(dep).ok).toBe(true) // same id again: updates, never duplicates
    expect(s.getData().transactions.length).toBe(1)
    expect(s.saveTx({ ...dep, id: 'w1', type: 'withdraw', amount: 6_000, date: day(2) }).ok).toBe(false)
    expect(s.saveTx({ ...dep, id: 'w1', type: 'withdraw', amount: 5_000, date: day(2) }).ok).toBe(true)
    expect(s.deleteTx('d1').ok).toBe(false) // the withdrawal depends on it
    expect(s.saveTx({ ...dep, id: 'f1', date: '2999-01-01' }).ok).toBe(false)
    expect(s.saveTx({ ...dep, id: 'z1', amount: 0 }).ok).toBe(false)
    expect(s.getData().achievements['first-deposit']).toBeGreaterThan(0)
    expect(s.getData().achievements['small-start']).toBeGreaterThan(0)
    s.flushSave()
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).transactions.length).toBe(2)
    s.deleteGoal('g1')
    expect(s.getData().transactions.length).toBe(0)
    // earned badges stay earned
    expect(s.getData().achievements['first-deposit']).toBeGreaterThan(0)
  })
})
