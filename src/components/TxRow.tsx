import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { relDay } from '../lib/date'
import { rp } from '../lib/money'
import { openTx } from '../lib/sheets'
import type { Goal, Transaction } from '../lib/types'
import { cx } from '../lib/util'

/** One history line. Deposits and withdrawals carry a clear label, colour and sign. */
export function TxRow({ tx, goal, showGoal = true, showDate = true }: { tx: Transaction; goal?: Goal; showGoal?: boolean; showDate?: boolean }) {
  const out = tx.type === 'withdraw'
  return (
    <button
      type="button"
      onClick={() => openTx({ type: tx.type, editId: tx.id })}
      className="flex w-full items-center gap-3 px-1 py-2.5 text-left active:bg-surface-2"
      aria-label={`${out ? 'Penarikan' : 'Menabung'} ${rp(tx.amount)}${goal ? ' ' + goal.name : ''}, ketuk untuk ubah`}
    >
      <span className={cx('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', out ? 'bg-out/12 text-out' : 'bg-accent-soft text-accent-strong dark:text-accent')}>
        {out ? <ArrowUpRight size={20} /> : <ArrowDownLeft size={20} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-medium">
          {showGoal && goal ? `${goal.icon} ${goal.name}` : out ? 'Penarikan' : 'Menabung'}
        </span>
        <span className="block truncate text-xs text-muted">
          <span className={cx('font-medium', out ? 'text-out' : 'text-accent-strong dark:text-accent')}>{out ? 'Penarikan' : tx.challengeId ? 'Tantangan' : 'Menabung'}</span>
          {showDate && <> · {relDay(tx.date)}</>}
          {tx.note && <> · {tx.note}</>}
        </span>
      </span>
      <span className={cx('shrink-0 text-[15px] font-semibold tabular-nums', out ? 'text-out' : 'text-accent-strong dark:text-accent')}>
        {out ? '−' : '+'}
        {rp(tx.amount)}
      </span>
    </button>
  )
}
