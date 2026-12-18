import { ArrowDownCircle, ArrowUpCircle, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { addDays, todayISO } from '../lib/date'
import { goalBalance, maxWithdrawable } from '../lib/finance'
import { amountError, AMOUNT_ERROR_TEXT, rp } from '../lib/money'
import { closeTx, useTxSheet, type TxSheetState } from '../lib/sheets'
import { deleteTx, restoreTx, saveTx, useData } from '../lib/store'
import { toast } from '../lib/toast'
import type { Transaction } from '../lib/types'
import { cx, uid } from '../lib/util'
import { Badge, Button, Chip, confirmDialog, Input, Label, MoneyInput, Sheet } from './ui'

const QUICK = [5_000, 10_000, 20_000, 50_000, 100_000]

export default function TxSheetHost() {
  const s = useTxSheet()
  if (!s) return null
  return <TxForm key={s.key} s={s} />
}

function TxForm({ s }: { s: TxSheetState }) {
  const data = useData()
  const nav = useNavigate()
  const editing = s.editId ? data.transactions.find((t) => t.id === s.editId) : undefined
  const type = editing?.type ?? s.type
  const isOut = type === 'withdraw'
  const today = todayISO()

  // The id is fixed when the sheet opens, so a double tap on Save updates instead of duplicating.
  const [id] = useState(() => editing?.id ?? uid())
  const [amount, setAmount] = useState<number | null>(editing?.amount ?? null)
  const [date, setDate] = useState(editing?.date ?? today)
  const [note, setNote] = useState(editing?.note ?? '')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const challenge = s.challengeId ?? editing?.challengeId
  const balances = useMemo(() => new Map(data.goals.map((g) => [g.id, goalBalance(data.transactions, g.id)])), [data])
  const goals = data.goals.filter((g) => {
    if (editing?.goalId === g.id || s.goalId === g.id) return true
    if (isOut) return (balances.get(g.id) ?? 0) > 0
    return g.status === 'active'
  })
  const firstGoal = editing?.goalId ?? s.goalId ?? (goals.some((g) => g.id === data.prefs.lastGoalId) ? data.prefs.lastGoalId : goals[0]?.id)
  const [goalId, setGoalId] = useState<string | undefined>(firstGoal)
  const goal = data.goals.find((g) => g.id === goalId)
  const available = goalId && isOut ? maxWithdrawable(data.transactions, goalId, date, editing?.id) : 0

  const title = editing ? (isOut ? 'Ubah penarikan' : 'Ubah tabungan') : isOut ? 'Catat penarikan' : 'Tambah tabungan'

  async function submit() {
    if (busy) return
    setError('')
    const e = amountError(amount)
    if (e) return setError(AMOUNT_ERROR_TEXT[e])
    if (!goal) return setError('Pilih target tabungan terlebih dahulu.')
    if (date > today) return setError('Tanggal tidak boleh di masa depan.')
    if (isOut && amount! > available) return setError(`Nominal penarikan melebihi saldo yang tersedia (${rp(available)}).`)
    const now = Date.now()
    const tx: Transaction = {
      id,
      goalId: goal.id,
      type,
      amount: amount!,
      date,
      note,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
      ...(challenge ? { challengeId: challenge } : {}),
      ...(editing?.slot !== undefined ? { slot: editing.slot } : {}),
    }
    if (isOut && !editing) {
      setBusy(true)
      const after = (balances.get(goal.id) ?? 0) - amount!
      const ok = await confirmDialog({
        title: `Tarik ${rp(amount!)}?`,
        text: `Dari "${goal.name}". Saldo target ini akan menjadi ${rp(after)}.`,
        confirm: 'Ya, catat',
      })
      setBusy(false)
      if (!ok) return
    }
    const r = saveTx(tx)
    if (!r.ok) return setError(r.message)
    closeTx()
    if (editing) toast('Perubahan disimpan')
    else if (isOut) toast(`Penarikan ${rp(tx.amount)} dicatat`, 'ok', { label: 'Batal', run: () => deleteTx(tx.id) })
    else toast(`${rp(tx.amount)} ditabung ke ${goal.name} 🎉`, 'ok', { label: 'Batal', run: () => deleteTx(tx.id) })
  }

  async function remove() {
    if (!editing) return
    const ok = await confirmDialog({ title: 'Hapus transaksi ini?', text: 'Saldo, progres, dan statistik akan dihitung ulang.', confirm: 'Hapus', danger: true })
    if (!ok) return
    const r = deleteTx(editing.id)
    if (!r.ok) return setError(r.message)
    closeTx()
    toast('Transaksi dihapus', 'ok', { label: 'Urungkan', run: () => restoreTx(editing) })
  }

  if (!goals.length && !editing)
    return (
      <Sheet open onClose={closeTx} title={title}>
        <div className="py-6 text-center">
          <p className="font-medium">{isOut ? 'Belum ada saldo yang bisa ditarik' : 'Belum ada target aktif'}</p>
          <p className="mx-auto mt-1 max-w-xs text-sm text-muted">
            {isOut ? 'Penarikan hanya bisa dari target yang sudah punya saldo.' : 'Buat satu target dulu, misalnya "Dana darurat", lalu mulai menabung dari Rp5.000.'}
          </p>
          {!isOut && (
            <Button
              variant="primary"
              className="mt-4"
              onClick={() => {
                closeTx()
                nav('/target/baru')
              }}
            >
              Buat target
            </Button>
          )}
        </div>
      </Sheet>
    )

  return (
    <Sheet
      open
      onClose={closeTx}
      title={
        <span className="flex items-center gap-2">
          {isOut ? <ArrowUpCircle size={20} className="text-out" /> : <ArrowDownCircle size={20} className="text-accent" />}
          {title}
        </span>
      }
      footer={
        <>
          {editing && (
            <Button variant="danger" onClick={remove} aria-label="Hapus transaksi" icon={<Trash2 size={18} />} />
          )}
          <Button variant="primary" size="lg" className={cx('flex-1', isOut && '!bg-out !text-white')} onClick={submit} disabled={busy}>
            {editing ? 'Simpan perubahan' : isOut ? 'Catat penarikan' : 'Simpan tabungan'}
          </Button>
        </>
      }
    >
      {challenge && <Badge tone="gold" className="mb-3">Setoran tantangan</Badge>}
      <div className="mb-3">
        <MoneyInput big value={amount} onChange={(v) => { setAmount(v); setError('') }} autoFocus={!editing} />
        <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4">
          {QUICK.map((q) => (
            <Chip key={q} active={amount === q} onClick={() => { setAmount(q); setError('') }}>
              {rp(q)}
            </Chip>
          ))}
          {isOut && available > 0 && (
            <Chip active={amount === available} onClick={() => setAmount(available)}>
              Semua ({rp(available)})
            </Chip>
          )}
        </div>
      </div>

      <Label label={isOut ? 'Tarik dari target' : 'Masuk ke target'} group>
        {challenge && goal ? (
          <div className="rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-sm">{goal.icon} {goal.name}</div>
        ) : (
          <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            {goals.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => { setGoalId(g.id); setError('') }}
                aria-pressed={g.id === goalId}
                className={cx(
                  'flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm transition active:scale-95',
                  g.id === goalId ? 'border-accent bg-accent-soft' : 'border-line bg-surface',
                )}
              >
                <span className="text-lg">{g.icon}</span>
                <span>
                  <span className="block max-w-[9rem] truncate font-medium">{g.name}</span>
                  <span className="block text-xs text-muted">{rp(balances.get(g.id) ?? 0)}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </Label>
      {isOut && goal && (
        <p className="-mt-2 mb-4 text-sm text-muted">
          Saldo tersedia: <b className="text-ink">{rp(available)}</b>
        </p>
      )}

      <Label label="Tanggal" group>
        <div className="flex gap-2">
          <Chip active={date === today} onClick={() => setDate(today)}>Hari ini</Chip>
          <Chip active={date === addDays(today, -1)} onClick={() => setDate(addDays(today, -1))}>Kemarin</Chip>
          <Input type="date" value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} className="!h-9 flex-1" aria-label="Pilih tanggal" />
        </div>
      </Label>

      <Label label={isOut ? 'Alasan atau catatan' : 'Catatan'}>
        <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={isOut ? 'Contoh: bayar servis motor' : 'Opsional'} />
      </Label>

      {error && <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}
    </Sheet>
  )
}
