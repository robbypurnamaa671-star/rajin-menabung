import type { AppData, Prefs, Reminder } from './types'

export const DATA_VERSION = 1

export const DEFAULT_PREFS: Prefs = {
  theme: 'system',
  currencySpace: false,
  hideAmounts: false,
  onboarded: false,
}

export const REMINDER_MESSAGES = [
  'Yuk, sisihkan sedikit uang untuk tujuanmu hari ini.',
  'Sedikit demi sedikit, target tabunganmu semakin dekat.',
  'Ingat, konsistensi lebih penting daripada nominal besar.',
  'Rp5.000 hari ini tetap langkah maju. Semangat!',
]

export function defaultReminder(id: string): Reminder {
  return { id, enabled: true, time: '19:00', frequency: 'daily', days: [1, 2, 3, 4, 5], message: REMINDER_MESSAGES[0] }
}

export function createEmptyData(): AppData {
  return { version: DATA_VERSION, prefs: { ...DEFAULT_PREFS }, goals: [], transactions: [], challenges: [], reminders: [], achievements: {} }
}

export const CATEGORIES: { id: string; label: string; icon: string }[] = [
  { id: 'gadget', label: 'Gadget', icon: '📱' },
  { id: 'kendaraan', label: 'Kendaraan', icon: '🏍️' },
  { id: 'darurat', label: 'Dana darurat', icon: '🛟' },
  { id: 'liburan', label: 'Liburan', icon: '🏖️' },
  { id: 'pendidikan', label: 'Pendidikan', icon: '🎓' },
  { id: 'pernikahan', label: 'Pernikahan', icon: '💍' },
  { id: 'rumah', label: 'Rumah', icon: '🏠' },
  { id: 'usaha', label: 'Modal usaha', icon: '🏪' },
  { id: 'ibadah', label: 'Ibadah', icon: '🕌' },
  { id: 'lainnya', label: 'Lainnya', icon: '⭐' },
]

export const categoryLabel = (id: string) => CATEGORIES.find((c) => c.id === id)?.label ?? 'Lainnya'

export const ICONS = ['📱', '💻', '🏍️', '🚗', '🛟', '🏖️', '✈️', '🎓', '💍', '🏠', '🏪', '🕌', '🎁', '👶', '🩺', '🎮', '📷', '🚲', '🐐', '⭐']

/** Quick-start ideas shown when creating a goal. */
export const GOAL_IDEAS: { name: string; icon: string; category: string; target: number }[] = [
  { name: 'HP baru', icon: '📱', category: 'gadget', target: 3_000_000 },
  { name: 'Laptop', icon: '💻', category: 'gadget', target: 8_000_000 },
  { name: 'Dana darurat', icon: '🛟', category: 'darurat', target: 5_000_000 },
  { name: 'Motor', icon: '🏍️', category: 'kendaraan', target: 20_000_000 },
  { name: 'Liburan', icon: '🏖️', category: 'liburan', target: 2_500_000 },
  { name: 'Biaya pendidikan', icon: '🎓', category: 'pendidikan', target: 10_000_000 },
  { name: 'Pernikahan', icon: '💍', category: 'pernikahan', target: 50_000_000 },
  { name: 'Modal usaha', icon: '🏪', category: 'usaha', target: 5_000_000 },
  { name: 'DP rumah', icon: '🏠', category: 'rumah', target: 100_000_000 },
  { name: 'Mobil', icon: '🚗', category: 'kendaraan', target: 150_000_000 },
]

export const MOTIVATION = [
  'Menabung sedikit lebih baik daripada tidak sama sekali.',
  'Sedikit demi sedikit, lama-lama menjadi bukit.',
  'Konsistensi lebih penting daripada nominal besar.',
  'Setiap Rp5.000 yang kamu sisihkan adalah langkah menuju tujuanmu.',
  'Lewat sehari bukan masalah. Yang penting kamu kembali lagi.',
  'Target yang realistis lebih mudah dicapai. Kamu yang mengatur ritmenya.',
  'Uang yang ditabung hari ini adalah hadiah untuk dirimu di masa depan.',
]
