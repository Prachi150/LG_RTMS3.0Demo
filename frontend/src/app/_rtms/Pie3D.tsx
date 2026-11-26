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

  const W = 320;
  const R = 120;
  const r = 74;
  const depth = 22;
  const cx = W / 2;
  const cy = R * TILT + 10;
  const H = cy + R * TILT + depth + 10;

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

  const shown = slices.find((s) => s.name === hover);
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
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-[340px]" role="img" aria-label={`Lifecycle distribution of ${total} ${unit}`}>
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
          {/* on the visible floor of the hole, below the back inner wall, where the hole is widest */}
          <text x={cx} y={cy + 2} textAnchor="middle" pointerEvents="none">
            <tspan x={cx} fontSize={18} fontWeight={700} fill={COLORS.ink}>
              {shown ? `${shown.value} · ${Math.round((shown.value / total) * 100)}%` : total}
            </tspan>
            <tspan x={cx} dy="1.35em" fontSize={10.5} fill={COLORS.muted}>
              {shown ? shown.name : unit}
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
              <span className="tabular-nums text-slate-500">{d.value}</span>
            </button>
          ))}
      </div>
    </div>
  );
}
