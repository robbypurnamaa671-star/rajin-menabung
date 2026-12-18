import { useMemo, useState } from 'react'
import { Card, Chip, Input, Label, MoneyInput, Page, Section } from '../components/ui'
import { addMonths, diffDays, fmtDate, humanDays, todayISO } from '../lib/date'
import { requiredFor, simulate, type SimPlan } from '../lib/finance'
import { rp } from '../lib/money'
import { useData } from '../lib/store'

export default function Simulator() {
  const data = useData()
  const today = todayISO()
  const [target, setTarget] = useState<number | null>(5_000_000)
  const [current, setCurrent] = useState<number | null>(null)
  const [daily, setDaily] = useState<number | null>(null)
  const [weekly, setWeekly] = useState<number | null>(250_000)
  const [monthly, setMonthly] = useState<number | null>(null)
  const [byDate, setByDate] = useState(addMonths(today, 6))

  const t = target ?? 0
  const c = current ?? 0
  const plan: SimPlan = { daily: daily ?? 0, weekly: weekly ?? 0, monthly: monthly ?? 0 }
  const result = useMemo(() => simulate(t, c, plan, today), [t, c, plan.daily, plan.weekly, plan.monthly, today]) // eslint-disable-line
  const need = requiredFor(t, c, byDate >= today ? byDate : today, today)
  const hasPlan = plan.daily + plan.weekly + plan.monthly > 0

  // what-if scenarios around the user's own plan (or a sensible default)
  const scenarios = useMemo(() => {
    const base = hasPlan ? plan : { daily: 0, weekly: 100_000, monthly: 0 }
    return [0.5, 1, 1.5, 2].map((f) => {
      const p = { daily: Math.round(base.daily * f), weekly: Math.round(base.weekly * f), monthly: Math.round(base.monthly * f) }
      return { f, p, r: simulate(t, c, p, today) }
    })
  }, [t, c, hasPlan, plan.daily, plan.weekly, plan.monthly, today]) // eslint-disable-line

  const describe = (p: SimPlan) =>
    [p.daily && `${rp(p.daily)}/hari`, p.weekly && `${rp(p.weekly)}/minggu`, p.monthly && `${rp(p.monthly)}/bulan`].filter(Boolean).join(' + ')

  return (
    <Page title="Simulasi Menabung" subtitle="Hitung di perangkatmu, tanpa internet" back>
      {data.goals.some((g) => g.status === 'active') && (
        <div className="mb-4">
          <div className="mb-2 text-sm font-medium">Isi dari target</div>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {data.goals.filter((g) => g.status === 'active').map((g) => (
              <Chip
                key={g.id}
                onClick={() => {
                  setTarget(g.target)
                  setCurrent(data.transactions.reduce((a, x) => a + (x.goalId === g.id ? (x.type === 'deposit' ? x.amount : -x.amount) : 0), 0) || null)
                  if (g.dueDate && g.dueDate >= today) setByDate(g.dueDate)
                }}
              >
                {g.icon} {g.name}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <Card className="mb-4">
        <Label label="Target nominal">
          <MoneyInput value={target} onChange={setTarget} />
        </Label>
        <Label label="Tabungan saat ini">
          <MoneyInput value={current} onChange={setCurrent} />
        </Label>
        <p className="mb-2 text-sm font-medium">Kemampuan menabung (isi salah satu atau gabungan)</p>
        {(
          [
            ['Per hari', daily, setDaily],
            ['Per minggu', weekly, setWeekly],
            ['Per bulan', monthly, setMonthly],
          ] as const
        ).map(([l, v, set]) => (
          <label key={l} className="mb-2 grid grid-cols-[88px_1fr] items-center gap-2">
            <span className="text-sm text-muted">{l}</span>
            <MoneyInput value={v} onChange={set} />
          </label>
        ))}
      </Card>

      <Section title="Hasil">
        <Card className="hero !border-0 text-white">
          {t <= 0 ? (
            <p>Isi target nominal dulu.</p>
          ) : c >= t ? (
            <p className="text-lg font-semibold">Tabunganmu sudah cukup untuk target ini 🎉</p>
          ) : !hasPlan ? (
            <p>Isi berapa yang mampu kamu tabung per hari, minggu, atau bulan.</p>
          ) : result.reachable ? (
            <>
              <div className="text-sm text-white/85">Dengan menabung {describe(plan)}</div>
              <div className="mt-1 text-3xl font-extrabold">{headline(plan, result.deposits, result.days)}</div>
              <div className="mt-1 text-sm text-white/90">
                Perkiraan tercapai: <b>{fmtDate(result.date!)}</b> · {`${result.deposits}× setoran`}, total {rp(result.totalSaved)}
              </div>
              <div className="mt-1 text-xs text-white/75">Kekurangan {rp(t - c)}. Setoran pertama dihitung mulai hari ini.</div>
            </>
          ) : (
            <p>Dengan nominal ini butuh lebih dari 50 tahun. Coba naikkan sedikit atau turunkan target.</p>
          )}
        </Card>
      </Section>

      {t > c && (
        <Section title="Bandingkan skenario">
          <Card className="!p-0">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="px-3 py-2 font-medium">Menabung</th>
                  <th className="px-3 py-2 text-right font-medium">Waktu</th>
                  <th className="px-3 py-2 text-right font-medium">Tercapai</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map(({ f, p, r }) => (
                  <tr key={f} className={f === 1 && hasPlan ? 'border-t border-line bg-accent-soft font-semibold' : 'border-t border-line'}>
                    <td className="px-3 py-2">{describe(p)}</td>
                    <td className="px-3 py-2 text-right">{r.reachable ? headline(p, r.deposits, r.days).replace(/ \(.*\)/, '') : '> 50 thn'}</td>
                    <td className="px-3 py-2 text-right text-xs">{r.date ? fmtDate(r.date, { short: true }) : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </Section>
      )}

      {t > c && (
        <Section title="Ingin tercapai pada tanggal tertentu?">
          <Card>
            <Label label="Tanggal tujuan">
              <Input type="date" value={byDate} min={today} onChange={(e) => e.target.value && setByDate(e.target.value)} />
            </Label>
            <p className="mb-3 text-sm text-muted">
              Untuk mengumpulkan {rp(need.need)} dalam {need.days} hari ({humanDays(Math.max(0, diffDays(today, byDate)))}), sisihkan sekitar:
            </p>
            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ['per hari', need.perDay],
                ['per minggu', need.perWeek],
                ['per bulan', need.perMonth],
              ].map(([l, v]) => (
                <div key={l as string} className="rounded-xl bg-surface-2 px-1 py-2.5">
                  <div className="text-[15px] font-bold tabular-nums">{rp(v as number)}</div>
                  <div className="text-xs text-muted">{l}</div>
                </div>
              ))}
            </div>
          </Card>
        </Section>
      )}
      <p className="text-xs text-muted">Simulasi tidak memperhitungkan bunga, inflasi, atau biaya. Ini alat perencanaan, bukan saran investasi.</p>
    </Page>
  )
}

/** "20 minggu (± 5 bulan)" for a single weekly plan, otherwise a rough duration. */
function headline(p: SimPlan, deposits: number, days: number) {
  const kinds = [p.daily, p.weekly, p.monthly].filter((x) => x > 0).length
  if (kinds === 1 && p.weekly) return `${deposits} minggu${deposits >= 9 ? ` (± ${humanDays(days + 7)})` : ''}`
  if (kinds === 1 && p.monthly) return `${deposits} bulan`
  if (kinds === 1 && p.daily) return `${deposits} hari${deposits >= 14 ? ` (± ${humanDays(deposits)})` : ''}`
  return days === 0 ? 'Hari ini' : humanDays(days + 1)
}
