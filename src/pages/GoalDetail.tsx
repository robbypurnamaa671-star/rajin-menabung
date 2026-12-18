import { ArrowDownCircle, ArrowUpCircle, CheckCircle2, MoreVertical, Pause, Pencil, Play, RotateCcw, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { TxRow } from '../components/TxRow'
import { ActionSheet, Badge, Button, Card, confirmDialog, GoalIcon, IconButton, Page, ProgressBar, Section, Stat } from '../components/ui'
import { diffDays, fmtDate, humanDays, toISO, todayISO } from '../lib/date'
import { categoryLabel } from '../lib/defaults'
import { forecastDate, newestFirst, summarizeGoal, totals } from '../lib/finance'
import { rp } from '../lib/money'
import { openTx } from '../lib/sheets'
import { deleteGoal, getGoal, setGoalStatus, useData } from '../lib/store'
import { toast } from '../lib/toast'

export default function GoalDetail() {
  const { id } = useParams()
  const nav = useNavigate()
  const data = useData()
  const goal = getGoal(id)
  const [menu, setMenu] = useState(false)
  const history = useMemo(() => data.transactions.filter((t) => t.goalId === id).sort(newestFirst), [data.transactions, id])

  if (!goal)
    return (
      <Page title="Target" back="/target">
        <p className="text-muted">Target ini tidak ditemukan atau sudah dihapus.</p>
      </Page>
    )

  const s = summarizeGoal(goal, data.transactions)
  const t = totals(history)
  const forecast = !goal.dueDate ? forecastDate(goal, data.transactions) : null
  const challenges = data.challenges.filter((c) => c.goalId === goal.id)
  const canDeposit = goal.status === 'active'

  async function remove() {
    const ok = await confirmDialog({
      title: `Hapus "${goal!.name}"?`,
      text: `${history.length} transaksi di target ini ikut terhapus${challenges.length ? ', dan tantangan yang terhubung kehilangan setorannya' : ''}. Tindakan ini tidak bisa dibatalkan.`,
      confirm: 'Hapus target',
      danger: true,
    })
    if (!ok) return
    deleteGoal(goal!.id)
    toast('Target dihapus')
    nav('/target', { replace: true })
  }

  const actions = [
    { label: 'Ubah target', icon: <Pencil size={20} />, onClick: () => nav(`/target/${goal.id}/ubah`) },
    goal.status === 'done'
      ? { label: 'Aktifkan kembali', icon: <RotateCcw size={20} />, onClick: () => { setGoalStatus(goal.id, 'active'); toast('Target aktif kembali') } }
      : { label: 'Tandai selesai', icon: <CheckCircle2 size={20} />, onClick: () => { setGoalStatus(goal.id, 'done'); toast('Selamat! Target ditandai selesai 🎉') } },
    ...(goal.status === 'active' ? [{ label: 'Jeda target', icon: <Pause size={20} />, onClick: () => { setGoalStatus(goal.id, 'paused'); toast('Target dijeda. Saldo tetap aman.') } }] : []),
    ...(goal.status === 'paused' ? [{ label: 'Lanjutkan target', icon: <Play size={20} />, onClick: () => { setGoalStatus(goal.id, 'active'); toast('Target dilanjutkan') } }] : []),
    { label: 'Hapus target', icon: <Trash2 size={20} />, danger: true, onClick: remove },
  ]

  return (
    <Page
      title={goal.name}
      subtitle={categoryLabel(goal.category)}
      back
      actions={
        <IconButton label="Menu target" onClick={() => setMenu(true)}>
          <MoreVertical size={22} />
        </IconButton>
      }
    >
      <Card className="mb-4">
        <div className="flex items-center gap-3">
          <GoalIcon icon={goal.icon} size={56} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {goal.status === 'active' && <Badge tone="accent">Aktif</Badge>}
              {goal.status === 'paused' && <Badge>Dijeda</Badge>}
              {goal.status === 'done' && <Badge tone="accent">Selesai {goal.completedAt ? fmtDate(toISO(new Date(goal.completedAt)), { short: true }) : ''}</Badge>}
              {s.reached && goal.status !== 'done' && <Badge tone="gold">Tercapai!</Badge>}
            </div>
            <div key={s.saved} className="anim-bump mt-1 text-2xl font-extrabold tracking-tight tabular-nums">{rp(s.saved)}</div>
            <div className="text-sm text-muted">dari {rp(goal.target)}</div>
          </div>
          <div className="text-right text-3xl font-extrabold text-accent-strong tabular-nums dark:text-accent">{s.pct}%</div>
        </div>
        <ProgressBar pct={s.pct} className="mt-4 !h-3.5" tone={goal.status === 'paused' ? 'muted' : 'accent'} />
        <div className="mt-4 flex gap-2">
          <Button variant="primary" className="flex-1" disabled={!canDeposit} icon={<ArrowDownCircle size={19} />} onClick={() => openTx({ type: 'deposit', goalId: goal.id })}>
            Tabung
          </Button>
          <Button className="flex-1" disabled={s.saved <= 0} icon={<ArrowUpCircle size={19} />} onClick={() => openTx({ type: 'withdraw', goalId: goal.id })}>
            Tarik
          </Button>
        </div>
        {goal.status === 'paused' && <p className="mt-2 text-center text-xs text-muted">Target sedang dijeda. Lanjutkan lewat menu ⋮ untuk menabung lagi.</p>}
      </Card>

      {s.reached && goal.status === 'active' && (
        <Card className="mb-4 border-gold/40 bg-gold/10 text-center">
          <div className="text-3xl">🎉</div>
          <p className="mt-1 font-semibold">Hore, targetmu tercapai!</p>
          <p className="text-sm text-muted">Tandai selesai agar tersimpan di riwayat pencapaian.</p>
          <Button variant="primary" className="mt-3" onClick={() => { setGoalStatus(goal.id, 'done'); toast('Selamat! Target ditandai selesai 🎉') }}>
            Tandai selesai
          </Button>
        </Card>
      )}

      <div className="mb-4 grid grid-cols-2 gap-2.5">
        <Stat label="Sisa yang perlu dikumpulkan" value={rp(s.remaining)} />
        <Stat label="Target" value={rp(goal.target)} sub={`Mulai ${fmtDate(goal.startDate, { short: true })}`} />
        <Stat label="Total ditabung" value={rp(t.deposited)} sub={`${t.depositCount}× setoran`} tone="in" />
        <Stat label="Total ditarik" value={rp(t.withdrawn)} sub={`${t.withdrawCount}× penarikan`} tone="out" />
      </div>

      {goal.status !== 'done' && !s.reached && (
        <Section title="Estimasi menabung">
          <Card>
            {goal.dueDate ? (
              s.overdue ? (
                <p className="text-sm">
                  Tanggal target ({fmtDate(goal.dueDate)}) sudah lewat. Tidak apa-apa. Kamu bisa{' '}
                  <button type="button" className="font-semibold text-accent-strong underline dark:text-accent" onClick={() => nav(`/target/${goal.id}/ubah`)}>
                    atur tanggal baru
                  </button>{' '}
                  yang lebih nyaman.
                </p>
              ) : (
                <>
                  <p className="mb-3 text-sm text-muted">
                    Agar tercapai pada <b className="text-ink">{fmtDate(goal.dueDate)}</b> ({s.daysLeft} hari lagi), sisihkan kira-kira:
                  </p>
                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      ['per hari', s.perDay],
                      ['per minggu', s.perWeek],
                      ['per bulan', s.perMonth],
                    ].map(([l, v]) => (
                      <div key={l as string} className="rounded-xl bg-surface-2 px-1 py-2.5">
                        <div className="text-[15px] font-bold tabular-nums">{rp(v as number)}</div>
                        <div className="text-xs text-muted">{l}</div>
                      </div>
                    ))}
                  </div>
                </>
              )
            ) : (
              <p className="text-sm">
                {forecast ? (
                  <>
                    Dengan kecepatan menabungmu sejauh ini, target ini bisa tercapai sekitar <b>{fmtDate(forecast)}</b> ({humanDays(diffDays(todayISO(), forecast))} lagi).{' '}
                  </>
                ) : (
                  'Belum ada tanggal target. '
                )}
                <button type="button" className="font-semibold text-accent-strong underline dark:text-accent" onClick={() => nav(`/target/${goal.id}/ubah`)}>
                  Tambahkan tanggal selesai
                </button>{' '}
                untuk melihat berapa yang perlu disisihkan per hari, minggu, atau bulan.
              </p>
            )}
          </Card>
        </Section>
      )}

      {challenges.length > 0 && (
        <Section title="Tantangan terhubung">
          <div className="flex flex-col gap-2">
            {challenges.map((c) => (
              <Card key={c.id} onClick={() => nav(`/tantangan/${c.id}`)} className="!py-3">
                <span className="font-medium">{c.name}</span>
              </Card>
            ))}
          </div>
        </Section>
      )}

      {goal.note && (
        <Section title="Catatan">
          <Card><p className="whitespace-pre-wrap text-[15px]">{goal.note}</p></Card>
        </Section>
      )}

      <Section title={`Riwayat (${history.length})`}>
        {history.length ? (
          <Card className="!px-3 !py-1 divide-y divide-line">
            {history.map((tx) => (
              <TxRow key={tx.id} tx={tx} showGoal={false} />
            ))}
          </Card>
        ) : (
          <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Belum ada aktivitas. Setoran pertamamu akan tercatat di sini.</p>
        )}
      </Section>

      <ActionSheet open={menu} onClose={() => setMenu(false)} title={goal.name} actions={actions} />
    </Page>
  )
}
