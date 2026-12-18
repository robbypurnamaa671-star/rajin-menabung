import { Flag } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ChallengeStart } from '../components/ChallengeStart'
import { Badge, Card, Empty, Page, ProgressBar, Segmented, Button } from '../components/ui'
import { challengeProgress, templateById, TEMPLATES, type ChallengeTemplate } from '../lib/challenges'
import { rp, rpShort } from '../lib/money'
import { useData } from '../lib/store'
import type { Challenge } from '../lib/types'

type Tab = 'running' | 'new' | 'done'

export default function Challenges() {
  const data = useData()
  const nav = useNavigate()
  const running = data.challenges.filter((c) => c.status !== 'done')
  const done = data.challenges.filter((c) => c.status === 'done')
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('ch-tab') as Tab) || (running.length ? 'running' : 'new'))
  const pick = (t: Tab) => {
    setTab(t)
    sessionStorage.setItem('ch-tab', t)
  }
  const [starting, setStarting] = useState<ChallengeTemplate | null>(null)

  return (
    <Page title="Tantangan Menabung" subtitle="Bangun kebiasaan, bukan beban">
      <Segmented
        className="mb-4"
        value={tab}
        onChange={pick}
        options={[
          { value: 'running', label: `Berjalan ${running.length || ''}` },
          { value: 'new', label: 'Mulai baru' },
          { value: 'done', label: `Selesai ${done.length || ''}` },
        ]}
      />

      {tab === 'running' &&
        (running.length ? (
          <div className="flex flex-col gap-2.5">
            {running.map((c) => <ChallengeCard key={c.id} c={c} onClick={() => nav(`/tantangan/${c.id}`)} />)}
          </div>
        ) : (
          <Empty icon={<Flag size={36} />} title="Belum ada tantangan berjalan" text="Pilih tantangan yang cocok dengan kemampuanmu. Semua tantangan fleksibel." action={<Button variant="primary" onClick={() => pick('new')}>Lihat tantangan</Button>} />
        ))}

      {tab === 'done' &&
        (done.length ? (
          <div className="flex flex-col gap-2.5">
            {done.map((c) => <ChallengeCard key={c.id} c={c} onClick={() => nav(`/tantangan/${c.id}`)} />)}
          </div>
        ) : (
          <Empty icon={<Flag size={36} />} title="Belum ada tantangan selesai" text="Tantangan yang kamu selesaikan akan tersimpan di sini." />
        ))}

      {tab === 'new' && (
        <div className="flex flex-col gap-2.5">
          {TEMPLATES.map((t) => (
            <Card key={t.id} onClick={() => setStarting(t)} className="!p-3.5">
              <div className="flex items-start gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-2xl">{t.icon}</span>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{t.name}</div>
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted">{t.description}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <Badge tone="accent">{previewTarget(t)}</Badge>
                    <Badge>{t.param === 'weekly-base' ? '52 minggu' : t.param === 'random' ? `${t.defaultDays} kotak` : `${t.defaultDays} hari`}</Badge>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      {starting && <ChallengeStart t={starting} onClose={() => setStarting(null)} />}
    </Page>
  )
}

function previewTarget(t: ChallengeTemplate) {
  switch (t.param) {
    case 'step':
      return `±${rpShort(t.defaultAmount * 465)}`
    case 'weekly-base':
      return `${rpShort(t.defaultAmount * 1378)} (bisa diatur)`
    case 'daily':
      return `${rp(t.defaultAmount)}/hari`
    case 'target':
      return rp(t.defaultAmount)
    case 'random':
      return 'Rp5rb–50rb per kotak'
    case 'custom':
      return 'Target bebas'
  }
}

function ChallengeCard({ c, onClick }: { c: Challenge; onClick: () => void }) {
  const data = useData()
  const p = useMemo(() => challengeProgress(c, data.transactions), [c, data.transactions])
  const t = templateById(c.templateId)
  return (
    <Card onClick={onClick} className="!p-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-2xl">{t?.icon ?? '🎯'}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="truncate font-semibold">{c.name}</span>
            {c.status === 'paused' && <Badge>Dijeda</Badge>}
            {c.status === 'done' && <Badge tone="accent">Selesai</Badge>}
          </div>
          <div className="text-sm text-muted">
            {rp(p.saved)} dari {rp(c.target)}
            {c.mode === 'slots' && ` · ${p.doneSlots.size}/${c.slots.length} kotak`}
          </div>
        </div>
        <span className="font-bold text-accent-strong tabular-nums dark:text-accent">{p.pct}%</span>
      </div>
      <ProgressBar pct={p.pct} className="mt-3" tone={c.status === 'paused' ? 'muted' : 'accent'} />
      {c.status === 'active' && (
        <div className="mt-2 text-xs text-muted">
          {p.daysLeft > 0 ? `Hari ke-${p.dayNumber} dari ${c.durationDays}` : 'Periode panduan sudah lewat, lanjutkan sesuai ritmemu'}
        </div>
      )}
    </Card>
  )
}
