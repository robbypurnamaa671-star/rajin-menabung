// Built-in saving challenges. Progress is derived from the deposits tagged with the
// challenge, so a skipped day never resets anything: slots can be ticked in any order
// and the end date is a guide, not a deadline.
import { diffDays, todayISO } from './date'
import { percent } from './money'
import type { Challenge, Transaction } from './types'

export interface ChallengeTemplate {
  id: string
  name: string
  short: string
  description: string
  mode: 'slots' | 'free'
  icon: string
  /** What the user can tweak when starting. */
  param: 'step' | 'daily' | 'weekly-base' | 'target' | 'random' | 'custom'
  defaultAmount: number
  defaultDays: number
  dayOptions?: number[]
}

export const TEMPLATES: ChallengeTemplate[] = [
  {
    id: 'h30',
    name: 'Tantangan Menabung 30 Hari',
    short: '30 Hari',
    description: 'Nominal naik pelan-pelan: hari ke-1 Rp1.000, hari ke-2 Rp2.000, dan seterusnya. Kerjakan kotak mana saja sesuai kemampuanmu hari itu.',
    mode: 'slots',
    icon: '📅',
    param: 'step',
    defaultAmount: 1_000,
    defaultDays: 30,
  },
  {
    id: 'w52',
    name: 'Tantangan Menabung 52 Minggu',
    short: '52 Minggu',
    description: 'Minggu ke-1 menabung 1× nominal dasar, minggu ke-2 2×, sampai minggu ke-52. Boleh mulai dari nominal besar saat sedang longgar.',
    mode: 'slots',
    icon: '🗓️',
    param: 'weekly-base',
    defaultAmount: 10_000,
    defaultDays: 364,
  },
  {
    id: 'd10',
    name: 'Tantangan Rp10.000 per Hari',
    short: 'Rp10.000/hari',
    description: 'Sisihkan Rp10.000 setiap hari. Lewat satu hari? Tidak apa-apa, lanjutkan saja besok.',
    mode: 'slots',
    icon: '🪙',
    param: 'daily',
    defaultAmount: 10_000,
    defaultDays: 30,
    dayOptions: [30, 60, 100, 365],
  },
  {
    id: 'd20',
    name: 'Tantangan Rp20.000 per Hari',
    short: 'Rp20.000/hari',
    description: 'Sisihkan Rp20.000 setiap hari selama periode yang kamu pilih.',
    mode: 'slots',
    icon: '💵',
    param: 'daily',
    defaultAmount: 20_000,
    defaultDays: 30,
    dayOptions: [30, 60, 100, 365],
  },
  {
    id: 'd50',
    name: 'Tantangan Rp50.000 per Hari',
    short: 'Rp50.000/hari',
    description: 'Untuk yang ingin lebih cepat: Rp50.000 setiap hari selama periode pilihanmu.',
    mode: 'slots',
    icon: '💰',
    param: 'daily',
    defaultAmount: 50_000,
    defaultDays: 30,
    dayOptions: [30, 60, 100, 365],
  },
  {
    id: 't1jt',
    name: 'Tantangan Menabung Rp1 Juta',
    short: 'Rp1 Juta',
    description: 'Kumpulkan Rp1.000.000 dengan nominal bebas. Setor kapan saja, berapa saja.',
    mode: 'free',
    icon: '🎯',
    param: 'target',
    defaultAmount: 1_000_000,
    defaultDays: 100,
    dayOptions: [30, 60, 100, 180],
  },
  {
    id: 't5jt',
    name: 'Tantangan Menabung Rp5 Juta',
    short: 'Rp5 Juta',
    description: 'Kumpulkan Rp5.000.000 dengan nominal bebas sesuai kemampuanmu.',
    mode: 'free',
    icon: '🏅',
    param: 'target',
    defaultAmount: 5_000_000,
    defaultDays: 180,
    dayOptions: [90, 180, 270, 365],
  },
  {
    id: 't10jt',
    name: 'Tantangan Menabung Rp10 Juta',
    short: 'Rp10 Juta',
    description: 'Target besar untuk satu tahun. Setoran bebas, yang penting rutin.',
    mode: 'free',
    icon: '🏆',
    param: 'target',
    defaultAmount: 10_000_000,
    defaultDays: 365,
    dayOptions: [180, 365, 540, 730],
  },
  {
    id: 'acak',
    name: 'Tantangan Nominal Acak',
    short: 'Nominal Acak',
    description: 'Kotak-kotak berisi nominal acak dari Rp5.000 sampai Rp50.000. Pilih kotak mana saja yang sanggup kamu isi hari ini.',
    mode: 'slots',
    icon: '🎲',
    param: 'random',
    defaultAmount: 0,
    defaultDays: 30,
    dayOptions: [20, 30, 50, 100],
  },
  {
    id: 'bebas',
    name: 'Tantangan Menabung Sesuai Kemampuan',
    short: 'Sesuai Kemampuan',
    description: 'Tentukan sendiri target dan lamanya. Setor nominal berapa pun, kapan pun.',
    mode: 'free',
    icon: '🌱',
    param: 'custom',
    defaultAmount: 500_000,
    defaultDays: 60,
  },
]

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id)

const RANDOM_AMOUNTS = [5_000, 10_000, 15_000, 20_000, 25_000, 50_000]

/** Deterministic shuffle so tests are stable when a seed is given. */
export function randomSlots(count: number, seed = Date.now()): number[] {
  let x = seed % 2147483647 || 1
  const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647
  return Array.from({ length: count }, () => RANDOM_AMOUNTS[Math.floor(rnd() * RANDOM_AMOUNTS.length)])
}

/** Build the slot list and target for a template with the user's chosen amount and days. */
export function buildPlan(t: ChallengeTemplate, amount: number, days: number, seed?: number): { slots: number[]; target: number; durationDays: number } {
  let slots: number[] = []
  let durationDays = days
  switch (t.param) {
    case 'step':
      slots = Array.from({ length: days }, (_, i) => amount * (i + 1))
      break
    case 'weekly-base':
      slots = Array.from({ length: 52 }, (_, i) => amount * (i + 1))
      durationDays = 364
      break
    case 'daily':
      slots = Array.from({ length: days }, () => amount)
      break
    case 'random':
      slots = randomSlots(days, seed)
      break
    case 'target':
    case 'custom':
      return { slots: [], target: amount, durationDays }
  }
  return { slots, target: slots.reduce((a, b) => a + b, 0), durationDays }
}

export interface ChallengeProgress {
  saved: number
  pct: number
  doneSlots: Set<number>
  slotTx: Map<number, Transaction>
  dayNumber: number // 1-based day since start
  daysLeft: number // 0 when past the guide end date
  reached: boolean
  suggestedPerDay: number
}

export function challengeProgress(c: Challenge, txs: Transaction[], today = todayISO()): ChallengeProgress {
  let saved = 0
  const doneSlots = new Set<number>()
  const slotTx = new Map<number, Transaction>()
  for (const t of txs) {
    if (t.challengeId !== c.id || t.type !== 'deposit') continue
    saved += t.amount
    if (c.mode === 'slots' && typeof t.slot === 'number' && t.slot >= 0 && t.slot < c.slots.length && !doneSlots.has(t.slot)) {
      doneSlots.add(t.slot)
      slotTx.set(t.slot, t)
    }
  }
  const dayNumber = Math.max(1, diffDays(c.startDate, today) + 1)
  const daysLeft = Math.max(0, c.durationDays - dayNumber + 1)
  const remaining = Math.max(0, c.target - saved)
  const reached = c.mode === 'slots' ? doneSlots.size >= c.slots.length && c.slots.length > 0 : saved >= c.target
  return {
    saved,
    pct: c.mode === 'slots' ? percent(doneSlots.size, c.slots.length) : percent(saved, c.target),
    doneSlots,
    slotTx,
    dayNumber,
    daysLeft,
    reached,
    suggestedPerDay: remaining > 0 ? Math.ceil(remaining / Math.max(1, daysLeft)) : 0,
  }
}
