import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { inr, inrShort } from "@/lib/erp/format";

export interface Series {
  name: string;
  color: string;
  values: number[];
}

export const COLORS = {
  navy: "var(--color-primary)",
  brand: "var(--color-brand)",
  accent: "var(--color-accent)",
  success: "var(--color-success)",
  warning: "var(--color-warning)",
  danger: "var(--color-danger)",
  soft: "#9db4cf",
};
export const PALETTE = [
  COLORS.brand,
  COLORS.accent,
  COLORS.navy,
  COLORS.warning,
  COLORS.soft,
  COLORS.success,
  COLORS.danger,
];

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const o = new ResizeObserver(() => setWidth(el.clientWidth));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  return { ref, width };
}

/** Rounds the axis up to an easy number. */
function niceMax(v: number): number {
  if (v <= 0) return 4;
  const step = Math.pow(10, Math.floor(Math.log10(v / 4)));
  const unit = [1, 2, 2.5, 5, 10].find((m) => m * step * 4 >= v) ?? 10;
  return unit * step * 4;
}

export function Legend({ items }: { items: { name: string; color: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {items.map((s) => (
        <li key={s.name} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px]" style={{ background: s.color }} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/** Grouped bars with an optional line over them. */
export function BarChart({
  labels,
  series,
  line,
  height = 240,
  title,
  format = inr,
  axis = inrShort,
}: {
  labels: string[];
  series: Series[];
  line?: Series;
  height?: number;
  title: string;
  format?: (n: number) => string;
  axis?: (n: number) => string;
}) {
  const { ref, width } = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const all = line ? [...series, line] : series;
  const flat = all.flatMap((s) => s.values);
  const max = niceMax(Math.max(0, ...flat));
  const lowest = Math.min(0, ...flat);
  const min = lowest < 0 ? -niceMax(-lowest) : 0;
  const pad = { l: 46, r: 6, t: 10, b: 26 };
  const w = Math.max(0, width - pad.l - pad.r);
  const h = height - pad.t - pad.b;
  const y = (v: number) => pad.t + h - ((v - min) / (max - min)) * h;
  const slot = labels.length ? w / labels.length : 0;
  const bar = Math.max(2, Math.min(18, (slot * 0.62) / Math.max(1, series.length)));
  const every = Math.max(1, Math.ceil(46 / Math.max(1, slot)));
  const ticks = [0, 1, 2, 3, 4].map((i) => min + ((max - min) * i) / 4);
  const mid = (i: number) => pad.l + slot * (i + 0.5);

  return (
    <div>
      {all.length > 1 && (
        <div className="mb-2">
          <Legend items={all} />
        </div>
      )}
      <div ref={ref} className="relative" style={{ height }} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={title} className="block">
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={pad.l}
                  x2={width - pad.r}
                  y1={y(t)}
                  y2={y(t)}
                  stroke="var(--color-border)"
                  strokeDasharray={t === 0 ? "0" : "3 4"}
                />
                <text
                  x={pad.l - 8}
                  y={y(t) + 3.5}
                  textAnchor="end"
                  fontSize="11"
                  fill="var(--color-muted-foreground)"
                >
                  {axis(t)}
                </text>
              </g>
            ))}
            {labels.map((label, i) => (
              <g key={`${label}-${i}`} onPointerEnter={() => setHover(i)}>
                <rect
                  x={pad.l + slot * i}
                  y={pad.t}
                  width={slot}
                  height={h}
                  fill={hover === i ? "var(--color-muted)" : "transparent"}
                />
                {series.map((s, k) => {
                  const v = s.values[i] ?? 0;
                  const top = Math.min(y(v), y(0));
                  return (
                    <rect
                      key={s.name}
                      x={
                        mid(i) - (bar * series.length + 2 * (series.length - 1)) / 2 + k * (bar + 2)
                      }
                      y={top}
                      width={bar}
                      height={Math.max(v === 0 ? 0 : 1.5, Math.abs(y(v) - y(0)))}
                      rx={Math.min(3, bar / 2)}
                      fill={v < 0 ? COLORS.danger : s.color}
                    />
                  );
                })}
                {i % every === 0 && (
                  <text
                    x={mid(i)}
                    y={height - 8}
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--color-muted-foreground)"
                  >
                    {label}
                  </text>
                )}
              </g>
            ))}
            {line && (
              <g pointerEvents="none">
                <polyline
                  points={line.values.map((v, i) => `${mid(i)},${y(v)}`).join(" ")}
                  fill="none"
                  stroke={line.color}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
                {line.values.map((v, i) => (
                  <circle
                    key={i}
                    cx={mid(i)}
                    cy={y(v)}
                    r={hover === i ? 4 : 2.5}
                    fill="var(--color-card)"
                    stroke={line.color}
                    strokeWidth={2}
                  />
                ))}
              </g>
            )}
          </svg>
        )}
        {hover !== null && labels[hover] !== undefined && (
          <div
            className="pointer-events-none absolute top-1 z-10 rounded-lg border bg-popover px-3 py-2 text-xs shadow-pop"
            style={
              mid(hover) > width / 2
                ? { right: width - mid(hover) + slot / 2 + 4 }
                : { left: mid(hover) + slot / 2 + 4 }
            }
          >
            <p className="mb-1 font-semibold">{labels[hover]}</p>
            {all.map((s) => (
              <p key={s.name} className="flex items-center gap-2 whitespace-nowrap tabular-nums">
                <span className="size-2 rounded-[2px]" style={{ background: s.color }} />
                {s.name}: {format(s.values[hover] ?? 0)}
              </p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function Donut({
  segments,
  center,
  caption,
  title,
  format = inr,
}: {
  segments: { name: string; value: number; color: string }[];
  center: string;
  caption: string;
  title: string;
  format?: (n: number) => string;
}) {
  const sum = segments.reduce((t, s) => t + s.value, 0);
  const r = 42;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row lg:flex-col xl:flex-row">
      <div className="relative size-36 shrink-0">
        <svg viewBox="0 0 100 100" role="img" aria-label={title} className="size-full -rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--color-muted)" strokeWidth="13" />
          {segments.map((s) => {
            const len = sum ? (s.value / sum) * c : 0;
            const dash = Math.max(0, len - 1.2);
            const el = (
              <circle
                key={s.name}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth="13"
                strokeDasharray={`${dash} ${c - dash}`}
                strokeDashoffset={-offset}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-lg font-semibold tracking-tight tabular-nums">{center}</span>
          <span className="text-xs text-muted-foreground">{caption}</span>
        </div>
      </div>
      <ul className="w-full min-w-0 space-y-2 text-[0.8125rem]">
        {segments.map((s) => (
          <li key={s.name} className="flex items-center gap-2">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: s.color }} />
            <span className="min-w-0 flex-1 truncate text-muted-foreground">{s.name}</span>
            <span className="font-medium tabular-nums">{format(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Progress({
  value,
  max,
  label,
  className,
}: {
  value: number;
  max: number;
  label: string;
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("h-2 overflow-hidden rounded-full bg-muted", className)}
    >
      <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
    </div>
  );
}
