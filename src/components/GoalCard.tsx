import { CalendarClock, PauseCircle, CheckCircle2 } from 'lucide-react'
import { useNavigate } from 'react-router'
import { fmtDate } from '../lib/date'
import type { GoalSummary } from '../lib/finance'
import { rp } from '../lib/money'
import { Badge, Card, GoalIcon, ProgressBar } from './ui'

export function GoalCard({ s }: { s: GoalSummary }) {
  const nav = useNavigate()
  const g = s.goal
  return (
    <Card onClick={() => nav(`/target/${g.id}`)} className="!p-3.5">
      <div className="flex items-center gap-3">
        <GoalIcon icon={g.icon} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{g.name}</span>
            {g.status === 'paused' && <Badge><PauseCircle size={12} /> Dijeda</Badge>}
            {g.status === 'done' && <Badge tone="accent"><CheckCircle2 size={12} /> Selesai</Badge>}
            {g.status === 'active' && s.reached && <Badge tone="gold">Tercapai!</Badge>}
          </div>
          <div className="mt-0.5 text-sm text-muted">
            <b className="text-ink">{rp(s.saved)}</b> dari {rp(g.target)}
          </div>
        </div>
        <span className="text-lg font-bold tabular-nums text-accent-strong dark:text-accent">{s.pct}%</span>
      </div>
      <ProgressBar pct={s.pct} className="mt-3" tone={g.status === 'paused' ? 'muted' : 'accent'} />
      {g.status === 'active' && !s.reached && (
        <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted">
          <span>Kurang {rp(s.remaining)}</span>
          {g.dueDate && (
            <span className="flex items-center gap-1">
              <CalendarClock size={13} />
              {s.overdue ? 'Lewat tanggal target' : `${rp(s.perDay)}/hari sampai ${fmtDate(g.dueDate, { short: true })}`}
            </span>
          )}
        </div>
      )}
    </Card>
  )
}
