import { describe, expect, it } from 'vitest'
import { addDays, addMonths, diffDays, isISODate, monthEnd, weekStart } from '../date'
import { amountError, parseAmount, percent, rp, rpShort, setCurrencySpace } from '../money'

describe('money', () => {
  it('formats Rupiah the Indonesian way', () => {
    expect(rp(50_000)).toBe('Rp50.000')
    expect(rp(250_000)).toBe('Rp250.000')
    expect(rp(1_500_000)).toBe('Rp1.500.000')
    expect(rp(0)).toBe('Rp0')
    expect(rp(-5_000)).toBe('-Rp5.000')
    setCurrencySpace(true)
    expect(rp(5_000)).toBe('Rp 5.000')
    setCurrencySpace(false)
  })
  it('shortens without rounding up', () => {
    expect(rpShort(5_000)).toBe('5rb')
    expect(rpShort(1_500_000)).toBe('1,5jt')
    expect(rpShort(1_999_999)).toBe('1,9jt')
    expect(rpShort(2_000_000_000)).toBe('2M')
  })
  it('parses typed amounts into integers', () => {
    expect(parseAmount('Rp 1.500.000')).toBe(1_500_000)
    expect(parseAmount('007')).toBe(7)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
  })
  it('rejects zero, negative and huge amounts', () => {
    expect(amountError(0)).toBe('zero')
    expect(amountError(-1)).toBe('zero')
    expect(amountError(1.5)).toBe('zero')
    expect(amountError(null)).toBe('empty')
    expect(amountError(1e13)).toBe('too-big')
    expect(amountError(5_000)).toBeNull()
  })
  it('floors percentages so 99.9% is not shown as done', () => {
    expect(percent(999, 1000)).toBe(99)
    expect(percent(1000, 1000)).toBe(100)
    expect(percent(2000, 1000)).toBe(100)
    expect(percent(0, 0)).toBe(0)
  })
})

describe('dates', () => {
  it('handles month ends and leap years', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28')
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29')
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15')
    expect(addMonths('2027-03-31', -1)).toBe('2027-02-28')
    expect(monthEnd('2028-02-10')).toBe('2028-02-29')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(diffDays('2026-12-18', '2027-01-01')).toBe(14)
  })
  it('validates ISO dates', () => {
    expect(isISODate('2026-02-30')).toBe(false)
    expect(isISODate('2028-02-29')).toBe(true)
    expect(isISODate('18-12-2026')).toBe(false)
  })
  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-18')).toBe('2026-12-14') // Friday -> Monday
    expect(weekStart('2026-12-20')).toBe('2026-12-14') // Sunday -> Monday before
  })
})
