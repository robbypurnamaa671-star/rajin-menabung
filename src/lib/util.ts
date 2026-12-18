export function uid(): string {
  const c = globalThis.crypto
  if (c && 'randomUUID' in c) return c.randomUUID().replace(/-/g, '').slice(0, 16)
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ')

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n))
