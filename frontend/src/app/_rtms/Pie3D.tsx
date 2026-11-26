import { useState } from "react";
import { COLORS, shade } from "./ui";

export interface Slice {
  name: string;
  value: number;
  color: string;
}

const TILT = 0.55; // ellipse height ÷ width: how far the donut is tipped back
const TAU = Math.PI * 2;

// Tilted donut with a visible wall. Angles run clockwise from 12 o'clock; on screen y grows downward,
// so the front (nearest) half of the ring is where sin(angle) > 0.
export default function Pie3D({
  data,
  onSelect,
  height = 230,
  unit = "plans",
}: {
  data: Slice[];
  onSelect?: (name: string) => void;
  height?: number;
  unit?: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const total = data.reduce((n, d) => n + d.value, 0);

  const W = 440; // room either side for the outside labels
  const R = 120;
  const r = 74;
  const depth = 22;
  const LABEL_GAP = 16; // leader length beyond the rim
  const LINE = 13; // minimum vertical spacing between labels on one side
  const cx = W / 2;
  const cy = (R + LABEL_GAP) * TILT + 28;
  const H = cy + (R + LABEL_GAP) * TILT + depth + 28;

  const pt = (a: number, rad: number, dy = 0) => `${cx + rad * Math.cos(a)},${cy + rad * TILT * Math.sin(a) + dy}`;
  const arc = (a0: number, a1: number, rad: number, sweep: 0 | 1, dy = 0) =>
    `A ${rad} ${rad * TILT} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} ${sweep} ${pt(sweep ? a1 : a0, rad, dy)}`;

  const slices = data
    .filter((d) => d.value > 0)
    .reduce<(Slice & { a0: number; a1: number })[]>((acc, d) => {
      const a0 = acc.length ? acc[acc.length - 1].a0 + (acc[acc.length - 1].value / total) * TAU : -Math.PI / 2;
      // a lone slice is drawn as an almost-closed ring so its arcs keep a start and an end
      acc.push({ ...d, a0, a1: a0 + Math.min((d.value / total) * TAU, TAU - 1e-4) });
      return acc;
    }, []);

  const clip = (a0: number, a1: number, lo: number, hi: number) => {
    const s = Math.max(a0, lo);
    const e = Math.min(a1, hi);
    return e > s ? [s, e] : null;
  };
  // outer wall faces the viewer on the front half; inner wall is seen through the hole on the back half
  const outerWall = (a0: number, a1: number) => {
    const c = clip(a0, a1, 0, Math.PI);
    if (!c) return null;
    const [s, e] = c;
    return `M ${pt(s, R)} ${arc(s, e, R, 1)} L ${pt(e, R, depth)} ${arc(s, e, R, 0, depth)} Z`;
  };
  const innerWalls = (a0: number, a1: number) =>
    [clip(a0, a1, -Math.PI / 2, 0), clip(a0, a1, Math.PI, (3 * Math.PI) / 2)]
      .filter((c): c is number[] => !!c)
      .map(([s, e]) => `M ${pt(s, r)} ${arc(s, e, r, 1)} L ${pt(e, r, depth)} ${arc(s, e, r, 0, depth)} Z`);
  const top = (a0: number, a1: number) => `M ${pt(a0, R)} ${arc(a0, a1, R, 1)} L ${pt(a1, r)} ${arc(a0, a1, r, 0)} Z`;

  const pct = (v: number) => Math.round((v / total) * 100);

  // Outside labels: anchored on the rim at each slice's middle (on the wall's face for the front half),
  // then spread apart so neighbouring small slices do not collide: back labels move up, away from
  // the ring, and front labels move down.
  const labels = slices.map((s) => {
    const m = (s.a0 + s.a1) / 2;
    const front = Math.sin(m) > 0;
    return {
      s,
      front,
      right: Math.cos(m) >= 0,
      ex: cx + R * Math.cos(m),
      ey: cy + R * TILT * Math.sin(m) + (front ? depth / 2 : 0),
      lx: cx + (R + LABEL_GAP) * Math.cos(m),
      ly: cy + (R + LABEL_GAP) * TILT * Math.sin(m) + (front ? depth : 0),
    };
  });
  for (const right of [true, false]) {
    const down = labels.filter((l) => l.right === right && l.front).sort((a, b) => a.ly - b.ly);
    down.forEach((l, i) => i && l.ly < down[i - 1].ly + LINE && (l.ly = down[i - 1].ly + LINE));
    const up = labels.filter((l) => l.right === right && !l.front).sort((a, b) => b.ly - a.ly);
    up.forEach((l, i) => i && l.ly > up[i - 1].ly - LINE && (l.ly = up[i - 1].ly - LINE));
  }
  // the hovered slice brightens; lifting it would open seams against its neighbours
  const tone = (s: Slice, amount: number) => shade(s.color, hover === s.name ? amount + 0.18 : amount);
  const handlers = (name: string) => ({
    onMouseEnter: () => setHover(name),
    onMouseLeave: () => setHover(null),
    onClick: () => onSelect?.(name),
    style: { cursor: onSelect ? "pointer" : undefined, transition: "fill 150ms" },
  });

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3" style={{ minHeight: height }}>
      {total === 0 ? (
        <p className="text-sm text-slate-500">No test plans in view</p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[420px]" role="img" aria-label={`Lifecycle distribution of ${total} ${unit}`}>
          {slices.map((s) =>
            innerWalls(s.a0, s.a1).map((d, i) => (
              <path key={`${s.name}-in-${i}`} d={d} fill={tone(s, -0.35)} {...handlers(s.name)} />
            ))
          )}
          {slices.map((s) => {
            const d = outerWall(s.a0, s.a1);
            return d && <path key={`${s.name}-out`} d={d} fill={tone(s, -0.22)} {...handlers(s.name)} />;
          })}
          {slices.map((s) => (
            <path key={`${s.name}-top`} d={top(s.a0, s.a1)} fill={tone(s, 0)} stroke="#fff" strokeWidth={1.5} {...handlers(s.name)} />
          ))}
          {labels.map(({ s, right, ex, ey, lx, ly }) => (
            <g key={`${s.name}-label`} pointerEvents="none">
              <path d={`M${ex},${ey} L${lx},${ly} h${right ? 6 : -6}`} fill="none" stroke={COLORS.muted} strokeWidth={1} />
              <text x={lx + (right ? 9 : -9)} y={ly} textAnchor={right ? "start" : "end"} dominantBaseline="central" fontSize={11.5}>
                <tspan fontWeight={700} fill={COLORS.ink}>
                  {s.value}
                </tspan>
                <tspan fill={COLORS.muted}> ({pct(s.value)}%)</tspan>
              </text>
            </g>
          ))}
          {/* total on the visible floor of the hole, below the back inner wall */}
          <text x={cx} y={cy + r * TILT * 0.3} textAnchor="middle" pointerEvents="none">
            <tspan x={cx} fontSize={17} fontWeight={700} fill={COLORS.ink}>
              {total}
            </tspan>
            <tspan x={cx} dy="1.3em" fontSize={10.5} fill={COLORS.muted}>
              {unit}
            </tspan>
          </text>
        </svg>
      )}
      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1">
        {data
          .filter((d) => d.value > 0)
          .map((d) => (
            <button
              key={d.name}
              type="button"
              onClick={() => onSelect?.(d.name)}
              onMouseEnter={() => setHover(d.name)}
              onMouseLeave={() => setHover(null)}
              className="flex items-center gap-1.5 rounded-md px-1 text-[13px] hover:bg-slate-50"
              style={{ color: d.color }}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: d.color }} />
              {d.name}
              <span className="tabular-nums text-slate-500">
                {d.value} ({pct(d.value)}%)
              </span>
            </button>
          ))}
      </div>
    </div>
  );
}
