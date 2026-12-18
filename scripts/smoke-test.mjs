// End-to-end smoke test in a phone-sized Chrome window.
// Usage: npm run build && npx vite preview --port 4173 & node scripts/smoke-test.mjs [url] [screenshotDir]
import { chromium } from 'playwright-core'
import fs from 'node:fs'

const URL = process.argv[2] ?? 'http://localhost:4173/'
const SHOTS = process.argv[3] ?? ''
const KEY = 'rajin-menabung:data'
const results = []
const errors = []
const ok = (name, cond, extra = '') => {
  results.push({ name, pass: !!cond })
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? '  ' + extra : ''}`)
}

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] })
const ctx = await browser.newContext({ viewport: { width: 393, height: 851 }, deviceScaleFactor: 2.75, isMobile: true, hasTouch: true, acceptDownloads: true, locale: 'id-ID', colorScheme: 'light' })
const page = await ctx.newPage()
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
page.on('pageerror', (e) => errors.push(e.message))

const shot = async (name) => {
  if (!SHOTS) return
  fs.mkdirSync(SHOTS, { recursive: true })
  await page.waitForTimeout(350)
  await page.screenshot({ path: `${SHOTS}/${name}.png` })
}
const data = async () => {
  await page.waitForTimeout(350)
  return page.evaluate((k) => JSON.parse(localStorage.getItem(k) || 'null'), KEY)
}
const go = async (hash) => {
  await page.goto(URL + '#' + hash)
  await page.waitForLoadState('networkidle')
  await page.waitForTimeout(200)
}
const btn = (name) => page.getByRole('button', { name, exact: true }).first()
const text = (t) => page.getByText(t, { exact: false }).first()
const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` })

// ---------- first run ----------
await go('/')
await page.evaluate(() => { localStorage.clear(); indexedDB.deleteDatabase('rajin-menabung') })
await page.reload()
await page.waitForLoadState('networkidle')
ok('onboarding shows on first run', await text('Buat target pertama').isVisible())
await shot('01-welcome')
await page.getByRole('dialog', { name: 'Selamat datang' }).getByRole('button', { name: 'Buat target pertama' }).click()
await page.waitForTimeout(200)
ok('goes to new goal form', page.url().endsWith('#/target/baru'))
await page.getByRole('button', { name: /HP baru/ }).first().click()
const due = await page.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 89); return d.toISOString().slice(0, 10) })
await page.locator('input[type=date]').nth(1).fill(due)
await shot('02-goal-form')
await btn('Buat target').click()
await page.waitForTimeout(300)
let d = await data()
ok('goal saved', d.goals.length === 1 && d.goals[0].target === 3_000_000 && d.goals[0].name === 'HP baru')
ok('opens goal detail', /#\/target\/[a-z0-9]+$/.test(page.url()))
ok('estimate per day is shown', await text('per hari').isVisible())

// ---------- deposit ----------
await btn('Tabung').click()
await page.getByRole('button', { name: 'Rp50.000', exact: true }).click()
await shot('03-add-saving')
await btn('Simpan tabungan').click()
d = await data()
ok('deposit saved as integer', d.transactions.length === 1 && d.transactions[0].amount === 50_000 && d.transactions[0].type === 'deposit')
ok('goal progress updates', await text('Rp50.000').isVisible())
ok('first-saving badge earned', !!d.achievements['first-deposit'])

// zero amount is rejected
await btn('Tabung').click()
await btn('Simpan tabungan').click()
ok('empty amount rejected', await page.getByRole('alert').isVisible())
await page.keyboard.press('Escape')
await page.getByRole('button', { name: 'Tutup' }).first().click()

// typed amount with formatting
await btn('Tabung').click()
await page.locator('input[inputmode=numeric]').first().fill('12345')
ok('amount field formats while typing', (await page.locator('input[inputmode=numeric]').first().inputValue()) === '12.345')
await btn('Simpan tabungan').click()
d = await data()
ok('second deposit saved', d.transactions.length === 2 && d.transactions.some((t) => t.amount === 12_345))

// ---------- withdrawal ----------
await btn('Tarik').click()
await page.locator('input[inputmode=numeric]').first().fill('100000')
await btn('Catat penarikan').click()
ok('withdrawal above balance blocked', (await page.getByRole('alert').textContent()).includes('melebihi saldo'))
await page.locator('input[inputmode=numeric]').first().fill('20000')
await page.locator('input[placeholder^="Contoh: bayar"]').fill('Beli pulsa')
await shot('04-withdraw')
await btn('Catat penarikan').click()
ok('confirmation before withdrawal', await text('Tarik Rp20.000?').isVisible())
await shot('05-withdraw-confirm')
await btn('Ya, catat').click()
d = await data()
const bal = d.transactions.reduce((a, t) => a + (t.type === 'deposit' ? t.amount : -t.amount), 0)
ok('withdrawal saved and balance correct', d.transactions.length === 3 && bal === 42_345, `balance ${bal}`)
ok('history labels withdrawal', await page.getByText('Penarikan', { exact: true }).first().isVisible())

// edit the 50k deposit down to 5k: 5.000 + 12.345 would not cover the 20k withdrawal -> blocked
await page.getByRole('button', { name: /^Menabung Rp50\.000/ }).click()
await page.locator('input[inputmode=numeric]').first().fill('5000')
await btn('Simpan perubahan').click()
ok('edit that breaks balance is blocked', await page.getByRole('alert').isVisible())
await page.locator('input[inputmode=numeric]').first().fill('60000')
await btn('Simpan perubahan').click()
d = await data()
ok('edit updates amount', d.transactions.some((t) => t.amount === 60_000) && d.transactions.length === 3)
await shot('06-goal-detail')

// delete the withdrawal
await page.getByRole('button', { name: /^Penarikan Rp20\.000/ }).click()
await page.getByRole('button', { name: 'Hapus transaksi' }).click()
await btn('Hapus').click()
d = await data()
ok('delete removes transaction', d.transactions.length === 2 && !d.transactions.some((t) => t.type === 'withdraw'))

// ---------- richer history for the other screens (realistic test data) ----------
const g = d.goals[0]
const seeded = await page.evaluate(({ KEY, g }) => {
  const d = JSON.parse(localStorage.getItem(KEY))
  const iso = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` }
  const now = Date.now()
  const g2 = { id: 'g-darurat', name: 'Dana darurat', target: 5_000_000, startDate: iso(120), category: 'darurat', icon: '🛟', note: '', status: 'active', createdAt: now - 1e9, updatedAt: now }
  const g3 = { id: 'g-libur', name: 'Liburan ke Bali', target: 2_500_000, startDate: iso(150), dueDate: iso(-60), category: 'liburan', icon: '🏖️', note: '', status: 'active', createdAt: now - 2e9, updatedAt: now }
  const g4 = { id: 'g-sepatu', name: 'Sepatu lari', target: 600_000, startDate: iso(140), category: 'lainnya', icon: '🎁', note: '', status: 'done', completedAt: now - 3e9, createdAt: now - 3e9, updatedAt: now }
  d.goals.push(g2, g3, g4)
  let i = 0
  const tx = (goalId, type, amount, days, note = '') => d.transactions.push({ id: 's' + i++, goalId, type, amount, date: iso(days), note, createdAt: now - days * 864e5 + i, updatedAt: now })
  const amts = [10_000, 20_000, 50_000, 15_000, 25_000, 100_000, 5_000]
  for (let n = 1; n < 130; n += 2) tx(n % 3 ? 'g-darurat' : 'g-libur', 'deposit', amts[n % amts.length], n)
  for (let n = 100; n < 140; n += 5) tx('g-sepatu', 'deposit', 75_000, n)
  tx('g-darurat', 'withdraw', 150_000, 40, 'Servis motor')
  tx('g-libur', 'withdraw', 50_000, 12, 'Tiket bus')
  localStorage.setItem(KEY, JSON.stringify(d))
  return d.transactions.length
}, { KEY, g })
await page.reload()
await page.waitForLoadState('networkidle')
ok('reload keeps data (persistence)', (await data()).transactions.length === seeded)

// ---------- home ----------
await go('/')
const home = await data()
const total = home.transactions.reduce((a, t) => a + (t.type === 'deposit' ? t.amount : -t.amount), 0)
const fmt = (n) => 'Rp' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
ok('home total matches transactions', await page.getByText(fmt(total), { exact: true }).first().isVisible(), fmt(total))
await shot('07-home')
for (const [label, hash] of [['Target', '/target'], ['Tantangan', '/tantangan'], ['Kalender', '/kalender'], ['Statistik', '/statistik'], ['Beranda', '/']]) {
  await page.locator('nav a', { hasText: label }).click()
  await page.waitForTimeout(250)
  ok(`bottom nav: ${label}`, page.url().endsWith('#' + hash))
}

// ---------- goals ----------
await go('/target')
ok('goal list shows active goals', await text('Dana darurat').isVisible())
await shot('08-goals')
await page.getByRole('tab', { name: /Selesai/ }).click()
ok('done goals kept in history', await text('Sepatu lari').isVisible())
await go('/target/g-darurat')
await page.getByRole('button', { name: 'Menu target' }).click()
await btn('Jeda target').click()
ok('goal can be paused', (await data()).goals.find((x) => x.id === 'g-darurat').status === 'paused')
await page.getByRole('button', { name: 'Menu target' }).click()
await btn('Lanjutkan target').click()
ok('goal can be resumed', (await data()).goals.find((x) => x.id === 'g-darurat').status === 'active')
await page.getByRole('button', { name: 'Menu target' }).click()
await btn('Ubah target').click()
await page.locator('input').first().fill('Dana darurat keluarga')
await btn('Simpan perubahan').click()
ok('goal can be edited', (await data()).goals.find((x) => x.id === 'g-darurat').name === 'Dana darurat keluarga')

// ---------- challenges ----------
await go('/tantangan')
ok('ten built-in challenges', (await page.getByText(/^Tantangan (Menabung|Rp|Nominal)/).count()) >= 10)
await shot('09-challenges')
await page.getByText('Tantangan Menabung 52 Minggu').click()
await page.waitForTimeout(200)
ok('52 week target is Rp13.780.000 at Rp10.000 base', await text('Rp13.780.000').isVisible())
await page.getByText('Tantangan Menabung 30 Hari').count()
await page.getByRole('button', { name: 'Tutup' }).first().click()
await page.getByText('Tantangan Rp10.000 per Hari').click()
await page.getByRole('button', { name: /Dana darurat keluarga/ }).click()
await shot('10-challenge-start')
await btn('Mulai tantangan').click()
await page.waitForTimeout(300)
d = await data()
ok('challenge started and linked to goal', d.challenges.length === 1 && d.challenges[0].goalId === 'g-darurat' && d.challenges[0].target === 300_000)
await page.getByRole('button', { name: /^Kotak 1,/ }).click()
await page.getByRole('button', { name: /^Kotak 5,/ }).click()
d = await data()
ok('ticking slots records deposits', d.transactions.filter((t) => t.challengeId).length === 2)
ok('slots can be ticked out of order', d.transactions.some((t) => t.slot === 4))
await shot('11-challenge-detail')
await page.getByRole('button', { name: 'Menu tantangan' }).click()
await btn('Jeda tantangan').click()
await page.getByRole('button', { name: /^Kotak 2,/ }).click()
ok('paused challenge keeps progress and blocks new ticks', (await data()).transactions.filter((t) => t.challengeId).length === 2)
await page.getByRole('button', { name: 'Menu tantangan' }).click()
await btn('Lanjutkan tantangan').click()
await page.getByRole('button', { name: /^Kotak 1,.*terisi/ }).click()
await btn('Kosongkan').click()
ok('unticking removes that deposit', (await data()).transactions.filter((t) => t.challengeId).length === 1)
await page.getByRole('button', { name: 'Menu tantangan' }).click()
await btn('Selesaikan tantangan').click()
d = await data()
ok('challenge can be completed, badge earned', d.challenges[0].status === 'done' && !!d.achievements['challenge-done'])

// ---------- calendar ----------
await go('/kalender')
const todaySum = d.transactions.filter((t) => t.date === today && t.type === 'deposit').reduce((a, t) => a + t.amount, 0)
ok('calendar marks today with amount', todaySum > 0 && (await page.locator(`button[aria-label*="ditabung ${fmt(todaySum)}"]`).count()) === 1, fmt(todaySum))
await shot('12-calendar')
await page.getByRole('button', { name: 'Bulan sebelumnya' }).click()
ok('calendar navigates months', (await page.locator('button[aria-label*="ditabung"]').count()) > 5)

// ---------- statistics ----------
await go('/statistik')
await page.getByRole('button', { name: 'Semua', exact: true }).click()
d = await data()
const dep = d.transactions.filter((t) => t.type === 'deposit').reduce((a, t) => a + t.amount, 0)
ok('all-time deposits match', await page.getByText(fmt(dep), { exact: true }).first().isVisible(), fmt(dep))
await page.getByRole('button', { name: '30 hari', exact: true }).click()
await shot('13-stats')
await page.getByRole('button', { name: /Tabel/ }).click()
ok('chart has a table view', await page.locator('table').isVisible())
await go('/pencapaian')
await shot('14-achievements')

// ---------- simulator ----------
await go('/simulasi')
await page.waitForTimeout(300)
ok('5jt at 250rb/week = 20 deposits', (await page.locator('main').innerText()).includes('20× setoran'))
await shot('15-simulator')

// ---------- reminders ----------
await go('/pengaturan/pengingat')
await btn('Tambah pengingat').click()
await page.getByRole('tab', { name: 'Pilih hari' }).click()
d = await data()
ok('reminder saved with days', d.reminders.length === 1 && d.reminders[0].frequency === 'custom' && d.reminders[0].days.length > 0)
await shot('16-reminders')

// ---------- export / import ----------
await go('/pengaturan')
await shot('17-settings')
const [dl] = await Promise.all([page.waitForEvent('download'), page.getByText('Ekspor data (JSON)').click()])
const path = await dl.path()
const exported = JSON.parse(fs.readFileSync(path, 'utf8'))
ok('export contains all data', exported.app === 'rajin-menabung' && exported.transactions.length === d.transactions.length)
await page.evaluate((k) => { const x = JSON.parse(localStorage.getItem(k)); x.transactions = []; localStorage.setItem(k, JSON.stringify(x)) }, KEY)
await page.reload()
await page.waitForLoadState('networkidle')
await page.locator('input[type=file]').setInputFiles(path)
await btn('Pulihkan').click()
ok('import restores data', (await data()).transactions.length === d.transactions.length)

// ---------- dark theme ----------
await page.getByRole('tab', { name: 'Gelap' }).click()
ok('dark theme applies', await page.evaluate(() => document.documentElement.classList.contains('dark')))
await go('/')
await shot('18-home-dark')
await go('/target/g-darurat')
await shot('19-goal-dark')
await go('/statistik')
await shot('20-stats-dark')

// ---------- corrupted storage ----------
await page.evaluate((k) => localStorage.setItem(k, '{broken'), KEY)
await page.reload()
await page.waitForLoadState('networkidle')
ok('corrupted save recovers from mirror copy', (await data())?.transactions?.length === d.transactions.length)

// ---------- small and large screens ----------
for (const w of [320, 412, 768]) {
  await page.setViewportSize({ width: w, height: 800 })
  for (const h of ['/', '/target', '/target/g-darurat', '/statistik', '/kalender', '/tantangan', '/simulasi', '/pengaturan', '/pengaturan/pengingat', '/pencapaian']) {
    await go(h)
    const over = await page.evaluate(() => {
      const doc = document.documentElement.scrollWidth - window.innerWidth
      // inputs and buttons outside horizontally scrolling rows must stay on screen
      const bad = [...document.querySelectorAll('main input, main button')].filter((el) => {
        if (el.closest('.overflow-x-auto')) return false
        const r = el.getBoundingClientRect()
        return r.width > 0 && r.right > window.innerWidth + 1
      })
      return Math.max(doc, bad.length ? 99 : 0)
    })
    if (over > 1) ok(`no horizontal overflow at ${w}px on ${h}`, false, `${over}px`)
  }
}
ok('no horizontal overflow at 320/412/768px', true)

ok('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '))
await browser.close()
const failed = results.filter((r) => !r.pass).length
console.log(`\n${results.length - failed}/${results.length} checks passed`)
process.exit(failed ? 1 : 0)
