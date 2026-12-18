// Data model. Every amount is a whole number of Rupiah (integer). Balances, progress,
// statistics and calendar activity are never stored: they are computed from the
// transactions, so editing or deleting a transaction can never leave a stale total.

export type ISODate = string // 'YYYY-MM-DD', local calendar date

export type GoalStatus = 'active' | 'paused' | 'done'

export interface Goal {
  id: string
  name: string
  target: number
  startDate: ISODate
  dueDate?: ISODate
  category: string
  icon: string // emoji
  note: string
  status: GoalStatus
  completedAt?: number
  createdAt: number
  updatedAt: number
}

export type TxType = 'deposit' | 'withdraw'

export interface Transaction {
  id: string
  goalId: string
  type: TxType
  amount: number
  date: ISODate
  note: string
  /** Set when the deposit was made through a saving challenge. */
  challengeId?: string
  /** For checklist challenges: which slot this deposit ticks. */
  slot?: number
  createdAt: number
  updatedAt: number
}

export type ChallengeStatus = 'active' | 'paused' | 'done'
export type ChallengeMode = 'slots' | 'free'

export interface Challenge {
  id: string
  templateId: string
  name: string
  description: string
  mode: ChallengeMode
  /** Checklist challenges: the amount of each slot, ticked in any order. */
  slots: number[]
  target: number
  durationDays: number
  startDate: ISODate
  goalId?: string
  status: ChallengeStatus
  completedAt?: number
  createdAt: number
  updatedAt: number
}

export type Frequency = 'daily' | 'weekdays' | 'custom'

export interface Reminder {
  id: string
  enabled: boolean
  time: string // 'HH:MM'
  frequency: Frequency
  days: number[] // 0 = Sunday … 6 = Saturday (used when frequency is 'custom')
  message: string
}

export interface Prefs {
  theme: 'system' | 'light' | 'dark'
  /** 'Rp50.000' or 'Rp 50.000' */
  currencySpace: boolean
  hideAmounts: boolean
  onboarded: boolean
  lastGoalId?: string
  lastAutoSnapshot?: ISODate
}

export interface AppData {
  version: number
  prefs: Prefs
  goals: Goal[]
  transactions: Transaction[]
  challenges: Challenge[]
  reminders: Reminder[]
  /** Achievement id -> time it was first earned. Earned badges stay earned. */
  achievements: Record<string, number>
}
