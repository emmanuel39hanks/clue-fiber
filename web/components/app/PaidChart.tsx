"use client";

import { useMemo, useRef, useState, type MouseEvent } from "react";
import { formatCkb } from "@/lib/format";

type Point = { at: number; value: number };

function bezier(points: { x: number; y: number }[]): string {
  if (points.length < 2) return "";
  let d = `M ${points[0]!.x},${points[0]!.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(i - 1, 0)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(i + 2, points.length - 1)]!;
    d += ` C ${p1.x + (p2.x - p0.x) / 6},${p1.y + (p2.y - p0.y) / 6} ${p2.x - (p3.x - p1.x) / 6},${p2.y - (p3.y - p1.y) / 6} ${p2.x},${p2.y}`;
  }
  return d;
}

const fmt = (ms: number, spanMs: number) =>
  new Date(ms).toLocaleString(
    "en",
    spanMs < 3_600_000 ? { hour: "2-digit", minute: "2-digit", second: "2-digit" } : spanMs < 86_400_000 ? { hour: "2-digit", minute: "2-digit" } : { month: "short", day: "numeric" },
  );
const PAD = { top: 20, right: 20, bottom: 36, left: 64 };

/** Cumulative CKB paid to owners, one point per payout. Real data from the engine. */
export function PaidChart({ data, width = 900, height = 300, color = "#6E98FB" }: { data: Point[]; width?: number; height?: number; color?: string }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const w = width - PAD.left - PAD.right;
  const h = height - PAD.top - PAD.bottom;

  const { pts, max, line, area } = useMemo(() => {
    const maxV = Math.max(...data.map((d) => d.value), 1);
    const t0 = data[0]?.at ?? 0;
    const span = (data[data.length - 1]?.at ?? 1) - t0 || 1;
    // Half by time, half by order, so bursts of payouts stay readable.
    const p = data.map((d, i) => ({
      x: PAD.left + (((d.at - t0) / span + i / Math.max(data.length - 1, 1)) / 2) * w,
      y: PAD.top + h - (d.value / maxV) * h,
    }));
    const l = bezier(p);
    const a = l ? `${l} L ${p[p.length - 1]!.x},${PAD.top + h} L ${p[0]!.x},${PAD.top + h} Z` : "";
    return { pts: p, max: maxV, line: l, area: a };
  }, [data, w, h]);

  const spanMs = (data[data.length - 1]?.at ?? 0) - (data[0]?.at ?? 0);
  const time = (ms: number) => fmt(ms, spanMs);
  const grid = [0, 1, 2, 3, 4].map((i) => ({ y: PAD.top + h - (i / 4) * h, label: formatCkb((max * i) / 4, false) }));
  const xIdx = data.length <= 5 ? data.map((_, i) => i) : [0, 1, 2, 3, 4].map((i) => Math.round((i / 4) * (data.length - 1)));

  // Time labels: skip repeats and labels that would touch, and keep the edge labels inside the chart.
  const xTicks: { i: number; x: number; label: string; anchor: "start" | "middle" | "end" }[] = [];
  for (const i of xIdx) {
    const x = pts[i]!.x;
    const label = time(data[i]!.at);
    const prev = xTicks[xTicks.length - 1];
    if (prev && (prev.label === label || x - prev.x < 110)) continue;
    xTicks.push({ i, x, label, anchor: x > width - 70 ? "end" : x < PAD.left + 40 ? "start" : "middle" });
  }

  const onMove = (e: MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || pts.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * width;
    let best = 0;
    pts.forEach((p, i) => {
      if (Math.abs(p.x - mx) < Math.abs(pts[best]!.x - mx)) best = i;
    });
    setHover(best);
  };

  const hp = hover !== null ? pts[hover] : null;
  const hd = hover !== null ? data[hover] : null;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Paid to owners over time, reaching ${formatCkb(data[data.length - 1]?.value ?? 0)}`}
      onMouseMove={onMove}
      onMouseLeave={() => setHover(null)}
    >
      <defs>
        <linearGradient id="paid-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {grid.map((g) => (
        <g key={g.y}>
          <line x1={PAD.left} x2={width - PAD.right} y1={g.y} y2={g.y} stroke="rgba(0,0,0,0.06)" strokeDasharray="4 4" />
          <text x={PAD.left - 10} y={g.y + 4} textAnchor="end" fontSize="11" fill="rgba(0,0,0,0.4)">
            {g.label}
          </text>
        </g>
      ))}
      {xTicks.map((t) => (
        <text key={t.i} x={t.x} y={height - 10} textAnchor={t.anchor} fontSize="11" fill="rgba(0,0,0,0.4)">
          {t.label}
        </text>
      ))}
      <path d={area} fill="url(#paid-area)" />
      <path d={line} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
      {hp && hd && (
        <g>
          <line x1={hp.x} x2={hp.x} y1={PAD.top} y2={PAD.top + h} stroke="rgba(0,0,0,0.15)" />
          <circle cx={hp.x} cy={hp.y} r="5" fill="white" stroke={color} strokeWidth="2.5" />
          <g transform={`translate(${Math.min(Math.max(hp.x - 75, PAD.left), width - PAD.right - 150)},${Math.max(hp.y - 54, 4)})`}>
            <rect width="150" height="42" rx="10" fill="black" />
            <text x="12" y="18" fontSize="11" fill="rgba(255,255,255,0.6)">
              {fmt(hd.at, 0)}
            </text>
            <text x="12" y="33" fontSize="13" fontWeight="600" fill="white">
              {formatCkb(hd.value)} paid out
            </text>
          </g>
        </g>
      )}
    </svg>
  );
}
