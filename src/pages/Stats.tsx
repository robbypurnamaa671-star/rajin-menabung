import { Table2, Trophy, BarChart3 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { BarChart, LineChart, MiniBar, type BarDatum } from '../components/charts'
import { Card, Chip, IconButton, Page, Section, Stat } from '../components/ui'
import { addDays, addMonths, diffDays, fmtDate, fmtMonth, MONTHS_SHORT, monthKey, todayISO } from '../lib/date'
import { byDay, inRange, monthlySeries, RANGES, rangeBounds, signed, summarizeGoal, totals, type RangeKey } from '../lib/finance'
import { percent, rp } from '../lib/money'
import { useData } from '../lib/store'

export default function Stats() {
  const data = useData()
  const nav = useNavigate()
  const today = todayISO()
  const [range, setRange] = useState<RangeKey>(() => (sessionStorage.getItem('stats-range') as RangeKey) || 'month')
  const [table, setTable] = useState(false)
  const pick = (r: RangeKey) => {
    setRange(r)
    sessionStorage.setItem('stats-range', r)
  }
  const txs = data.transactions
  const all = useMemo(() => totals(txs), [txs])
  const { from, to } = rangeBounds(range, txs, today)
  const sel = useMemo(() => totals(inRange(txs, from, to)), [txs, from, to])
  const avg = sel.depositCount ? Math.round(sel.deposited / sel.depositCount) : 0

  const thisM = monthKey(today)
  const lastM = monthKey(addMonths(thisM + '-01', -1))
  const months = useMemo(() => monthlySeries(txs, lastM, thisM), [txs, lastM, thisM])
  const [prev, cur] = months
  const change = prev.deposited > 0 ? Math.round(((cur.deposited - prev.deposited) * 100) / prev.deposited) : null

  // daily buckets for short ranges, monthly otherwise
  const daily = diffDays(from, to) <= 31
  const { bars, line } = useMemo(() => {
    if (daily) {
      const days = byDay(txs)
      let bal = 0
      for (const t of txs) if (t.date < from) bal += signed(t)
      const bars: BarDatum[] = []
      const line: { label: string; full: string; v: number }[] = []
      for (let d = from; d <= to; d = addDays(d, 1)) {
        const s = days.get(d)
        bal += (s?.deposited ?? 0) - (s?.withdrawn ?? 0)
        const lbl = String(Number(d.slice(8)))
        bars.push({ label: lbl, full: fmtDate(d, { short: true }), a: s?.deposited ?? 0, b: s?.withdrawn ?? 0 })
        line.push({ label: lbl, full: fmtDate(d, { short: true }), v: bal })
      }
      return { bars, line }
    }
    const rows = monthlySeries(txs, monthKey(from), monthKey(to))
    return {
      bars: rows.map((r) => ({ label: MONTHS_SHORT[Number(r.key.slice(5)) - 1], full: fmtMonth(r.key), a: r.deposited, b: r.withdrawn })),
      line: rows.map((r) => ({ label: MONTHS_SHORT[Number(r.key.slice(5)) - 1], full: fmtMonth(r.key), v: r.endBalance })),
    }
  }, [txs, from, to, daily])

  const goals = useMemo(() => data.goals.map((g) => summarizeGoal(g, txs, today)), [data.goals, txs, today])
  const reached = goals.filter((s) => s.goal.status === 'done' || s.reached).length
  const last6 = useMemo(() => monthlySeries(txs, monthKey(addMonths(thisM + '-01', -5)), thisM).reverse(), [txs, thisM])
  const maxDep = Math.max(...last6.map((r) => r.deposited), 1)

  return (
    <Page
      title="Statistik"
      subtitle="Dihitung dari catatanmu sendiri"
      actions={
        <IconButton label="Pencapaian" onClick={() => nav('/pencapaian')}>
          <Trophy size={21} />
        </IconButton>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-2.5">
        <Stat label="Total tabungan saat ini" value={rp(all.balance)} sub={`Sepanjang waktu ditabung ${rp(all.deposited)}`} />
        <Stat label="Target tercapai" value={`${reached} target`} sub={`dari ${data.goals.length} target`} />
        <Stat label={`Ditabung ${fmtMonth(thisM, true)}`} value={rp(cur.deposited)} tone="in" sub={change === null ? (prev.deposited ? '' : 'Bulan lalu belum ada') : `${change >= 0 ? '▲' : '▼'} ${Math.abs(change)}% dari bulan lalu`} />
        <Stat label={`Ditarik ${fmtMonth(thisM, true)}`} value={rp(cur.withdrawn)} tone="out" sub={`Bulan lalu ${rp(prev.withdrawn)}`} />
      </div>

      <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4" role="tablist" aria-label="Rentang waktu">
        {RANGES.map((r) => (
          <Chip key={r.key} active={range === r.key} onClick={() => pick(r.key)}>
            {r.label}
          </Chip>
        ))}
      </div>
      <p className="-mt-2 mb-3 text-xs text-muted">
        {fmtDate(from, { short: true })} – {fmtDate(to, { short: true })}
      </p>

      <div className="mb-4 grid grid-cols-2 gap-2.5">
        <Stat label="Ditabung" value={rp(sel.deposited)} tone="in" sub={`${sel.depositCount}× menabung`} />
        <Stat label="Ditarik" value={rp(sel.withdrawn)} tone="out" sub={`${sel.withdrawCount}× penarikan`} />
        <Stat label="Rata-rata per setoran" value={rp(avg)} />
        <Stat label="Bersih" value={`${sel.balance >= 0 ? '+' : ''}${rp(sel.balance)}`} sub="Ditabung dikurangi ditarik" />
      </div>

      {txs.length === 0 ? (
        <Card className="mb-5 text-center text-sm text-muted">Grafik akan muncul setelah kamu mencatat tabungan pertama.</Card>
      ) : (
        <>
          <Section
            title={daily ? 'Aktivitas per hari' : 'Aktivitas per bulan'}
            action={
              <button type="button" onClick={() => setTable(!table)} className="flex items-center gap-1 text-xs font-medium text-accent-strong dark:text-accent">
                {table ? <BarChart3 size={14} /> : <Table2 size={14} />} {table ? 'Grafik' : 'Tabel'}
              </button>
            }
          >
            <Card className="!p-3">
              {table ? (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted">
                      <th className="py-1 font-medium">{daily ? 'Tanggal' : 'Bulan'}</th>
                      <th className="py-1 text-right font-medium">Menabung</th>
                      <th className="py-1 text-right font-medium">Penarikan</th>
                    </tr>
                  </thead>
                  <tbody className="tabular-nums">
                    {bars.filter((b) => b.a || b.b || !daily).map((b) => (
                      <tr key={b.full} className="border-t border-line">
                        <td className="py-1.5">{b.full}</td>
                        <td className="py-1.5 text-right">{rp(b.a)}</td>
                        <td className="py-1.5 text-right">{rp(b.b)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <BarChart data={bars} labelEvery={bars.length > 14 ? Math.ceil(bars.length / 8) : 1} />
              )}
            </Card>
          </Section>

          <Section title="Perkembangan saldo">
            <Card className="!p-3">
              <LineChart points={line} />
            </Card>
          </Section>

          <Section title="Perbandingan antarbulan">
            <Card>
              <div className="flex flex-col gap-3">
                {last6.map((r) => (
                  <div key={r.key}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span className={r.key === thisM ? 'font-semibold' : ''}>{fmtMonth(r.key)}</span>
                      <span className="tabular-nums">
                        {rp(r.deposited)}
                        {r.withdrawn > 0 && <span className="text-muted"> · −{rp(r.withdrawn)}</span>}
                      </span>
                    </div>
                    <MiniBar value={r.deposited} max={maxDep} />
                  </div>
                ))}
              </div>
            </Card>
          </Section>
        </>
      )}

      <Section title="Analisis target" action={<Link to="/target" className="text-sm font-medium text-accent-strong dark:text-accent">Semua</Link>}>
        {goals.length ? (
          <Card className="flex flex-col gap-3">
            {[...goals]
              .sort((a, b) => b.pct - a.pct)
              .map((s) => (
                <Link key={s.goal.id} to={`/target/${s.goal.id}`} className="block">
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <span className="truncate">{s.goal.icon} {s.goal.name}{s.goal.status === 'done' ? ' ✓' : ''}</span>
                    <span className="shrink-0 font-semibold tabular-nums">{s.pct}%</span>
                  </div>
                  <MiniBar value={s.saved} max={s.goal.target} />
                </Link>
              ))}
            <p className="text-xs text-muted">
              Rata-rata progres semua target: {percent(goals.reduce((a, s) => a + s.pct, 0), goals.length * 100)}%
            </p>
          </Card>
        ) : (
          <p className="text-sm text-muted">Belum ada target.</p>
        )}
      </Section>
    </Page>
  )
}
