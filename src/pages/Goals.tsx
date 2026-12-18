import { Calculator, Plus, Target } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { GoalCard } from '../components/GoalCard'
import { Button, Empty, IconButton, Page, Segmented, Stat } from '../components/ui'
import { summarizeGoal } from '../lib/finance'
import { rp } from '../lib/money'
import { useData } from '../lib/store'
import type { GoalStatus } from '../lib/types'

type Tab = GoalStatus | 'all'

export default function Goals() {
  const data = useData()
  const nav = useNavigate()
  const [tab, setTab] = useState<Tab>(() => (sessionStorage.getItem('goals-tab') as Tab) || 'active')
  const pick = (t: Tab) => {
    setTab(t)
    sessionStorage.setItem('goals-tab', t)
  }
  const all = useMemo(() => data.goals.map((g) => summarizeGoal(g, data.transactions)), [data])
  const counts = { active: 0, paused: 0, done: 0 }
  for (const s of all) counts[s.goal.status]++
  const list = all
    .filter((s) => tab === 'all' || s.goal.status === tab)
    .sort((a, b) => (tab === 'done' ? (b.goal.completedAt ?? 0) - (a.goal.completedAt ?? 0) : b.goal.createdAt - a.goal.createdAt))
  const saved = all.filter((s) => s.goal.status !== 'done').reduce((a, s) => a + s.saved, 0)
  const target = all.filter((s) => s.goal.status !== 'done').reduce((a, s) => a + s.goal.target, 0)

  return (
    <Page
      title="Target Tabungan"
      subtitle={`${data.goals.length} target`}
      actions={
        <>
          <IconButton label="Simulasi menabung" onClick={() => nav('/simulasi')}>
            <Calculator size={21} />
          </IconButton>
          <IconButton label="Buat target baru" onClick={() => nav('/target/baru')}>
            <Plus size={22} />
          </IconButton>
        </>
      }
    >
      {data.goals.length > 0 && (
        <div className="mb-4 grid grid-cols-2 gap-2.5">
          <Stat label="Terkumpul (belum selesai)" value={rp(saved)} tone="in" />
          <Stat label="Total yang dituju" value={rp(target)} sub={target > saved ? `Kurang ${rp(target - saved)}` : undefined} />
        </div>
      )}
      <Segmented
        className="mb-4"
        value={tab}
        onChange={pick}
        options={[
          { value: 'active', label: `Aktif ${counts.active || ''}` },
          { value: 'paused', label: `Dijeda ${counts.paused || ''}` },
          { value: 'done', label: `Selesai ${counts.done || ''}` },
          { value: 'all', label: 'Semua' },
        ]}
      />
      {list.length ? (
        <div className="flex flex-col gap-2.5">
          {list.map((s) => (
            <GoalCard key={s.goal.id} s={s} />
          ))}
        </div>
      ) : (
        <Empty
          icon={<Target size={36} />}
          title={tab === 'done' ? 'Belum ada target selesai' : tab === 'paused' ? 'Tidak ada target yang dijeda' : 'Belum ada target'}
          text={tab === 'done' ? 'Target yang sudah tercapai akan tersimpan di sini sebagai kenangan.' : 'Buat target pertamamu. Pilih yang realistis dulu, nanti bisa ditambah.'}
          action={tab !== 'done' && tab !== 'paused' ? <Button variant="primary" icon={<Plus size={18} />} onClick={() => nav('/target/baru')}>Buat target</Button> : undefined}
        />
      )}
      {list.length > 0 && (
        <Button variant="primary" size="lg" className="mt-5 w-full" icon={<Plus size={20} />} onClick={() => nav('/target/baru')}>
          Buat target baru
        </Button>
      )}
    </Page>
  )
}
