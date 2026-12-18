import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { buildPlan, type ChallengeTemplate } from '../lib/challenges'
import { addDays, fmtDate, todayISO } from '../lib/date'
import { amountError, ceilDiv, rp, rpShort } from '../lib/money'
import { saveChallenge, saveGoal, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Challenge, Goal } from '../lib/types'
import { cx, uid } from '../lib/util'
import { Button, Chip, Input, Label, MoneyInput, Sheet } from './ui'

const STEP_OPTIONS = [500, 1_000, 2_000, 5_000]
const BASE_OPTIONS = [1_000, 2_000, 5_000, 10_000, 20_000]

export function ChallengeStart({ t, onClose }: { t: ChallengeTemplate; onClose: () => void }) {
  const data = useData()
  const nav = useNavigate()
  const [amount, setAmount] = useState<number | null>(t.defaultAmount || null)
  const [days, setDays] = useState(t.defaultDays)
  const [seed] = useState(() => Date.now())
  const activeGoals = data.goals.filter((g) => g.status === 'active')
  const [goalId, setGoalId] = useState<string>('new')
  const [error, setError] = useState('')

  const plan = useMemo(() => buildPlan(t, amount ?? 0, Math.max(1, days), seed), [t, amount, days, seed])
  const perDay = ceilDiv(plan.target, plan.durationDays)

  function start() {
    if (t.param !== 'random' && amountError(amount)) return setError('Isi nominal terlebih dahulu.')
    if (days < 1 || days > 3650) return setError('Durasi harus 1 sampai 3.650 hari.')
    if (plan.target <= 0) return setError('Target tantangan belum valid.')
    const today = todayISO()
    const now = Date.now()
    let gid = goalId
    if (gid === 'new') {
      const goal: Goal = {
        id: uid(),
        name: t.name.replace('Tantangan Menabung ', 'Tantangan ').slice(0, 60),
        target: plan.target,
        startDate: today,
        dueDate: addDays(today, plan.durationDays - 1),
        category: 'lainnya',
        icon: t.icon,
        note: 'Dibuat otomatis untuk tantangan menabung.',
        status: 'active',
        createdAt: now,
        updatedAt: now,
      }
      const r = saveGoal(goal)
      if (!r.ok) return setError(r.message)
      gid = goal.id
    }
    const c: Challenge = {
      id: uid(),
      templateId: t.id,
      name: t.name,
      description: t.description,
      mode: t.mode,
      slots: plan.slots,
      target: plan.target,
      durationDays: plan.durationDays,
      startDate: today,
      goalId: gid,
      status: 'active',
      createdAt: now,
      updatedAt: now,
    }
    saveChallenge(c)
    onClose()
    toast('Tantangan dimulai. Semangat! 💪')
    nav(`/tantangan/${c.id}`)
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={`${t.icon} ${t.short}`}
      footer={
        <Button variant="primary" size="lg" className="flex-1" onClick={start}>
          Mulai tantangan
        </Button>
      }
    >
      <p className="mb-4 text-sm text-muted">{t.description}</p>

      {t.param === 'step' && (
        <Label label="Kenaikan per hari" group>
          <div className="flex flex-wrap gap-2">
            {STEP_OPTIONS.map((v) => (
              <Chip key={v} active={amount === v} onClick={() => setAmount(v)}>{rp(v)}</Chip>
            ))}
          </div>
        </Label>
      )}
      {t.param === 'weekly-base' && (
        <Label label="Nominal dasar (minggu ke-1)" group>
          <div className="flex flex-wrap gap-2">
            {BASE_OPTIONS.map((v) => (
              <Chip key={v} active={amount === v} onClick={() => setAmount(v)}>{rp(v)}</Chip>
            ))}
          </div>
        </Label>
      )}
      {t.param === 'custom' && (
        <>
          <Label label="Target nominal">
            <MoneyInput value={amount} onChange={setAmount} />
          </Label>
          <Label label="Durasi (hari)">
            <Input type="number" inputMode="numeric" min={1} max={3650} value={days || ''} onChange={(e) => setDays(Math.max(0, Math.min(3650, Math.round(Number(e.target.value) || 0))))} />
          </Label>
        </>
      )}
      {t.dayOptions && (
        <Label label={t.param === 'random' ? 'Jumlah kotak' : 'Durasi'} group>
          <div className="flex flex-wrap gap-2">
            {t.dayOptions.map((d) => (
              <Chip key={d} active={days === d} onClick={() => setDays(d)}>
                {t.param === 'random' ? `${d} kotak` : `${d} hari`}
              </Chip>
            ))}
          </div>
        </Label>
      )}

      <Label label="Simpan setoran ke" group>
        <div className="flex flex-col gap-2">
          <GoalOption active={goalId === 'new'} onClick={() => setGoalId('new')} title="Buat target baru untuk tantangan ini" sub={`Target ${rp(plan.target)}`} icon={t.icon} />
          {activeGoals.map((g) => (
            <GoalOption key={g.id} active={goalId === g.id} onClick={() => setGoalId(g.id)} title={g.name} sub={`Target ${rp(g.target)}`} icon={g.icon} />
          ))}
        </div>
      </Label>

      <div className="rounded-2xl bg-accent-soft p-3.5 text-sm">
        <div className="text-xs text-muted">Ringkasan</div>
        <div className="mt-0.5 text-xl font-bold">{rp(plan.target)}</div>
        <div className="mt-1">
          {plan.slots.length > 0 ? `${plan.slots.length} kotak · ` : ''}
          {plan.durationDays} hari, sampai {fmtDate(addDays(todayISO(), plan.durationDays - 1), { short: true })} · rata-rata {rp(perDay)}/hari
        </div>
        {t.param === 'random' && (
          <div className="mt-1 text-xs text-muted">Nominal acak antara {rpShort(5_000)} dan {rpShort(50_000)}.</div>
        )}
        <div className="mt-2 text-xs text-muted">Terlewat satu hari? Tidak apa-apa. Progres tidak akan hilang, dan kotak bisa diisi kapan saja.</div>
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
    </Sheet>
  )
}

function GoalOption({ active, onClick, title, sub, icon }: { active: boolean; onClick: () => void; title: string; sub: string; icon: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx('flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition', active ? 'border-accent bg-accent-soft' : 'border-line bg-surface')}
    >
      <span className="text-xl">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted">{sub}</span>
      </span>
      <span className={cx('h-5 w-5 rounded-full border-2', active ? 'border-accent bg-accent shadow-[inset_0_0_0_3px_var(--c-surface)]' : 'border-line')} />
    </button>
  )
}
