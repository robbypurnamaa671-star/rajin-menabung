// Rupiah formatting and parsing. Amounts are integers; nothing here uses floating point
// for money except the display-only compact form (e.g. "1,5jt").

export const MAX_AMOUNT = 999_999_999_999 // Rp999 miliar, well inside Number.MAX_SAFE_INTEGER

let space = false
/** Set from preferences: 'Rp50.000' (default) or 'Rp 50.000'. */
export function setCurrencySpace(v: boolean) {
  space = v
}

export function groupDigits(n: number): string {
  const s = String(Math.abs(Math.trunc(n)))
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
}

/** Rp50.000, -Rp250.000 */
export function rp(n: number): string {
  const v = Math.trunc(n)
  return `${v < 0 ? '-' : ''}Rp${space ? ' ' : ''}${groupDigits(v)}`
}

/** Short label for tight places such as calendar cells: 5rb, 250rb, 1,5jt, 2M. */
export function rpShort(n: number): string {
  const a = Math.abs(Math.trunc(n))
  const sign = n < 0 ? '-' : ''
  const fmt = (v: number, unit: string) => {
    const rounded = Math.floor(v * 10) / 10 // never round up past the real amount
    return sign + String(rounded).replace('.', ',') + unit
  }
  if (a >= 1_000_000_000_000) return fmt(a / 1_000_000_000_000, 'T')
  if (a >= 1_000_000_000) return fmt(a / 1_000_000_000, 'M')
  if (a >= 1_000_000) return fmt(a / 1_000_000, 'jt')
  if (a >= 1_000) return fmt(a / 1_000, 'rb')
  return sign + String(a)
}

/** Parse what the user typed ("Rp 1.500.000", "50000") into an integer, or null. */
export function parseAmount(text: string): number | null {
  const digits = String(text ?? '').replace(/\D/g, '')
  if (!digits) return null
  const n = Number(digits.replace(/^0+(?=\d)/, ''))
  if (!Number.isSafeInteger(n)) return null
  return n
}

export type AmountError = 'empty' | 'zero' | 'too-big' | null

export function amountError(n: number | null): AmountError {
  if (n === null) return 'empty'
  if (!Number.isSafeInteger(n) || n <= 0) return 'zero'
  if (n > MAX_AMOUNT) return 'too-big'
  return null
}

export const AMOUNT_ERROR_TEXT: Record<Exclude<AmountError, null>, string> = {
  empty: 'Masukkan nominal terlebih dahulu.',
  zero: 'Nominal harus lebih dari Rp0.',
  'too-big': 'Nominal terlalu besar.',
}

/** Integer percentage 0..100 (floored so 99,9% never shows as 100%). */
export function percent(part: number, whole: number): number {
  if (whole <= 0) return part > 0 ? 100 : 0
  if (part <= 0) return 0
  return Math.min(100, Math.floor((part * 100) / whole))
}

export const ceilDiv = (a: number, b: number) => (b <= 0 ? 0 : Math.ceil(a / b))
