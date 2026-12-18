import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { Button, Chip, Input, Label, MoneyInput, Page, TextArea } from '../components/ui'
import { fmtDate, todayISO } from '../lib/date'
import { CATEGORIES, GOAL_IDEAS, ICONS } from '../lib/defaults'
import { requiredFor } from '../lib/finance'
import { rp, rpShort } from '../lib/money'
import { getGoal, saveGoal, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Goal } from '../lib/types'
import { cx, uid } from '../lib/util'

export default function GoalForm() {
  const { id } = useParams()
  const nav = useNavigate()
  useData()
  const existing = getGoal(id)
  const [g, setG] = useState<Goal>(
    () =>
      existing ?? {
        id: uid(),
        name: '',
        target: 0,
        startDate: todayISO(),
        category: 'lainnya',
        icon: '⭐',
        note: '',
        status: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
  )
  const [error, setError] = useState('')
  const set = (p: Partial<Goal>) => {
    setG((x) => ({ ...x, ...p }))
    setError('')
  }

  if (id && !existing) return <Page title="Target tidak ditemukan" back="/target"><p className="text-muted">Target ini sudah dihapus.</p></Page>

  const est = g.target > 0 && g.dueDate && g.dueDate >= todayISO() ? requiredFor(g.target, 0, g.dueDate) : null

  function submit() {
    const r = saveGoal(g)
    if (!r.ok) return setError(r.message)
    toast(existing ? 'Target diperbarui' : 'Target dibuat. Yuk mulai menabung!')
    if (existing) nav(-1)
    else nav(`/target/${g.id}`, { replace: true })
  }

  return (
    <Page title={existing ? 'Ubah target' : 'Target baru'} back>
      {!existing && (
        <div className="mb-5">
          <div className="mb-2 text-sm font-medium">Ide cepat</div>
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
            {GOAL_IDEAS.map((i) => (
              <Chip key={i.name} active={g.name === i.name} onClick={() => set({ name: i.name, icon: i.icon, category: i.category, target: i.target })}>
                {i.icon} {i.name} · {rpShort(i.target)}
              </Chip>
            ))}
          </div>
        </div>
      )}

      <Label label="Nama target">
        <Input value={g.name} onChange={(e) => set({ name: e.target.value })} maxLength={60} placeholder="Contoh: HP baru" />
      </Label>

      <Label label="Nominal yang ingin dicapai">
        <MoneyInput value={g.target || null} onChange={(v) => set({ target: v ?? 0 })} />
      </Label>

      <Label label="Ikon" group>
        <div className="grid grid-cols-10 gap-1">
          {ICONS.map((ic) => (
            <button
              key={ic}
              type="button"
              aria-label={`Ikon ${ic}`}
              aria-pressed={g.icon === ic}
              onClick={() => set({ icon: ic })}
              className={cx('flex aspect-square items-center justify-center rounded-xl text-xl transition active:scale-90', g.icon === ic ? 'bg-accent-soft ring-2 ring-accent' : 'bg-surface-2')}
            >
              {ic}
            </button>
          ))}
        </div>
      </Label>

      <Label label="Kategori" group>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c.id} active={g.category === c.id} onClick={() => set({ category: c.id })}>
              {c.icon} {c.label}
            </Chip>
          ))}
        </div>
      </Label>

      <div className="grid grid-cols-2 gap-3">
        <Label label="Tanggal mulai">
          <Input type="date" value={g.startDate} onChange={(e) => e.target.value && set({ startDate: e.target.value })} />
        </Label>
        <Label label="Target selesai (opsional)">
          <Input type="date" value={g.dueDate ?? ''} min={g.startDate} onChange={(e) => set({ dueDate: e.target.value || undefined })} />
        </Label>
      </div>
      {g.dueDate && (
        <button type="button" className="-mt-2 mb-3 text-sm text-muted underline" onClick={() => set({ dueDate: undefined })}>
          Hapus tanggal selesai
        </button>
      )}
      {est && (
        <div className="mb-4 rounded-xl bg-accent-soft px-3 py-2.5 text-sm">
          Untuk mencapai {rp(g.target)} pada {fmtDate(g.dueDate)}: sekitar <b>{rp(est.perDay)}/hari</b>, <b>{rp(est.perWeek)}/minggu</b>, atau <b>{rp(est.perMonth)}/bulan</b>.
        </div>
      )}

      <Label label="Catatan (opsional)">
        <TextArea value={g.note} onChange={(e) => set({ note: e.target.value })} maxLength={500} placeholder="Kenapa target ini penting buatmu?" />
      </Label>

      {error && <p role="alert" className="mb-3 rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
      <Button variant="primary" size="lg" className="w-full" onClick={submit}>
        {existing ? 'Simpan perubahan' : 'Buat target'}
      </Button>
    </Page>
  )
}
