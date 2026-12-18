import { App as CapApp } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { BarChart3, CalendarDays, Flag, House, Target } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef } from 'react'
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import Onboarding from './components/Onboarding'
import TxSheetHost from './components/TxSheet'
import { ConfirmHost, Toasts } from './components/ui'
import { popBackHandler } from './lib/back'
import { todayISO } from './lib/date'
import { syncReminders } from './lib/reminders'
import { saveSnapshot } from './lib/snapshots'
import { flushSave, getData, setPrefs, startupRecovery, useData, useSaveFailed } from './lib/store'
import { toast } from './lib/toast'
import { cx } from './lib/util'
import Home from './pages/Home'
import Goals from './pages/Goals'
import GoalDetail from './pages/GoalDetail'
import GoalForm from './pages/GoalForm'

const Challenges = lazy(() => import('./pages/Challenges'))
const ChallengeDetail = lazy(() => import('./pages/ChallengeDetail'))
const CalendarPage = lazy(() => import('./pages/CalendarPage'))
const Stats = lazy(() => import('./pages/Stats'))
const Achievements = lazy(() => import('./pages/Achievements'))
const Simulator = lazy(() => import('./pages/Simulator'))
const Settings = lazy(() => import('./pages/Settings'))
const Reminders = lazy(() => import('./pages/Reminders'))
const About = lazy(() => import('./pages/About'))

const TABS = [
  { to: '/', label: 'Beranda', icon: House, end: true },
  { to: '/target', label: 'Target', icon: Target, end: false },
  { to: '/tantangan', label: 'Tantangan', icon: Flag, end: false },
  { to: '/kalender', label: 'Kalender', icon: CalendarDays, end: false },
  { to: '/statistik', label: 'Statistik', icon: BarChart3, end: false },
]
const ROOTS = new Set(['/', '/target', '/tantangan', '/kalender', '/statistik'])

function useTheme() {
  const { prefs } = useData()
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const apply = () => {
      const dark = prefs.theme === 'dark' || (prefs.theme === 'system' && mq.matches)
      document.documentElement.classList.toggle('dark', dark)
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0b1410' : '#f5f8f6')
      if (Capacitor.isNativePlatform()) SystemBars.setStyle({ style: dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => {})
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [prefs.theme])
}

function useAndroidBack() {
  const nav = useNavigate()
  const loc = useLocation()
  const path = useRef(loc.pathname)
  useEffect(() => {
    path.current = loc.pathname
  }, [loc.pathname])
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = CapApp.addListener('backButton', () => {
      if (popBackHandler()) return
      const p = path.current
      if (p === '/') {
        flushSave()
        CapApp.exitApp()
      } else if (ROOTS.has(p)) nav('/', { replace: true })
      else nav(-1)
    })
    const pause = CapApp.addListener('pause', flushSave)
    return () => {
      sub.then((s) => s.remove())
      pause.then((s) => s.remove())
    }
  }, [nav])
}

/** Keep the Android alarms in step with the saved reminder settings. */
function useReminderSync() {
  const { reminders } = useData()
  useEffect(() => {
    const t = setTimeout(() => syncReminders(reminders), 600)
    return () => clearTimeout(t)
  }, [reminders])
}

/** One automatic restore point per day, kept in IndexedDB. */
function useDailySnapshot() {
  useEffect(() => {
    const t = setTimeout(() => {
      const d = getData()
      const today = todayISO()
      if (d.prefs.lastAutoSnapshot === today || (!d.goals.length && !d.transactions.length)) return
      saveSnapshot(d, 'auto').then(() => setPrefs({ lastAutoSnapshot: today }), () => {})
    }, 2000)
    return () => clearTimeout(t)
  }, [])
}

function BottomNav() {
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur" aria-label="Navigasi utama">
      <div className="mx-auto flex max-w-3xl">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => cx('flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-accent-strong dark:text-accent' : 'text-muted')}
          >
            {({ isActive }) => (
              <>
                <span className={cx('flex h-7 w-14 items-center justify-center rounded-full transition', isActive && 'bg-accent-soft')}>
                  <Icon size={20} strokeWidth={isActive ? 2.4 : 2} />
                </span>
                <span className="truncate">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}

function Shell() {
  useTheme()
  useAndroidBack()
  useReminderSync()
  useDailySnapshot()
  const data = useData()
  const saveFailed = useSaveFailed()
  const loc = useLocation()
  useEffect(() => {
    if (startupRecovery === 'backup') toast('Data tersimpan sempat rusak. Salinan terakhir yang baik sudah dipulihkan.', 'error')
    if (startupRecovery === 'reset') toast('Data tersimpan tidak bisa dibaca. Coba pulihkan dari Pengaturan > Cadangan lokal.', 'error')
  }, [])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [loc.pathname])
  return (
    <div className="px-safe min-h-full">
      {saveFailed && (
        <div className="pt-safe fixed inset-x-0 top-0 z-40 bg-danger px-4 py-2 text-center text-sm text-white">
          Gagal menyimpan: penyimpanan perangkat penuh. Ekspor cadangan dari Pengaturan.
        </div>
      )}
      <Suspense fallback={<div className="p-8 text-center text-muted">Memuat…</div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/target" element={<Goals />} />
          <Route path="/target/baru" element={<GoalForm />} />
          <Route path="/target/:id" element={<GoalDetail />} />
          <Route path="/target/:id/ubah" element={<GoalForm />} />
          <Route path="/tantangan" element={<Challenges />} />
          <Route path="/tantangan/:id" element={<ChallengeDetail />} />
          <Route path="/kalender" element={<CalendarPage />} />
          <Route path="/statistik" element={<Stats />} />
          <Route path="/pencapaian" element={<Achievements />} />
          <Route path="/simulasi" element={<Simulator />} />
          <Route path="/pengaturan" element={<Settings />} />
          <Route path="/pengaturan/pengingat" element={<Reminders />} />
          <Route path="/tentang" element={<About />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <BottomNav />
      <TxSheetHost />
      <ConfirmHost />
      <Toasts />
      {!data.prefs.onboarded && <Onboarding />}
    </div>
  )
}

export default function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  )
}
