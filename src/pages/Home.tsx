import { ArrowDownCircle, ArrowUpCircle, Calculator, Eye, EyeOff, ListChecks, Plus, Settings, Sparkles, Trophy } from 'lucide-react'
import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { GoalCard } from '../components/GoalCard'
import { TxRow } from '../components/TxRow'
import { Button, Card, IconButton, Page, Section, Stat } from '../components/ui'
import { ACHIEVEMENTS } from '../lib/achievements'
import { addMonths, diffDays, fmtMonth, monthKey, todayISO } from '../lib/date'
import { MOTIVATION } from '../lib/defaults'
import { newestFirst, overview, savingDays } from '../lib/finance'
import { rp } from '../lib/money'
import { openTx } from '../lib/sheets'
import { setPrefs, useData } from '../lib/store'

export default function Home() {
  const data = useData()
  const nav = useNavigate()
  const today = todayISO()
  const o = useMemo(() => overview(data, today), [data, today])
  const hide = data.prefs.hideAmounts
  const goalsById = useMemo(() => new Map(data.goals.map((g) => [g.id, g])), [data.goals])
  const recent = useMemo(() => [...data.transactions].sort(newestFirst).slice(0, 5), [data.transactions])

  const thisMonth = monthKey(today)
  const lastMonth = monthKey(addMonths(today.slice(0, 7) + '-01', -1))
  const month = useMemo(() => {
    let cur = 0
    let prev = 0
    for (const t of data.transactions) {
      if (t.type !== 'deposit') continue
      const k = monthKey(t.date)
      if (k === thisMonth) cur += t.amount
      else if (k === lastMonth) prev += t.amount
    }
    const days = [...savingDays(data.transactions)].filter((d) => monthKey(d) === thisMonth).length
    return { cur, prev, days }
  }, [data.transactions, thisMonth, lastMonth])

  const best = o.summaries.filter((s) => s.goal.status === 'active').sort((a, b) => b.pct - a.pct || a.remaining - b.remaining)[0]
  const quote = MOTIVATION[Math.abs(diffDays('2026-01-01', today)) % MOTIVATION.length]
  const earned = Object.keys(data.achievements).length
  const money = (n: number) => (hide ? 'Rp•••••' : rp(n))

  return (
    <Page
      title="Rajin Menabung"
      subtitle={greeting()}
      actions={
        <>
          <IconButton label="Pencapaian" onClick={() => nav('/pencapaian')}>
            <Trophy size={21} />
          </IconButton>
          <IconButton label="Pengaturan" onClick={() => nav('/pengaturan')}>
            <Settings size={21} />
          </IconButton>
        </>
      }
    >
      <div className="hero mb-4 rounded-3xl p-5 text-white shadow-lg shadow-accent/20">
        <div className="flex items-center justify-between">
          <span className="text-sm text-white/85">Total tabungan</span>
          <button type="button" aria-label={hide ? 'Tampilkan nominal' : 'Sembunyikan nominal'} onClick={() => setPrefs({ hideAmounts: !hide })} className="-m-2 p-2 text-white/85">
            {hide ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <div key={o.balance} className="anim-bump mt-1 text-[34px] font-extrabold leading-tight tracking-tight tabular-nums">{money(o.balance)}</div>
        <div className="mt-1 text-sm text-white/85">
          {o.activeCount ? `${o.activeCount} target aktif` : 'Belum ada target aktif'}
          {month.cur > 0 && ` · +${hide ? '•••' : rp(month.cur)} bulan ini`}
        </div>
        <div className="mt-4 flex gap-2">
          <button type="button" onClick={() => openTx({ type: 'deposit' })} className="flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-white font-semibold text-accent-strong active:scale-[0.98]">
            <ArrowDownCircle size={20} /> Tambah tabungan
          </button>
          <button type="button" onClick={() => openTx({ type: 'withdraw' })} className="flex h-12 items-center justify-center gap-2 rounded-2xl bg-white/15 px-4 font-semibold text-white active:scale-[0.98]">
            <ArrowUpCircle size={20} /> Tarik
          </button>
        </div>
      </div>

      {!data.goals.length ? (
        <Card className="mb-5 text-center">
          <div className="text-4xl">🌱</div>
          <p className="mt-2 font-semibold">Mulai dari satu tujuan</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">Buat target pertamamu, lalu sisihkan uang sesuai kemampuan. Rp5.000 pun sudah langkah yang berarti.</p>
          <Button variant="primary" className="mt-4" icon={<Plus size={18} />} onClick={() => nav('/target/baru')}>
            Buat target pertama
          </Button>
        </Card>
      ) : (
        <>
          <div className="mb-4 grid grid-cols-2 gap-2.5">
            <Stat label="Target aktif" value={o.activeCount} sub={o.doneCount ? `${o.doneCount} sudah selesai` : 'Semangat!'} />
            <Stat label="Total ditabung" value={money(o.deposited)} sub={`${o.depositCount}× menabung`} tone="in" />
            <Stat label="Total penarikan" value={money(o.withdrawn)} sub={`${o.withdrawCount}× penarikan`} tone="out" />
            <Stat label={`Menabung ${fmtMonth(thisMonth, true).split(' ')[0]}`} value={money(month.cur)} sub={`${month.days} hari aktif`} />
          </div>
        </>
      )}

      <div className="mb-5 grid grid-cols-4 gap-2">
        {[
          { label: 'Buat target', icon: <Plus size={20} />, to: '/target/baru' },
          { label: 'Semua target', icon: <ListChecks size={20} />, to: '/target' },
          { label: 'Simulasi', icon: <Calculator size={20} />, to: '/simulasi' },
          { label: 'Pencapaian', icon: <Trophy size={20} />, to: '/pencapaian' },
        ].map((a) => (
          <Link key={a.to} to={a.to} className="flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-surface px-1 py-3 text-center text-xs font-medium active:scale-95">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-accent-strong dark:text-accent">{a.icon}</span>
            {a.label}
          </Link>
        ))}
      </div>

      {best && (
        <Section title={best.reached ? 'Target tercapai' : 'Paling dekat tercapai'}>
          <GoalCard s={best} />
        </Section>
      )}

      {data.transactions.length > 0 && (
        <Section title="Ringkasan bulan ini">
          <Card>
            <p className="text-[15px] leading-relaxed">
              {month.cur > 0 ? (
                <>
                  Kamu sudah menabung <b>{rp(month.cur)}</b> di <b>{month.days} hari</b> bulan ini.{' '}
                  {month.prev > 0 && (month.cur >= month.prev ? 'Sudah melewati bulan lalu. Keren! 🎉' : `Bulan lalu ${rp(month.prev)}.`)}
                </>
              ) : (
                <>Belum ada tabungan bulan ini. Tidak apa-apa, mulai lagi kapan saja, bahkan dari Rp5.000.</>
              )}
            </p>
            <Link to="/statistik" className="mt-2 inline-block text-sm font-semibold text-accent-strong dark:text-accent">Lihat statistik →</Link>
          </Card>
        </Section>
      )}

      <Section
        title="Aktivitas terbaru"
        action={data.transactions.length > 0 ? <Link to="/kalender" className="text-sm font-medium text-accent-strong dark:text-accent">Kalender</Link> : undefined}
      >
        {recent.length ? (
          <Card className="!px-3 !py-1 divide-y divide-line">
            {recent.map((t) => (
              <TxRow key={t.id} tx={t} goal={goalsById.get(t.goalId)} />
            ))}
          </Card>
        ) : (
          <p className="rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">Catatan tabunganmu akan muncul di sini.</p>
        )}
      </Section>

      <Card className="mb-2 flex items-start gap-3 border-mint bg-accent-soft/60">
        <Sparkles size={20} className="mt-0.5 shrink-0 text-accent-strong dark:text-accent" />
        <div>
          <p className="text-[15px] font-medium leading-snug">{quote}</p>
          {earned > 0 && (
            <Link to="/pencapaian" className="mt-1 inline-block text-sm text-muted">
              {earned} dari {ACHIEVEMENTS.length} pencapaian terbuka →
            </Link>
          )}
        </div>
      </Card>
    </Page>
  )
}

function greeting() {
  const h = new Date().getHours()
  if (h < 11) return 'Selamat pagi 👋'
  if (h < 15) return 'Selamat siang 👋'
  if (h < 19) return 'Selamat sore 👋'
  return 'Selamat malam 👋'
}
