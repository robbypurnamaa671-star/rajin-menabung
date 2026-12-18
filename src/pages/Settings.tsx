import { Bell, ChevronRight, Download, History, Info, ShieldCheck, Trash2, Upload } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Card, confirmDialog, Page, Section, Segmented, Sheet, Toggle } from '../components/ui'
import { fmtDate, toISO, todayISO } from '../lib/date'
import { reminderDays } from '../lib/reminders'
import { exportFile, readFileText } from '../lib/share'
import { clearSnapshots, deleteSnapshot, listSnapshots, saveSnapshot, type Snapshot } from '../lib/snapshots'
import { exportPayload, parseImport } from '../lib/storage'
import { deleteEverything, getData, replaceAll, setPrefs, useData } from '../lib/store'
import { toast } from '../lib/toast'
import { DAYS_SHORT } from '../lib/date'

function Row({ icon, title, sub, onClick, danger }: { icon: React.ReactNode; title: string; sub?: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 py-3 text-left active:opacity-70">
      <span className={danger ? 'text-danger' : 'text-accent-strong dark:text-accent'}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className={`block text-[15px] ${danger ? 'text-danger' : ''}`}>{title}</span>
        {sub && <span className="block text-xs text-muted">{sub}</span>}
      </span>
      <ChevronRight size={18} className="text-muted" />
    </button>
  )
}

export default function Settings() {
  const data = useData()
  const nav = useNavigate()
  const file = useRef<HTMLInputElement>(null)
  const [snapsOpen, setSnapsOpen] = useState(false)
  const p = data.prefs
  const on = data.reminders.filter((r) => r.enabled)

  async function doExport() {
    const name = `rajin-menabung-${todayISO()}.json`
    try {
      const msg = await exportFile(name, exportPayload(getData()))
      toast(msg)
    } catch {
      toast('Ekspor gagal. Coba lagi.', 'error')
    }
  }

  async function doImport(f: File) {
    try {
      const incoming = parseImport(await readFileText(f))
      const ok = await confirmDialog({
        title: 'Pulihkan dari cadangan?',
        text: `File berisi ${incoming.goals.length} target dan ${incoming.transactions.length} transaksi. Data saat ini akan diganti, tapi disimpan dulu sebagai titik pemulihan.`,
        confirm: 'Pulihkan',
      })
      if (!ok) return
      await saveSnapshot(getData(), 'manual').catch(() => {})
      replaceAll({ ...incoming, prefs: { ...incoming.prefs, onboarded: true } })
      toast('Data berhasil dipulihkan')
    } catch (e) {
      toast((e as Error).message || 'File tidak bisa dibaca.', 'error')
    }
  }

  async function wipe() {
    const ok = await confirmDialog({
      title: 'Hapus seluruh data?',
      text: 'Semua target, transaksi, tantangan, pencapaian, dan titik pemulihan akan dihapus dari perangkat ini. Sebaiknya ekspor cadangan dulu.',
      confirm: 'Lanjut',
      danger: true,
    })
    if (!ok) return
    const sure = await confirmDialog({ title: 'Yakin? Ini tidak bisa dibatalkan.', confirm: 'Hapus semuanya', danger: true })
    if (!sure) return
    await clearSnapshots().catch(() => {})
    deleteEverything()
    toast('Semua data sudah dihapus')
    nav('/', { replace: true })
  }

  return (
    <Page title="Pengaturan" back>
      <Section title="Tampilan">
        <Card>
          <div className="mb-1 text-sm font-medium">Tema</div>
          <Segmented
            value={p.theme}
            onChange={(theme) => setPrefs({ theme })}
            options={[
              { value: 'system', label: 'Ikuti sistem' },
              { value: 'light', label: 'Terang' },
              { value: 'dark', label: 'Gelap' },
            ]}
          />
        </Card>
      </Section>

      <Section title="Mata uang">
        <Card className="!py-1">
          <div className="flex items-center justify-between py-3">
            <span className="text-[15px]">Mata uang utama</span>
            <span className="font-medium">Rupiah (IDR)</span>
          </div>
          <Toggle checked={p.currencySpace} onChange={(v) => setPrefs({ currencySpace: v })} label="Spasi setelah Rp" hint={p.currencySpace ? 'Contoh: Rp 50.000' : 'Contoh: Rp50.000'} />
          <Toggle checked={p.hideAmounts} onChange={(v) => setPrefs({ hideAmounts: v })} label="Sembunyikan saldo di Beranda" hint="Berguna saat membuka aplikasi di tempat umum" />
        </Card>
      </Section>

      <Section title="Pengingat">
        <Card className="!py-0">
          <Row
            icon={<Bell size={20} />}
            title="Pengingat menabung"
            sub={on.length ? on.map((r) => `${r.time} ${reminderDays(r) ? reminderDays(r)!.map((d) => DAYS_SHORT[d]).join(', ') : 'setiap hari'}`).join(' · ') : 'Tidak aktif'}
            onClick={() => nav('/pengaturan/pengingat')}
          />
        </Card>
      </Section>

      <Section title="Data & cadangan">
        <Card className="!py-0 divide-y divide-line">
          <Row icon={<Download size={20} />} title="Ekspor data (JSON)" sub="Simpan salinan ke penyimpanan, Drive, atau kirim ke dirimu sendiri" onClick={doExport} />
          <Row icon={<Upload size={20} />} title="Impor dari cadangan JSON" sub="Pulihkan data dari file ekspor" onClick={() => file.current?.click()} />
          <Row icon={<History size={20} />} title="Cadangan lokal" sub="Titik pemulihan otomatis harian di perangkat ini" onClick={() => setSnapsOpen(true)} />
          <Row icon={<Trash2 size={20} />} title="Hapus seluruh data" danger onClick={wipe} />
        </Card>
        <input
          ref={file}
          type="file"
          accept="application/json,.json,text/plain"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) doImport(f)
          }}
        />
      </Section>

      <Card className="mb-6 flex gap-3 border-mint bg-accent-soft/60">
        <ShieldCheck size={22} className="mt-0.5 shrink-0 text-accent-strong dark:text-accent" />
        <p className="text-sm">
          Semua data hanya tersimpan di perangkat ini. Tidak ada akun, cloud, atau pelacakan. <b>Data akan hilang jika aplikasi dihapus</b> dan kamu belum mengekspor cadangan.
        </p>
      </Card>

      <Card className="!py-0">
        <Row icon={<Info size={20} />} title="Tentang aplikasi" sub="Versi 1.0.0" onClick={() => nav('/tentang')} />
      </Card>

      {snapsOpen && <Snapshots onClose={() => setSnapsOpen(false)} />}
    </Page>
  )
}

function Snapshots({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<Snapshot[] | null>(null)
  const [err, setErr] = useState('')
  const load = () => listSnapshots().then(setList, () => setErr('Cadangan lokal tidak tersedia di perangkat ini.'))
  useEffect(() => {
    load()
  }, [])

  async function restore(s: Snapshot) {
    const ok = await confirmDialog({
      title: 'Pulihkan titik ini?',
      text: `${s.goals} target dan ${s.transactions} transaksi dari ${fmtDate(toISO(new Date(s.at)))}. Data sekarang disimpan dulu sebagai titik pemulihan baru.`,
      confirm: 'Pulihkan',
    })
    if (!ok) return
    await saveSnapshot(getData(), 'manual').catch(() => {})
    replaceAll({ ...s.data, prefs: { ...s.data.prefs, onboarded: true } })
    toast('Data dipulihkan')
    onClose()
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title="Cadangan lokal"
      footer={
        <Button
          variant="primary"
          className="flex-1"
          onClick={() => saveSnapshot(getData(), 'manual').then(() => { toast('Titik pemulihan dibuat'); load() }, () => toast('Gagal membuat cadangan', 'error'))}
        >
          Buat titik pemulihan sekarang
        </Button>
      }
    >
      <p className="mb-3 text-sm text-muted">Aplikasi menyimpan salinan otomatis sekali sehari (7 terakhir). Salinan ini ikut terhapus jika aplikasi di-uninstall, jadi tetap ekspor JSON untuk cadangan di luar perangkat.</p>
      {err && <p className="text-sm text-danger">{err}</p>}
      {list?.length === 0 && <p className="py-4 text-center text-sm text-muted">Belum ada titik pemulihan.</p>}
      <div className="flex flex-col divide-y divide-line">
        {list?.map((s) => (
          <div key={s.id} className="flex items-center gap-2 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium">
                {new Date(s.at).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </div>
              <div className="text-xs text-muted">
                {s.kind === 'auto' ? 'Otomatis' : 'Manual'} · {s.goals} target · {s.transactions} transaksi
              </div>
            </div>
            <Button size="sm" onClick={() => restore(s)}>Pulihkan</Button>
            <Button size="sm" variant="ghost" aria-label="Hapus titik pemulihan" onClick={() => deleteSnapshot(s.id).then(load)}>
              <Trash2 size={16} />
            </Button>
          </div>
        ))}
      </div>
    </Sheet>
  )
}
