// Badges that celebrate what the user did. None of them count misses, and once a
// badge is earned it stays earned (stored with the date it was first reached).
import { savingDays, totals, weekStreak } from './finance'
import type { AppData } from './types'

export interface Achievement {
  id: string
  title: string
  description: string
  icon: string
  /** Progress towards the badge: [current, needed]. */
  progress: (d: AppData) => [number, number]
}

const depositTotal = (d: AppData) => totals(d.transactions).deposited

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'goal-created', title: 'Punya Tujuan', description: 'Membuat target tabungan pertama.', icon: '🧭', progress: (d) => [Math.min(1, d.goals.length), 1] },
  { id: 'first-deposit', title: 'Tabungan Pertama', description: 'Mencatat tabungan pertama. Langkah awal yang paling penting!', icon: '🌱', progress: (d) => [Math.min(1, d.transactions.filter((t) => t.type === 'deposit').length), 1] },
  { id: 'small-start', title: 'Mulai dari Kecil', description: 'Menabung Rp5.000 atau kurang. Sedikit tetap berarti.', icon: '🪙', progress: (d) => [d.transactions.some((t) => t.type === 'deposit' && t.amount <= 5_000) ? 1 : 0, 1] },
  { id: 'days-7', title: 'Menabung 7 Hari', description: 'Menabung di 7 hari yang berbeda. Tidak harus berturut-turut.', icon: '✨', progress: (d) => [Math.min(7, savingDays(d.transactions).size), 7] },
  { id: 'deposits-10', title: '10 Kali Menabung', description: 'Mencatat 10 kali setoran.', icon: '🔟', progress: (d) => [Math.min(10, d.transactions.filter((t) => t.type === 'deposit').length), 10] },
  { id: 'weeks-4', title: 'Rutin 4 Minggu', description: 'Menabung setidaknya sekali seminggu, 4 minggu berturut-turut.', icon: '📆', progress: (d) => [Math.min(4, weekStreak(d.transactions)), 4] },
  { id: 'days-30', title: 'Konsisten 30 Hari', description: 'Menabung di 30 hari yang berbeda.', icon: '🔥', progress: (d) => [Math.min(30, savingDays(d.transactions).size), 30] },
  { id: 'three-goals', title: 'Tiga Impian', description: 'Memiliki 3 target aktif sekaligus.', icon: '🎯', progress: (d) => [Math.min(3, d.goals.filter((g) => g.status === 'active').length), 3] },
  { id: 'goal-done', title: 'Target Pertama Tercapai', description: 'Menyelesaikan satu target tabungan.', icon: '🏁', progress: (d) => [Math.min(1, d.goals.filter((g) => g.status === 'done').length), 1] },
  { id: 'challenge-done', title: 'Penakluk Tantangan', description: 'Menyelesaikan satu tantangan menabung.', icon: '🏆', progress: (d) => [Math.min(1, d.challenges.filter((c) => c.status === 'done').length), 1] },
  { id: 'total-1m', title: 'Terkumpul Rp1 Juta', description: 'Total setoran mencapai Rp1.000.000.', icon: '💰', progress: (d) => [Math.min(1_000_000, depositTotal(d)), 1_000_000] },
  { id: 'total-5m', title: 'Terkumpul Rp5 Juta', description: 'Total setoran mencapai Rp5.000.000.', icon: '💎', progress: (d) => [Math.min(5_000_000, depositTotal(d)), 5_000_000] },
  { id: 'total-10m', title: 'Terkumpul Rp10 Juta', description: 'Total setoran mencapai Rp10.000.000.', icon: '👑', progress: (d) => [Math.min(10_000_000, depositTotal(d)), 10_000_000] },
]

/** Ids of badges whose condition is met now but which are not recorded yet. */
export function newlyEarned(d: AppData): string[] {
  const out: string[] = []
  for (const a of ACHIEVEMENTS) {
    if (d.achievements[a.id]) continue
    const [cur, need] = a.progress(d)
    if (cur >= need) out.push(a.id)
  }
  return out
}
