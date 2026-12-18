// Calendar-date helpers. Dates are stored as local 'YYYY-MM-DD' strings and all
// arithmetic is done on UTC midnights, so time zones and DST never shift a day.
import type { ISODate } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

export function toISO(d: Date): ISODate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function todayISO(): ISODate {
  return toISO(new Date())
}

export function isISODate(s: unknown): s is ISODate {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d))
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d
}

const toUTC = (s: ISODate) => {
  const [y, m, d] = s.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const fromUTC = (t: number): ISODate => {
  const d = new Date(t)
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}

export function addDays(s: ISODate, n: number): ISODate {
  return fromUTC(toUTC(s) + n * 86_400_000)
}

/** Whole days from a to b (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toUTC(b) - toUTC(a)) / 86_400_000)
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate() // m is 1-based
}

/** Add calendar months, clamping the day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(s: ISODate, n: number): ISODate {
  const [y, m, d] = s.split('-').map(Number)
  const total = y * 12 + (m - 1) + n
  const ny = Math.floor(total / 12)
  const nm = (total % 12) + 1
  return `${ny}-${pad(nm)}-${pad(Math.min(d, daysInMonth(ny, nm)))}`
}

export const monthKey = (s: ISODate) => s.slice(0, 7)

export function monthStart(s: ISODate): ISODate {
  return s.slice(0, 7) + '-01'
}

export function monthEnd(s: ISODate): ISODate {
  const [y, m] = s.split('-').map(Number)
  return `${y}-${pad(m)}-${pad(daysInMonth(y, m))}`
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(s: ISODate): number {
  return new Date(toUTC(s)).getUTCDay()
}

/** Monday of the week containing s (Indonesian weeks start on Monday). */
export function weekStart(s: ISODate): ISODate {
  return addDays(s, -((weekday(s) + 6) % 7))
}

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']
export const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
export const DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
export const DAYS_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

/** 18 Desember 2026 */
export function fmtDate(s: ISODate | undefined, opts: { short?: boolean; weekday?: boolean; noYear?: boolean } = {}): string {
  if (!s || !isISODate(s)) return ''
  const [y, m, d] = s.split('-').map(Number)
  const month = opts.short ? MONTHS_SHORT[m - 1] : MONTHS[m - 1]
  const wd = opts.weekday ? DAYS[weekday(s)] + ', ' : ''
  return `${wd}${d} ${month}${opts.noYear ? '' : ' ' + y}`
}

export function fmtMonth(key: string, short = false): string {
  const [y, m] = key.split('-').map(Number)
  return `${(short ? MONTHS_SHORT : MONTHS)[m - 1]} ${y}`
}

/** "hari ini", "kemarin", "3 hari lalu" or a date. */
export function relDay(s: ISODate, today = todayISO()): string {
  const d = diffDays(s, today)
  if (d === 0) return 'Hari ini'
  if (d === 1) return 'Kemarin'
  if (d > 1 && d < 7) return `${d} hari lalu`
  return fmtDate(s, { short: true, noYear: s.slice(0, 4) === today.slice(0, 4) })
}

/** Rough human duration for a number of days: "3 minggu", "1 tahun 2 bulan". */
export function humanDays(days: number): string {
  if (days <= 0) return 'hari ini'
  if (days < 14) return `${days} hari`
  if (days < 60) return `${Math.round(days / 7)} minggu`
  const months = Math.round(days / 30.44)
  if (months < 12) return `${months} bulan`
  const y = Math.floor(months / 12)
  const r = months % 12
  return r ? `${y} tahun ${r} bulan` : `${y} tahun`
}
