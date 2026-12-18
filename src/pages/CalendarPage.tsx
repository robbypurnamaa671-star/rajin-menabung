import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { TxRow } from '../components/TxRow'
import { Button, Card, IconButton, Page, Section, Stat } from '../components/ui'
import { addDays, addMonths, DAYS_SHORT, daysInMonth, fmtDate, fmtMonth, monthKey, todayISO, weekStart, weekday } from '../lib/date'
import { byDay, newestFirst } from '../lib/finance'
import { rp, rpShort } from '../lib/money'
import { useData } from '../lib/store'
import { cx } from '../lib/util'

const HEAD = [1, 2, 3, 4, 5, 6, 0] // Monday first

export default function CalendarPage() {
  const data = useData()
  const today = todayISO()
  const [month, setMonth] = useState(() => sessionStorage.getItem('cal-month') ?? monthKey(today))
  const [selected, setSelected] = useState(today)
  const goals = useMemo(() => new Map(data.goals.map((g) => [g.id, g])), [data.goals])
  const days = useMemo(() => byDay(data.transactions), [data.transactions])

  const go = (n: number) => {
    const m = monthKey(addMonths(month + '-01', n))
    setMonth(m)
    sessionStorage.setItem('cal-month', m)
    setSelected(m === monthKey(today) ? today : m + '-01')
  }

  const [y, m] = month.split('-').map(Number)
  const first = month + '-01'
  const lead = (weekday(first) + 6) % 7
  const count = daysInMonth(y, m)
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => addDays(first, i))]
  while (cells.length % 7) cells.push(null)

  const monthStats = useMemo(() => {
    let dep = 0, wd = 0, n = 0, active = 0, biggest = 0
    for (const [d, s] of days) {
      if (monthKey(d) !== month) continue
      dep += s.deposited
      wd += s.withdrawn
      n += s.count
      if (s.deposited > 0) active++
    }
    for (const t of data.transactions) if (monthKey(t.date) === month && t.type === 'deposit' && t.amount > biggest) biggest = t.amount
    return { dep, wd, n, active, biggest }
  }, [days, month, data.transactions])

  const wk = weekStart(selected)
  const week = useMemo(() => {
    let dep = 0, wd = 0, active = 0
    for (let i = 0; i < 7; i++) {
      const s = days.get(addDays(wk, i))
      if (!s) continue
      dep += s.deposited
      wd += s.withdrawn
      if (s.deposited > 0) active++
    }
    return { dep, wd, active }
  }, [days, wk])

  const dayTx = useMemo(() => data.transactions.filter((t) => t.date === selected).sort(newestFirst), [data.transactions, selected])
  const sel = days.get(selected)

  return (
    <Page title="Kalender Menabung" subtitle="Lihat kebiasaanmu, bukan untuk menghakimi">
      <Card className="mb-4 !p-3">
        <div className="mb-2 flex items-center justify-between">
          <IconButton label="Bulan sebelumnya" onClick={() => go(-1)}>
            <ChevronLeft size={22} />
          </IconButton>
          <div className="text-center">
            <div className="font-semibold">{fmtMonth(month)}</div>
            {month !== monthKey(today) && (
              <button type="button" className="text-xs font-medium text-accent-strong dark:text-accent" onClick={() => { setMonth(monthKey(today)); sessionStorage.removeItem('cal-month'); setSelected(today) }}>
                Kembali ke hari ini
              </button>
            )}
          </div>
          <IconButton label="Bulan berikutnya" onClick={() => go(1)}>
            <ChevronRight size={22} />
          </IconButton>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-muted">
          {HEAD.map((d) => <div key={d} className="py-1">{DAYS_SHORT[d]}</div>)}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {cells.map((d, i) => {
            if (!d) return <div key={i} />
            const s = days.get(d)
            const isSel = d === selected
            const future = d > today
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelected(d)}
                aria-label={`${fmtDate(d)}${s ? `, ditabung ${rp(s.deposited)}${s.withdrawn ? `, ditarik ${rp(s.withdrawn)}` : ''}` : ''}`}
                aria-pressed={isSel}
                className={cx(
                  'relative flex aspect-[4/5] flex-col items-center justify-start rounded-xl pt-1 text-sm transition',
                  s?.deposited ? 'bg-accent-soft' : 'bg-transparent',
                  isSel && 'ring-2 ring-accent',
                  future && 'opacity-40',
                )}
              >
                <span className={cx('flex h-6 w-6 items-center justify-center rounded-full text-[13px]', d === today && 'bg-accent font-bold text-accent-ink')}>{Number(d.slice(8))}</span>
                {s?.deposited ? <span className="mt-0.5 text-[10px] font-semibold leading-none text-accent-strong dark:text-accent">+{rpShort(s.deposited)}</span> : null}
                {s?.withdrawn ? <span className="mt-0.5 text-[10px] font-semibold leading-none text-out">−{rpShort(s.withdrawn)}</span> : null}
              </button>
            )
          })}
        </div>
        <div className="mt-3 flex items-center justify-center gap-4 text-xs text-muted">
          <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-accent-soft ring-1 ring-accent/40" /> Menabung</span>
          <span className="flex items-center gap-1.5"><span className="font-bold text-out">−</span> Penarikan</span>
        </div>
      </Card>

      <Section title={fmtDate(selected, { weekday: true })}>
        {dayTx.length ? (
          <>
            <div className="mb-2 flex gap-2 text-sm">
              {sel?.deposited ? <span className="font-semibold text-accent-strong dark:text-accent">+{rp(sel.deposited)}</span> : null}
              {sel?.withdrawn ? <span className="font-semibold text-out">−{rp(sel.withdrawn)}</span> : null}
              <span className="text-muted">· {dayTx.length} transaksi</span>
            </div>
            <Card className="!px-3 !py-1 divide-y divide-line">
              {dayTx.map((t) => <TxRow key={t.id} tx={t} goal={goals.get(t.goalId)} showDate={false} />)}
            </Card>
          </>
        ) : (
          <p className="rounded-2xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">
            {selected > today ? 'Hari ini belum tiba.' : 'Tidak ada catatan di hari ini. Istirahat juga bagian dari perjalanan.'}
          </p>
        )}
      </Section>

      <Section title={`Minggu ${fmtDate(wk, { short: true, noYear: true })} – ${fmtDate(addDays(wk, 6), { short: true, noYear: true })}`}>
        <div className="grid grid-cols-3 gap-2.5">
          <Stat label="Ditabung" value={rpShort(week.dep)} tone="in" />
          <Stat label="Ditarik" value={rpShort(week.wd)} tone="out" />
          <Stat label="Hari menabung" value={`${week.active}/7`} />
        </div>
      </Section>

      <Section title={`Ringkasan ${fmtMonth(month)}`}>
        <div className="grid grid-cols-2 gap-2.5">
          <Stat label="Total ditabung" value={rp(monthStats.dep)} tone="in" />
          <Stat label="Total ditarik" value={rp(monthStats.wd)} tone="out" />
          <Stat label="Hari menabung" value={`${monthStats.active} hari`} sub={`dari ${count} hari`} />
          <Stat label="Setoran terbesar" value={rp(monthStats.biggest)} sub={`${monthStats.n} transaksi`} />
        </div>
      </Section>
      {month !== monthKey(today) && (
        <Button className="w-full" onClick={() => { setMonth(monthKey(today)); setSelected(today) }}>Ke bulan ini</Button>
      )}
    </Page>
  )
}
