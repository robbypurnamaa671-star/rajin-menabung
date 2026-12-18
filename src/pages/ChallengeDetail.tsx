import { Check, CheckCircle2, MoreVertical, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { TxRow } from '../components/TxRow'
import { ActionSheet, Badge, Button, Card, confirmDialog, IconButton, Page, ProgressBar, Section, Stat } from '../components/ui'
import { challengeProgress, templateById } from '../lib/challenges'
import { addDays, fmtDate, todayISO } from '../lib/date'
import { newestFirst } from '../lib/finance'
import { rp, rpShort } from '../lib/money'
import { openTx } from '../lib/sheets'
import { deleteChallenge, deleteTx, saveChallenge, saveTx, setChallengeStatus, useData } from '../lib/store'
import { toast } from '../lib/toast'
import { cx, uid } from '../lib/util'

export default function ChallengeDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const data = useData()
  const c = data.challenges.find((x) => x.id === id)
  const [menu, setMenu] = useState(false)
  const p = useMemo(() => (c ? challengeProgress(c, data.transactions) : null), [c, data.transactions])
  const deposits = useMemo(() => data.transactions.filter((t) => t.challengeId === id).sort(newestFirst), [data.transactions, id])

  if (!c || !p)
    return (
      <Page title="Tantangan" back="/tantangan">
        <p className="text-muted">Tantangan ini tidak ditemukan.</p>
      </Page>
    )

  const goal = data.goals.find((g) => g.id === c.goalId)
  const t = templateById(c.templateId)
  const active = c.status === 'active'
  const sameAmount = c.slots.length > 0 && c.slots.every((v) => v === c.slots[0])

  function tick(i: number) {
    if (!c || !goal) return
    if (!active) return toast(c.status === 'paused' ? 'Lanjutkan tantangan dulu untuk mengisi kotak.' : 'Tantangan sudah selesai.', 'error')
    const existing = p!.slotTx.get(i)
    if (existing) {
      confirmDialog({
        title: 'Kosongkan kotak ini?',
        text: `Setoran ${rp(existing.amount)} tanggal ${fmtDate(existing.date)} akan dihapus dari "${goal.name}".`,
        confirm: 'Kosongkan',
        danger: true,
      }).then((ok) => {
        if (!ok) return
        const r = deleteTx(existing.id)
        if (!r.ok) toast(r.message, 'error')
      })
      return
    }
    const now = Date.now()
    const tx = { id: uid(), goalId: goal.id, type: 'deposit' as const, amount: c.slots[i], date: todayISO(), note: `${c.name}, kotak ${i + 1}`, challengeId: c.id, slot: i, createdAt: now, updatedAt: now }
    const r = saveTx(tx)
    if (!r.ok) return toast(r.message, 'error')
    toast(`+${rp(tx.amount)} ke ${goal.name}`, 'ok', { label: 'Batal', run: () => deleteTx(tx.id) })
  }

  async function remove() {
    const ok = await confirmDialog({
      title: 'Hapus tantangan?',
      text: 'Uang yang sudah ditabung tetap ada di target, hanya catatan tantangannya yang dihapus.',
      confirm: 'Hapus',
      danger: true,
    })
    if (!ok) return
    deleteChallenge(c!.id)
    toast('Tantangan dihapus')
    nav('/tantangan', { replace: true })
  }

  const finish = () => {
    setChallengeStatus(c.id, 'done')
    toast('Tantangan selesai. Bangga sama kamu! 🏆')
  }

  const actions = [
    ...(c.status === 'active' ? [{ label: 'Jeda tantangan', icon: <Pause size={20} />, onClick: () => { setChallengeStatus(c.id, 'paused'); toast('Tantangan dijeda. Progresmu tetap tersimpan.') } }] : []),
    ...(c.status === 'paused' ? [{ label: 'Lanjutkan tantangan', icon: <Play size={20} />, onClick: () => { setChallengeStatus(c.id, 'active'); toast('Tantangan dilanjutkan') } }] : []),
    c.status === 'done'
      ? { label: 'Lanjutkan lagi', icon: <RotateCcw size={20} />, onClick: () => setChallengeStatus(c.id, 'active') }
      : { label: 'Selesaikan tantangan', icon: <CheckCircle2 size={20} />, onClick: finish },
    { label: 'Hapus tantangan', icon: <Trash2 size={20} />, danger: true, onClick: remove },
  ]

  return (
    <Page
      title={c.name}
      subtitle={`Mulai ${fmtDate(c.startDate, { short: true })}`}
      back
      actions={
        <IconButton label="Menu tantangan" onClick={() => setMenu(true)}>
          <MoreVertical size={22} />
        </IconButton>
      }
    >
      <Card className="mb-4">
        <div className="flex items-center gap-3">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-3xl">{t?.icon ?? '🎯'}</span>
          <div className="min-w-0 flex-1">
            <div className="flex gap-1.5">
              {c.status === 'active' && <Badge tone="accent">Berjalan</Badge>}
              {c.status === 'paused' && <Badge>Dijeda</Badge>}
              {c.status === 'done' && <Badge tone="accent">Selesai</Badge>}
            </div>
            <div key={p.saved} className="anim-bump mt-1 text-2xl font-extrabold tabular-nums">{rp(p.saved)}</div>
            <div className="text-sm text-muted">dari {rp(c.target)}</div>
          </div>
          <div className="text-3xl font-extrabold text-accent-strong tabular-nums dark:text-accent">{p.pct}%</div>
        </div>
        <ProgressBar pct={p.pct} className="mt-4 !h-3.5" tone={active ? 'accent' : 'muted'} />
        <p className="mt-3 text-sm text-muted">{c.description}</p>
      </Card>

      {p.reached && c.status !== 'done' && (
        <Card className="mb-4 border-gold/40 bg-gold/10 text-center">
          <div className="text-3xl">🏆</div>
          <p className="mt-1 font-semibold">Semua sudah terisi!</p>
          <Button variant="primary" className="mt-3" onClick={finish}>Tandai tantangan selesai</Button>
        </Card>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2.5">
        {c.mode === 'slots' ? (
          <Stat label="Kotak terisi" value={`${p.doneSlots.size} / ${c.slots.length}`} />
        ) : (
          <Stat label="Sisa" value={rp(Math.max(0, c.target - p.saved))} />
        )}
        <Stat
          label="Periode"
          value={p.daysLeft > 0 ? `Hari ke-${Math.min(p.dayNumber, c.durationDays)}` : 'Bebas'}
          sub={p.daysLeft > 0 ? `dari ${c.durationDays} hari · s.d. ${fmtDate(addDays(c.startDate, c.durationDays - 1), { short: true })}` : 'Panduan waktu sudah lewat'}
        />
        {c.mode === 'free' && active && p.suggestedPerDay > 0 && (
          <Stat className="col-span-2" label="Saran agar selesai tepat waktu" value={`${rp(p.suggestedPerDay)} / hari`} sub="Hanya saran. Setor berapa pun tetap dihitung." />
        )}
      </div>

      {!goal ? (
        <Card className="mb-4">
          <p className="text-sm">Target tabungan untuk tantangan ini sudah dihapus. Pilih target lain untuk melanjutkan:</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {data.goals.filter((g) => g.status === 'active').map((g) => (
              <Button key={g.id} size="sm" onClick={() => saveChallenge({ ...c, goalId: g.id })}>
                {g.icon} {g.name}
              </Button>
            ))}
            <Button size="sm" variant="primary" onClick={() => nav('/target/baru')}>Buat target baru</Button>
          </div>
        </Card>
      ) : (
        <p className="mb-4 text-sm text-muted">
          Setoran masuk ke target{' '}
          <button type="button" className="font-semibold text-accent-strong underline dark:text-accent" onClick={() => nav(`/target/${goal.id}`)}>
            {goal.icon} {goal.name}
          </button>
        </p>
      )}

      {c.mode === 'slots' && (
        <Section title={sameAmount ? `Kotak tabungan · ${rp(c.slots[0])} per kotak` : 'Kotak tabungan'}>
          <p className="mb-3 text-sm text-muted">Ketuk kotak saat kamu menyisihkan uangnya. Urutannya bebas, dan kotak yang terlewat bisa diisi kapan saja.</p>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-7">
            {c.slots.map((amt, i) => {
              const done = p.doneSlots.has(i)
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!goal}
                  onClick={() => tick(i)}
                  aria-pressed={done}
                  aria-label={`Kotak ${i + 1}, ${rp(amt)}${done ? ', sudah terisi' : ''}`}
                  className={cx(
                    'flex aspect-square flex-col items-center justify-center rounded-xl border text-center transition active:scale-90',
                    done ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface',
                    !active && !done && 'opacity-60',
                  )}
                >
                  {done ? <Check size={18} strokeWidth={3} /> : <span className="text-[10px] text-muted">{c.templateId === 'w52' ? `Mg ${i + 1}` : i + 1}</span>}
                  <span className="text-[11px] font-semibold leading-tight">{!sameAmount && !done && rpShort(amt)}</span>
                </button>
              )
            })}
          </div>
        </Section>
      )}

      {c.mode === 'free' && goal && (
        <Button variant="primary" size="lg" className="mb-5 w-full" disabled={!active} icon={<Plus size={20} />} onClick={() => openTx({ type: 'deposit', goalId: goal.id, challengeId: c.id })}>
          Setor untuk tantangan
        </Button>
      )}

      <Section title={`Setoran tantangan (${deposits.length})`}>
        {deposits.length ? (
          <Card className="!px-3 !py-1 divide-y divide-line">
            {deposits.map((tx) => (
              <TxRow key={tx.id} tx={tx} showGoal={false} />
            ))}
          </Card>
        ) : (
          <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Belum ada setoran. Mulai dari kotak mana saja.</p>
        )}
      </Section>
      <ActionSheet open={menu} onClose={() => setMenu(false)} title={c.name} actions={actions} />
    </Page>
  )
}
