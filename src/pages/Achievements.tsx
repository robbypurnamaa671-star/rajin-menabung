import { Card, Page, ProgressBar } from '../components/ui'
import { ACHIEVEMENTS } from '../lib/achievements'
import { fmtDate, toISO } from '../lib/date'
import { percent, rpShort } from '../lib/money'
import { useData } from '../lib/store'
import { cx } from '../lib/util'

export default function Achievements() {
  const data = useData()
  const earned = ACHIEVEMENTS.filter((a) => data.achievements[a.id]).length
  return (
    <Page title="Pencapaian" subtitle={`${earned} dari ${ACHIEVEMENTS.length} terbuka`} back>
      <p className="mb-4 text-sm text-muted">Pencapaian merayakan apa yang sudah kamu lakukan. Tidak ada yang hilang kalau kamu sempat berhenti menabung.</p>
      <div className="grid grid-cols-2 gap-2.5">
        {ACHIEVEMENTS.map((a) => {
          const at = data.achievements[a.id]
          const [cur, need] = a.progress(data)
          const money = need >= 100_000
          return (
            <Card key={a.id} className={cx('flex flex-col items-center !p-3.5 text-center', at ? 'border-gold/50 bg-gold/5' : '')}>
              <span className={cx('flex h-14 w-14 items-center justify-center rounded-full text-3xl', at ? 'bg-gold/20' : 'bg-surface-2 grayscale opacity-60')}>{a.icon}</span>
              <div className="mt-2 text-sm font-semibold leading-tight">{a.title}</div>
              <p className="mt-1 text-xs text-muted">{a.description}</p>
              {at ? (
                <div className="mt-2 text-xs font-medium text-gold">Diraih {fmtDate(toISO(new Date(at)), { short: true })}</div>
              ) : (
                <div className="mt-2 w-full">
                  <ProgressBar pct={percent(cur, need)} thin />
                  <div className="mt-1 text-[11px] text-muted">{money ? `${rpShort(cur)} / ${rpShort(need)}` : `${cur} / ${need}`}</div>
                </div>
              )}
            </Card>
          )
        })}
      </div>
    </Page>
  )
}
