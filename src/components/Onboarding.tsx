import { CalendarCheck, PiggyBank, ShieldCheck, Target } from 'lucide-react'
import { useNavigate } from 'react-router'
import { setPrefs } from '../lib/store'
import { Button } from './ui'

const POINTS = [
  { icon: <Target size={22} />, title: 'Buat target sesuai kemampuan', text: 'HP baru, dana darurat, liburan. Kamu yang menentukan nominal dan waktunya.' },
  { icon: <PiggyBank size={22} />, title: 'Catat dalam hitungan detik', text: 'Mulai dari Rp5.000. Sedikit lebih baik daripada tidak sama sekali.' },
  { icon: <CalendarCheck size={22} />, title: 'Lihat kebiasaanmu tumbuh', text: 'Tantangan, kalender, dan statistik yang menyemangati, bukan menghakimi.' },
  { icon: <ShieldCheck size={22} />, title: 'Privat dan offline', text: 'Tanpa login dan tanpa internet. Data hanya ada di HP-mu, jadi rajin-rajin ekspor cadangan.' },
]

export default function Onboarding() {
  const nav = useNavigate()
  const done = (to?: string) => {
    setPrefs({ onboarded: true })
    if (to) nav(to)
  }
  return (
    <div className="pt-safe pb-safe fixed inset-0 z-[80] overflow-y-auto bg-bg" role="dialog" aria-modal="true" aria-label="Selamat datang">
      <div className="mx-auto flex min-h-full max-w-md flex-col px-6 py-8">
        <div className="flex flex-col items-center text-center">
          <img src="./favicon.svg" alt="" className="h-20 w-20" />
          <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Rajin Menabung</h1>
          <p className="mt-1 text-muted">Teman kecil untuk kebiasaan menabung yang konsisten.</p>
        </div>
        <div className="mt-8 flex flex-col gap-4">
          {POINTS.map((p) => (
            <div key={p.title} className="flex gap-3">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-soft text-accent-strong dark:text-accent">{p.icon}</span>
              <div>
                <div className="font-semibold">{p.title}</div>
                <p className="text-sm text-muted">{p.text}</p>
              </div>
            </div>
          ))}
        </div>
        <div className="flex-1" />
        <div className="mt-8 flex flex-col gap-2">
          <Button variant="primary" size="lg" onClick={() => done('/target/baru')}>
            Buat target pertama
          </Button>
          <Button variant="ghost" onClick={() => done()}>
            Lihat-lihat dulu
          </Button>
        </div>
      </div>
    </div>
  )
}
