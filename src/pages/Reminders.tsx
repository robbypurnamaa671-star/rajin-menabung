import { BellRing, Plus, Trash2 } from 'lucide-react'
import { Button, Card, Chip, Empty, Input, Label, Page, Segmented, Toggle } from '../components/ui'
import { DAYS_SHORT } from '../lib/date'
import { defaultReminder, REMINDER_MESSAGES } from '../lib/defaults'
import { ensurePermission, remindersSupported, testReminder } from '../lib/reminders'
import { saveReminders, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Frequency, Reminder } from '../lib/types'
import { uid } from '../lib/util'

const ORDER = [1, 2, 3, 4, 5, 6, 0]

export default function Reminders() {
  const data = useData()
  const list = data.reminders
  const native = remindersSupported()

  const update = (id: string, patch: Partial<Reminder>) => saveReminders(list.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  async function add() {
    if (list.length >= 5) return toast('Maksimal 5 pengingat.', 'error')
    saveReminders([...list, defaultReminder(uid())])
    if (native && !(await ensurePermission())) toast('Izin notifikasi belum diberikan. Aktifkan di pengaturan Android.', 'error')
  }

  async function enable(r: Reminder, v: boolean) {
    update(r.id, { enabled: v })
    if (v && native && !(await ensurePermission())) toast('Izin notifikasi belum diberikan. Aktifkan di pengaturan Android.', 'error')
  }

  return (
    <Page title="Pengingat Menabung" back>
      {!native && (
        <p className="mb-4 rounded-xl bg-warn/10 px-3 py-2.5 text-sm">
          Pengingat berjalan lewat notifikasi Android saat aplikasi dipasang di HP. Di pratinjau browser, pengaturan tetap tersimpan.
        </p>
      )}
      <p className="mb-4 text-sm text-muted">Pengingat dikirim oleh HP-mu sendiri, tanpa internet dan tanpa server. Jika lewat satu hari, tidak ada yang hilang.</p>

      {list.length === 0 ? (
        <Empty icon={<BellRing size={36} />} title="Belum ada pengingat" text="Atur pengingat lembut agar tidak lupa menyisihkan uang." action={<Button variant="primary" icon={<Plus size={18} />} onClick={add}>Tambah pengingat</Button>} />
      ) : (
        <div className="flex flex-col gap-3">
          {list.map((r) => (
            <Card key={r.id}>
              <div className="flex items-center gap-3">
                <Input type="time" value={r.time} onChange={(e) => /^\d{2}:\d{2}$/.test(e.target.value) && update(r.id, { time: e.target.value })} className="!w-32 text-lg font-semibold" aria-label="Waktu pengingat" />
                <div className="flex-1" />
                <div className="w-28">
                  <Toggle checked={r.enabled} onChange={(v) => enable(r, v)} label={r.enabled ? 'Aktif' : 'Mati'} />
                </div>
              </div>
              <div className="mt-3">
                <Segmented<Frequency>
                  value={r.frequency}
                  onChange={(frequency) => update(r.id, { frequency, days: frequency === 'custom' && !r.days.length ? [1, 3, 5] : r.days })}
                  options={[
                    { value: 'daily', label: 'Setiap hari' },
                    { value: 'weekdays', label: 'Sen–Jum' },
                    { value: 'custom', label: 'Pilih hari' },
                  ]}
                />
              </div>
              {r.frequency === 'custom' && (
                <div className="mb-1 mt-3 flex justify-between gap-1" role="group" aria-label="Hari pengingat">
                  {ORDER.map((d) => {
                    const on = r.days.includes(d)
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        onClick={() => {
                          const days = on ? r.days.filter((x) => x !== d) : [...r.days, d].sort()
                          if (!days.length) return toast('Pilih minimal satu hari.', 'error')
                          update(r.id, { days })
                        }}
                        className={`h-10 flex-1 rounded-xl text-sm font-medium ${on ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted'}`}
                      >
                        {DAYS_SHORT[d]}
                      </button>
                    )
                  })}
                </div>
              )}
              <Label label="Pesan" group>
                <div className="mt-3 flex flex-col gap-1.5">
                  {REMINDER_MESSAGES.map((m) => (
                    <Chip key={m} active={r.message === m} onClick={() => update(r.id, { message: m })} className="!h-auto !justify-start !rounded-xl !py-2 text-left">
                      {m}
                    </Chip>
                  ))}
                  <Input value={r.message} maxLength={160} onChange={(e) => update(r.id, { message: e.target.value })} placeholder="Tulis pesanmu sendiri" aria-label="Pesan pengingat" />
                </div>
              </Label>
              <div className="flex gap-2">
                {native && (
                  <Button size="sm" onClick={() => testReminder(r.message).then((ok) => toast(ok ? 'Notifikasi uji muncul dalam 5 detik' : 'Izin notifikasi belum diberikan', ok ? 'ok' : 'error'))}>
                    Coba notifikasi
                  </Button>
                )}
                <div className="flex-1" />
                <Button size="sm" variant="danger" icon={<Trash2 size={16} />} onClick={() => saveReminders(list.filter((x) => x.id !== r.id))}>
                  Hapus
                </Button>
              </div>
            </Card>
          ))}
          {list.length < 5 && (
            <Button icon={<Plus size={18} />} onClick={add}>
              Tambah pengingat
            </Button>
          )}
        </div>
      )}
    </Page>
  )
}
