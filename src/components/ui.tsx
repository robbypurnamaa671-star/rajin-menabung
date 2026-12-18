import { ChevronLeft, X } from 'lucide-react'
import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useBackHandler } from '../lib/back'
import { dismiss, useToasts } from '../lib/toast'
import { MAX_AMOUNT, groupDigits, parseAmount } from '../lib/money'
import { cx } from '../lib/util'

// ---------- layout ----------

export function Page({
  title, subtitle, back, actions, children, wide, noPad,
}: {
  title: ReactNode
  subtitle?: ReactNode
  back?: boolean | string
  actions?: ReactNode
  children: ReactNode
  wide?: boolean
  noPad?: boolean
}) {
  const nav = useNavigate()
  return (
    <div className="flex min-h-full flex-col">
      <header className="pt-safe sticky top-0 z-20 border-b border-line/70 bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-1 px-2">
          {back ? (
            <IconButton label="Kembali" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))}>
              <ChevronLeft size={24} />
            </IconButton>
          ) : (
            <span className="w-2" />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-semibold leading-tight">{title}</h1>
            {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
          </div>
          <div className="flex items-center gap-1">{actions}</div>
        </div>
      </header>
      <main className={cx('mx-auto w-full flex-1 pb-28', wide ? 'max-w-5xl' : 'max-w-3xl', !noPad && 'px-4 pt-4')}>{children}</main>
    </div>
  )
}

export function Section({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mb-6', className)}>
      {(title || action) && (
        <div className="mb-2 flex items-center justify-between gap-2">
          {title && <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export function Card({ children, className, onClick }: { children: ReactNode; className?: string; onClick?: () => void }) {
  const cls = cx('rounded-2xl border border-line bg-surface p-4', onClick && 'w-full text-left transition active:scale-[0.99] active:bg-surface-2', className)
  if (onClick)
    return (
      <button type="button" className={cls} onClick={onClick}>
        {children}
      </button>
    )
  return <div className={cls}>{children}</div>
}

// ---------- buttons ----------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

export function Button({
  variant = 'secondary', size = 'md', className, children, icon, ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; icon?: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        'inline-flex select-none items-center justify-center gap-2 rounded-xl font-medium transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40',
        size === 'sm' && 'h-9 px-3 text-sm',
        size === 'md' && 'h-11 px-4 text-[15px]',
        size === 'lg' && 'h-12 px-5 text-base',
        variant === 'primary' && 'bg-accent text-accent-ink',
        variant === 'secondary' && 'border border-line bg-surface-2 text-ink',
        variant === 'ghost' && 'text-ink active:bg-surface-2',
        variant === 'danger' && 'bg-danger/10 text-danger',
        className,
      )}
    >
      {icon}
      {children}
    </button>
  )
}

export function IconButton({ label, children, className, active, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; active?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={cx(
        'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition active:scale-95 disabled:opacity-30',
        active ? 'bg-accent text-accent-ink' : 'text-ink active:bg-surface-2',
        className,
      )}
    >
      {children}
    </button>
  )
}

// ---------- form ----------

/** Form row. Use `group` for button groups, which must not sit inside a <label>. */
export function Label({ label, hint, children, group }: { label: string; hint?: string; children: ReactNode; group?: boolean }) {
  const Tag = group ? 'div' : 'label'
  return (
    <Tag className="mb-4 block" {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </Tag>
  )
}

const inputCls = 'w-full rounded-xl border border-line bg-surface px-3 text-[15px] text-ink outline-none placeholder:text-muted/70 focus:border-accent'

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputCls, 'h-11', props.className)} />
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cx(inputCls, 'py-2.5 leading-snug', props.className)} />
}

export function Select<T extends string>({
  value, onChange, options, className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
  className?: string
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value as T)} className={cx(inputCls, 'h-11 appearance-none pr-8', className)}
      style={{ backgroundImage: 'linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%)', backgroundPosition: 'calc(100% - 18px) 50%, calc(100% - 13px) 50%', backgroundSize: '5px 5px', backgroundRepeat: 'no-repeat' }}>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  )
}

export function Segmented<T extends string>({
  value, onChange, options, className,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
}) {
  return (
    <div className={cx('flex rounded-xl border border-line bg-surface-2 p-1', className)} role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={o.value === value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-9 flex-1 truncate rounded-lg px-2 text-sm font-medium transition',
            o.value === value ? 'bg-surface text-ink shadow-sm' : 'text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm transition active:scale-95',
        active ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface text-muted',
        className,
      )}
    >
      {children}
    </button>
  )
}

export function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="flex w-full items-center gap-3 py-3 text-left">
      <span className="flex-1">
        <span className="block text-[15px]">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <span className={cx('relative h-7 w-12 rounded-full transition', checked ? 'bg-accent' : 'bg-line')}>
        <span className={cx('absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
      </span>
    </button>
  )
}

export function Badge({ children, tone = 'muted', className }: { children: ReactNode; tone?: 'muted' | 'accent' | 'gold' | 'warn' | 'danger'; className?: string }) {
  return (
    <span
      className={cx(
        'inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-md px-2 text-xs font-medium',
        tone === 'muted' && 'bg-surface-2 text-muted',
        tone === 'accent' && 'bg-accent-soft text-accent',
        tone === 'gold' && 'bg-gold/15 text-gold',
        tone === 'warn' && 'bg-warn/15 text-warn',
        tone === 'danger' && 'bg-danger/15 text-danger',
        className,
      )}
    >
      {children}
    </span>
  )
}

export function Empty({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-10 text-center">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="font-medium">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

// ---------- overlays ----------

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  useBackHandler(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="anim-fade absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="anim-sheet pb-safe relative flex max-h-[90dvh] w-full max-w-xl flex-col rounded-t-3xl border-t border-line bg-surface shadow-2xl sm:mb-6 sm:rounded-3xl sm:border">
        <div className="flex items-center gap-2 px-4 pb-1 pt-3">
          <div className="min-w-0 flex-1 truncate text-base font-semibold">{title}</div>
          <IconButton label="Tutup" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
        <div className="overflow-y-auto px-4 pb-4">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line px-4 py-3">{footer}</div>}
      </div>
    </div>
  )
}

interface ConfirmState {
  title: string
  text?: string
  confirm: string
  danger?: boolean
  resolve: (ok: boolean) => void
}
let openConfirm: ((s: ConfirmState) => void) | null = null

export function confirmDialog(o: { title: string; text?: string; confirm?: string; danger?: boolean }): Promise<boolean> {
  return new Promise((resolve) => {
    if (!openConfirm) return resolve(false)
    openConfirm({ confirm: 'Ya', ...o, resolve })
  })
}

export function ConfirmHost() {
  const [s, setS] = useState<ConfirmState | null>(null)
  useEffect(() => {
    openConfirm = setS
    return () => {
      openConfirm = null
    }
  }, [])
  const close = (ok: boolean) => {
    s?.resolve(ok)
    setS(null)
  }
  useBackHandler(!!s, () => close(false))
  if (!s) return null
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-6" role="alertdialog" aria-modal="true">
      <div className="anim-fade absolute inset-0 bg-black/55" onClick={() => close(false)} />
      <div className="anim-pop relative w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-2xl">
        <h3 className="text-lg font-semibold">{s.title}</h3>
        {s.text && <p className="mt-2 text-sm text-muted">{s.text}</p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => close(false)}>
            Batal
          </Button>
          <Button variant={s.danger ? 'danger' : 'primary'} onClick={() => close(true)}>
            {s.confirm}
          </Button>
        </div>
      </div>
    </div>
  )
}

export function ActionSheet({
  open, onClose, title, actions,
}: {
  open: boolean
  onClose: () => void
  title?: string
  actions: { label: string; icon?: ReactNode; danger?: boolean; onClick: () => void }[]
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="flex flex-col">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={() => {
              onClose()
              a.onClick()
            }}
            className={cx('flex h-12 items-center gap-3 rounded-xl px-2 text-left text-[15px] active:bg-surface-2', a.danger && 'text-danger')}
          >
            {a.icon}
            {a.label}
          </button>
        ))}
      </div>
    </Sheet>
  )
}

export function Toasts() {
  const list = useToasts()
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(76px+var(--sab))] z-[70] flex flex-col items-center gap-2 px-4">
      {list.map((t) => (
        <div
          key={t.id}
          className={cx(
            'anim-pop pointer-events-auto flex max-w-md items-center gap-3 rounded-xl px-4 py-3 text-sm shadow-lg',
            t.tone === 'error' ? 'bg-danger text-white' : 'bg-ink text-bg',
          )}
        >
          <span className="flex-1">{t.text}</span>
          {t.action && (
            <button
              type="button"
              className="font-semibold uppercase tracking-wide text-accent"
              onClick={() => {
                t.action!.run()
                dismiss(t.id)
              }}
            >
              {t.action.label}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------- money & progress ----------

export function ProgressBar({ pct, className, tone = 'accent', thin }: { pct: number; className?: string; tone?: 'accent' | 'gold' | 'muted'; thin?: boolean }) {
  return (
    <div
      className={cx('w-full overflow-hidden rounded-full bg-surface-2', thin ? 'h-1.5' : 'h-2.5', className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cx('bar-fill h-full rounded-full', tone === 'accent' && 'bg-accent', tone === 'gold' && 'bg-gold', tone === 'muted' && 'bg-muted/50')}
        style={{ width: `${Math.max(pct > 0 ? 3 : 0, Math.min(100, pct))}%` }}
      />
    </div>
  )
}

/** Amount field: digits only, shown with thousand separators while typing. */
export function MoneyInput({
  value, onChange, autoFocus, placeholder = '0', big, id,
}: {
  value: number | null
  onChange: (v: number | null) => void
  autoFocus?: boolean
  placeholder?: string
  big?: boolean
  id?: string
}) {
  return (
    <div className={cx('flex min-w-0 items-center rounded-xl border border-line bg-surface px-3 focus-within:border-accent', big ? 'h-16' : 'h-11')}>
      <span className={cx('mr-1.5 font-semibold text-muted', big ? 'text-xl' : 'text-[15px]')}>Rp</span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        enterKeyHint="done"
        autoFocus={autoFocus}
        placeholder={placeholder}
        value={value === null ? '' : groupDigits(value)}
        onChange={(e) => {
          const v = parseAmount(e.target.value)
          onChange(v === null ? null : Math.min(v, MAX_AMOUNT))
        }}
        onFocus={(e) => setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300)}
        className={cx('min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted/50', big ? 'text-3xl font-bold tracking-tight' : 'text-[15px]')}
      />
    </div>
  )
}

export function Stat({ label, value, sub, tone, className }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'in' | 'out'; className?: string }) {
  return (
    <div className={cx('rounded-2xl border border-line bg-surface p-3.5', className)}>
      <div className="text-xs text-muted">{label}</div>
      <div className={cx('mt-1 truncate text-[17px] font-bold tracking-tight', tone === 'in' && 'text-accent-strong dark:text-accent', tone === 'out' && 'text-out')}>{value}</div>
      {sub && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{sub}</div>}
    </div>
  )
}

export function GoalIcon({ icon, size = 44, className }: { icon: string; size?: number; className?: string }) {
  return (
    <span className={cx('inline-flex shrink-0 items-center justify-center rounded-2xl bg-accent-soft', className)} style={{ width: size, height: size, fontSize: size * 0.5 }} aria-hidden>
      {icon}
    </span>
  )
}
