// Small hand-written SVG charts (no chart library). Colours were checked for
// colour-blind separation in light and dark mode; every chart has a legend or a
// single series, a tap-to-read value and a table alternative where it matters.
import { useState } from 'react'
import { rp, rpShort } from '../lib/money'
import { cx } from '../lib/util'

export interface BarDatum {
  label: string
  full: string
  a: number // deposits
  b: number // withdrawals
}

const W = 340
const H = 170
const PAD = { l: 38, r: 6, t: 10, b: 22 }

function niceMax(v: number) {
  if (v <= 0) return 10_000
  const p = Math.pow(10, Math.floor(Math.log10(v)))
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p
  return 10 * p
}

function Legend({ items }: { items: { color: string; label: string }[] }) {
  return (
    <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
        </span>
      ))}
    </div>
  )
}

/** Grouped bars: deposits and withdrawals per period. Tap a period to read its values. */
export function BarChart({ data, labelEvery = 1 }: { data: BarDatum[]; labelEvery?: number }) {
  const [sel, setSel] = useState<number | null>(null)
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.a, d.b)), 0))
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const slot = iw / Math.max(1, data.length)
  const bw = Math.max(2, Math.min(14, (slot - 4) / 2 - 1))
  const y = (v: number) => PAD.t + ih - (v / max) * ih
  const cur = sel !== null ? data[sel] : null
  const bar = (x: number, v: number, color: string) => {
    if (v <= 0) return null
    const h = Math.max(2, (v / max) * ih)
    const r = Math.min(4, bw / 2, h)
    const top = PAD.t + ih - h
    // rounded data end, square at the baseline
    return <path d={`M${x},${PAD.t + ih} V${top + r} Q${x},${top} ${x + r},${top} H${x + bw - r} Q${x + bw},${top} ${x + bw},${top + r} V${PAD.t + ih} Z`} fill={color} />
  }
  return (
    <div>
      <Legend items={[{ color: 'var(--chart-in)', label: 'Menabung' }, { color: 'var(--chart-out)', label: 'Penarikan' }]} />
      <div className="mb-1 h-5 text-xs" aria-live="polite">
        {cur ? (
          <span>
            <b>{cur.full}</b>: <span className="font-semibold">+{rp(cur.a)}</span> · <span className="font-semibold">−{rp(cur.b)}</span>
          </span>
        ) : (
          <span className="text-muted">Ketuk batang untuk melihat nominal</span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Grafik tabungan dan penarikan per periode">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(max * f)} y2={y(max * f)} stroke="var(--chart-grid)" strokeWidth={1} />
            <text x={PAD.l - 5} y={y(max * f) + 3.5} textAnchor="end" fontSize={9} fill="var(--c-muted)">{rpShort(max * f)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x0 = PAD.l + i * slot + (slot - (bw * 2 + 2)) / 2
          return (
            <g key={d.full}>
              {sel === i && <rect x={PAD.l + i * slot} y={PAD.t} width={slot} height={ih} fill="var(--c-accent-soft)" opacity={0.7} />}
              {bar(x0, d.a, 'var(--chart-in)')}
              {bar(x0 + bw + 2, d.b, 'var(--chart-out)')}
              {i % labelEvery === 0 && (
                <text x={PAD.l + i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize={9} fill="var(--c-muted)">{d.label}</text>
              )}
              {/* hit target wider than the marks */}
              <rect x={PAD.l + i * slot} y={0} width={slot} height={H} fill="transparent" onClick={() => setSel(sel === i ? null : i)} style={{ cursor: 'pointer' }} />
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** Running balance over time, one series. Tap to read a point. */
export function LineChart({ points }: { points: { label: string; full: string; v: number }[] }) {
  const [sel, setSel] = useState<number | null>(null)
  if (points.length < 2) return <p className="py-6 text-center text-sm text-muted">Butuh data minimal dua periode untuk menampilkan grafik.</p>
  const lo = Math.min(0, ...points.map((p) => p.v))
  const max = niceMax(Math.max(...points.map((p) => p.v)))
  const iw = W - PAD.l - PAD.r
  const ih = H - PAD.t - PAD.b
  const x = (i: number) => PAD.l + (i / (points.length - 1)) * iw
  const y = (v: number) => PAD.t + ih - ((v - lo) / (max - lo || 1)) * ih
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ')
  const area = `${d} L${x(points.length - 1)},${y(lo)} L${x(0)},${y(lo)} Z`
  const every = Math.ceil(points.length / 6)
  const cur = sel !== null ? points[sel] : points[points.length - 1]
  return (
    <div>
      <div className="mb-1 h-5 text-xs" aria-live="polite">
        <b>{cur.full}</b>: saldo {rp(cur.v)}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-pan-y"
        role="img"
        aria-label="Grafik perkembangan saldo tabungan"
        onPointerDown={(e) => pick(e)}
        onPointerMove={(e) => e.buttons && pick(e)}
      >
        {[0, 0.5, 1].map((f) => {
          const v = lo + (max - lo) * f
          return (
            <g key={f}>
              <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--chart-grid)" strokeWidth={1} />
              <text x={PAD.l - 5} y={y(v) + 3.5} textAnchor="end" fontSize={9} fill="var(--c-muted)">{rpShort(v)}</text>
            </g>
          )
        })}
        <path d={area} fill="var(--chart-in)" opacity={0.12} />
        <path d={d} fill="none" stroke="var(--chart-in)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) =>
          i % every === 0 || i === points.length - 1 ? (
            <text key={p.full} x={x(i)} y={H - 6} textAnchor={i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle'} fontSize={9} fill="var(--c-muted)">{p.label}</text>
          ) : null,
        )}
        {sel !== null && <line x1={x(sel)} x2={x(sel)} y1={PAD.t} y2={PAD.t + ih} stroke="var(--c-muted)" strokeWidth={1} strokeDasharray="3 3" />}
        <circle cx={x(sel ?? points.length - 1)} cy={y(cur.v)} r={4.5} fill="var(--chart-in)" stroke="var(--c-surface)" strokeWidth={2} />
      </svg>
    </div>
  )

  function pick(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const px = ((e.clientX - r.left) / r.width) * W
    const i = Math.round(((px - PAD.l) / iw) * (points.length - 1))
    setSel(Math.max(0, Math.min(points.length - 1, i)))
  }
}

export function MiniBar({ value, max, className }: { value: number; max: number; className?: string }) {
  return (
    <div className={cx('h-2 w-full overflow-hidden rounded-full bg-surface-2', className)}>
      <div className="bar-fill h-full rounded-full" style={{ width: `${max > 0 ? Math.min(100, (value / max) * 100) : 0}%`, background: 'var(--chart-in)' }} />
    </div>
  )
}
