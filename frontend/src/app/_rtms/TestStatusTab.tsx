import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LabelList,
} from "recharts";
import { ChevronRight } from "lucide-react";
import { TestPlan, PHASES, plansByCategory, WAIT_TARGET_DAYS } from "./data";
import { KpiId, PANEL_KPIS } from "./KpiCards";
import StatusPanel from "./StatusPanel";
import { AXIS_TICK, Bar3D, Card, COLORS, PHASE_COLOR, Pager, Tip, TOOLTIP_STYLE, Truncate, usePaged } from "./ui";

const OVERALL = "\u0000overall"; // the overall bar's key; cannot collide with a category name

type LabelProps = { x?: number | string; y?: number | string; width?: number | string; height?: number | string; value?: number | string; index?: number };
const num = (v: number | string | undefined) => Number(v ?? 0);

// Hover card for one bar: its total, then only the phases it actually has.
function CategoryTip({ active, payload }: { active?: boolean; payload?: { payload?: Record<string, number | string> }[] }) {
  const row = payload?.[0]?.payload;
  if (!active || !row) return null;
  const name = row.category === OVERALL ? "All categories" : String(row.category);
  const phases = PHASES.filter((ph) => Number(row[ph]) > 0);
  return (
    <div style={TOOLTIP_STYLE} className="bg-white px-3 py-2">
      <div className="font-semibold text-slate-900">
        {name} · {row.total} plan{row.total === 1 ? "" : "s"}
      </div>
      {phases.length ? (
        <ul className="mt-1 space-y-0.5">
          {phases.map((ph) => (
            <li key={ph} className="flex items-center gap-2 text-slate-700">
              <span className="h-2 w-2 rounded-sm" style={{ background: PHASE_COLOR[ph] }} />
              <span className="flex-1">{ph}</span>
              <span className="font-semibold tabular-nums">{row[ph]}</span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-0.5 text-slate-500">No plans in this period</div>
      )}
    </div>
  );
}

// A segment's count, centred on its front face when the segment is tall enough to hold it.
function SegmentCount({ x, y, width, height, value }: LabelProps) {
  if (!num(value) || num(height) < 14) return null;
  return (
    <text
      x={num(x) + num(width) / 2}
      y={num(y) + num(height) / 2}
      textAnchor="middle"
      dominantBaseline="central"
      fontSize={12}
      fontWeight={700}
      fill="#fff"
      pointerEvents="none"
    >
      {value}
    </text>
  );
}

export default function TestStatusTab({
  plans,
  listedCategories = [],
  onOpenCategory,
  onClosePanel,
  onOpen,
  activeKpi,
  selectNonce = 0,
}: {
  plans: TestPlan[];
  listedCategories?: string[]; // shown even with no plans in view
  onOpenCategory: (c: string) => void;
  onClosePanel: () => void;
  onOpen: (p: TestPlan) => void;
  activeKpi?: KpiId | null;
  selectNonce?: number;
}) {
  const byCat = plansByCategory(plans, listedCategories);
  // the overall bar sits first, beside the category-wise ones
  const overall = { ...plansByCategory(plans.map((p) => ({ ...p, category: OVERALL })))[0], short: "Overall" };
  const bars = plans.length ? [overall, ...byCat] : byCat;
  const cats = usePaged([...byCat].sort((a, b) => b.total - a.total), 6);
  // the status panel only opens from a KPI card that lists its plans
  const showPanel = !!activeKpi && PANEL_KPIS.includes(activeKpi);
  // total above each bar, clear of the 3D top face
  const BarTotal = ({ x, y, width, index }: LabelProps) => {
    const total = bars[index ?? -1]?.total;
    if (!total) return null;
    const d = Math.min(9, num(width) * 0.3);
    return (
      <text x={num(x) + num(width) / 2 + d / 2} y={num(y) - d - 6} textAnchor="middle" fontSize={13} fontWeight={700} fill={COLORS.ink} pointerEvents="none">
        {total}
      </text>
    );
  };

  return (
    <div className="space-y-4">
      {showPanel && (
        <StatusPanel plans={plans} activeKpi={activeKpi} selectNonce={selectNonce} onOpen={onOpen} onClose={onClosePanel} />
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card title="Plans by Category" info="Overall and per category, split by phase. Click a category bar to open it">
          <div className="min-h-[17.5rem] flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={bars} margin={{ top: 28, right: 14, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                {/* tilted + truncated so long category names don't overlap; the tooltip shows the full name */}
                <XAxis
                  dataKey="short"
                  tick={AXIS_TICK}
                  interval={0}
                  angle={-35}
                  textAnchor="end"
                  height={60}
                  tickFormatter={(v: string) => (v.length > 10 ? `${v.slice(0, 9)}…` : v)}
                />
                <YAxis tick={AXIS_TICK} allowDecimals={false} />
                <Tooltip cursor={{ fill: "#f1f5f9" }} content={<CategoryTip />} />
                {PHASES.map((ph, i) => (
                  <Bar
                    key={ph}
                    dataKey={ph}
                    stackId="a"
                    fill={PHASE_COLOR[ph]}
                    shape={<Bar3D />}
                    cursor="pointer"
                    onClick={(d: { payload?: { category?: string } }) => {
                      const c = d.payload?.category;
                      if (c && c !== OVERALL) onOpenCategory(c);
                    }}
                  >
                    <LabelList dataKey={ph} content={<SegmentCount />} />
                    {i === PHASES.length - 1 && <LabelList dataKey="total" content={<BarTotal />} />}
                  </Bar>
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          {/* what the colours mean; the number above a bar is its total, the numbers inside are per phase */}
          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-600">
            {PHASES.map((ph) => (
              <span key={ph} className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: PHASE_COLOR[ph] }} />
                {ph}
              </span>
            ))}
            <span className="text-slate-400">· number on top = total plans</span>
          </div>
        </Card>

        <Card title="Category Overview" info="Click a tile to open that category">
          {/* tiles share the panel's height (it matches the chart beside it); an odd last tile spans both columns */}
          <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2">
            {cats.rows.map((c, i) => {
              const wide = i === cats.rows.length - 1 && cats.rows.length % 2 === 1;
              return (
                <button
                  key={c.category}
                  onClick={() => onOpenCategory(c.category)}
                  className={`group flex flex-col items-stretch rounded-xl border border-slate-200 p-4 text-left transition hover:border-slate-300 hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
                    wide ? "sm:col-span-2" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <Truncate className="text-[1rem] font-bold text-slate-900">{c.category}</Truncate>
                    <span className="flex shrink-0 items-center gap-1 text-[0.875rem] text-slate-500">
                      {c.total} {c.total === 1 ? "plan" : "plans"}
                      {c.mp > 0 && (
                        <Tip tip="Plans with an LG_MP_ ID">· {c.mp} MP</Tip>
                      )}
                      <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700" />
                    </span>
                  </div>
                  {/* on the wide tile, keep the stat columns under the half-width tiles' columns */}
                  <div className={`mt-auto grid grid-cols-3 gap-2 pt-3 ${wide ? "sm:w-[calc(50%-23px)]" : ""}`}>
                    <Tip as="div" tip="Waiting for sign-off">
                      <div className="text-xl font-bold tabular-nums text-slate-900">{c.waiting}</div>
                      <div className="text-xs text-slate-500">in sign-off</div>
                    </Tip>
                    <Tip as="div" tip="Approved, being tested">
                      <div className="text-xl font-bold tabular-nums text-slate-900">{c.Testing}</div>
                      <div className="text-xs text-slate-500">testing</div>
                    </Tip>
                    <Tip as="div" tip={`Sign-offs waiting over ${WAIT_TARGET_DAYS} days`}>
                      <div className={`text-xl font-bold tabular-nums ${c.overdue ? "text-red-600" : "text-slate-900"}`}>{c.overdue}</div>
                      <div className="text-xs text-slate-500">waiting &gt; {WAIT_TARGET_DAYS}d</div>
                    </Tip>
                  </div>
                </button>
              );
            })}
            {byCat.length === 0 && (
              <div className="col-span-full py-14 text-center text-sm text-slate-500">No test plans match the current filters</div>
            )}
          </div>
          <Pager {...cats} noun="categories" />
        </Card>
      </div>
    </div>
  );
}
