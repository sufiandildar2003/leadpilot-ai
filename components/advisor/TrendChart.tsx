"use client";

import { useState } from "react";

export type Point = { label: string; value: number | null; note?: string };

/**
 * Single-series line chart: one hue, 2px line, 8px markers, recessive grid,
 * per-point hover tooltip with hit targets wider than the marks. Gaps in the
 * data break the line instead of drawing through missing months.
 */
export default function TrendChart({
  title,
  points,
  format,
  better,
}: {
  title: string;
  points: Point[];
  format: (v: number) => string;
  better: "up" | "down";
}) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 320, H = 150, L = 8, R = 8, T = 14, B = 24;
  const vals = points.map((p) => p.value).filter((v): v is number => v !== null);
  if (vals.length === 0) return null;

  let lo = Math.min(...vals), hi = Math.max(...vals);
  if (lo === hi) {
    lo = lo === 0 ? 0 : lo * 0.9;
    hi = hi === 0 ? 1 : hi * 1.1;
  }
  const pad = (hi - lo) * 0.15;
  lo = Math.max(lo >= 0 ? 0 : -Infinity, lo - pad);
  hi = hi + pad;

  const step = points.length > 1 ? (W - L - R) / (points.length - 1) : 0;
  const x = (i: number) => (points.length > 1 ? L + i * step : W / 2);
  const y = (v: number) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);

  // Split into segments at nulls.
  const segments: string[] = [];
  let cur: string[] = [];
  points.forEach((p, i) => {
    if (p.value === null) {
      if (cur.length) segments.push(cur.join(" "));
      cur = [];
    } else cur.push(`${cur.length ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`);
  });
  if (cur.length) segments.push(cur.join(" "));

  const first = vals[0], last = vals[vals.length - 1];
  const delta = last - first;
  const good = delta === 0 ? null : better === "up" ? delta > 0 : delta < 0;
  const grid = [0.25, 0.5, 0.75].map((f) => T + f * (H - T - B));
  const hp = hover !== null ? points[hover] : null;

  return (
    <figure className="relative rounded-xl border border-ink-100 p-3 print:break-inside-avoid">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-semibold text-ink-700">{title}</span>
        <span className="text-sm font-bold text-ink-900">{format(last)}</span>
      </figcaption>
      {vals.length > 1 && (
        <p className={`text-[11px] ${good === null ? "text-ink-400" : good ? "text-signal-800" : "text-red-700"}`}>
          {good === null ? "No change" : `${good ? "▲ Better" : "▼ Worse"} since ${points.find((p) => p.value !== null)?.label}`}
        </p>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" role="img" aria-label={`${title}: ${points.map((p) => `${p.label} ${p.value === null ? "no data" : format(p.value)}`).join(", ")}`}>
        {grid.map((g) => (
          <line key={g} x1={L} x2={W - R} y1={g} y2={g} stroke="var(--color-ink-100)" strokeWidth={1} />
        ))}
        <line x1={L} x2={W - R} y1={H - B} y2={H - B} stroke="var(--color-ink-200)" strokeWidth={1} />
        {segments.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="var(--color-signal-600)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {hover !== null && hp?.value !== null && hp && (
          <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} stroke="var(--color-ink-300)" strokeWidth={1} strokeDasharray="3 3" />
        )}
        {points.map((p, i) =>
          p.value === null ? null : (
            <circle
              key={i}
              cx={x(i)}
              cy={y(p.value)}
              r={hover === i ? 5 : 4}
              fill="var(--color-signal-600)"
              stroke="white"
              strokeWidth={2}
            />
          ),
        )}
        {points.map((p, i) =>
          i === 0 || i === points.length - 1 || points.length <= 6 ? (
            <text key={`l${i}`} x={x(i)} y={H - 6} textAnchor={i === 0 && points.length > 1 ? "start" : i === points.length - 1 && points.length > 1 ? "end" : "middle"} fontSize={10} fill="var(--color-ink-500)">
              {p.label}
            </text>
          ) : null,
        )}
        {/* Hit targets: full-height strips, wider than the markers. */}
        {points.map((_, i) => (
          <rect
            key={`h${i}`}
            x={points.length > 1 ? x(i) - step / 2 : 0}
            width={points.length > 1 ? step : W}
            y={0}
            height={H}
            fill="transparent"
            onMouseEnter={() => setHover(i)}
            onMouseLeave={() => setHover(null)}
            onTouchStart={() => setHover(i)}
          />
        ))}
      </svg>
      {hp && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg bg-ink-900 px-2.5 py-1.5 text-xs text-white shadow-lg print:hidden"
          style={{ left: `${(x(hover!) / W) * 100}%`, top: 40, transform: `translateX(${hover! > points.length / 2 ? "-105%" : "5%"})` }}
        >
          <p className="font-semibold">{hp.label}</p>
          <p>{hp.value === null ? "No data" : format(hp.value)}</p>
          {hp.note && <p className="text-ink-300">{hp.note}</p>}
        </div>
      )}
    </figure>
  );
}
