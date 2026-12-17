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
import { BarChart3, ChevronRight, LayoutGrid } from "lucide-react";
import { TestPlan, PHASES, isOverdue, isWaiting, plansByCategory, WAIT_TARGET_DAYS } from "./data";
import { ListView } from "./PlanList";
import StageApprovals from "./StageApprovals";
import CategoryIcon from "./CategoryIcon";
import { RecommendationsCard } from "./InsightsBar";
import { RiskFocus } from "./TimelineRiskTab";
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
      fontSize="0.8125rem"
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
  asOf,
  onFocus,
  onViewAll,
  listedCategories = [],
  onOpenCategory,
  onList,
  side,
}: {
  plans: TestPlan[];
  asOf: Date;
  onFocus: (f: RiskFocus) => void; // a recommendation opens its view in Approvals & Ageing
  onViewAll: () => void;
  listedCategories?: string[]; // shown even with no plans in view
  onOpenCategory: (c: string) => void;
  onList: (v: ListView) => void; // the plans behind a number, in a modal
  // MP only: the ERRC actions sit beside the chart and the sign-off stage table moves down beside the
  // category tiles, in the recommendations' place (they show as a one-line bar instead)
  side?: React.ReactNode;
}) {
  const byCat = plansByCategory(plans, listedCategories);
  // the overall bar sits first, beside the category-wise ones
  const overall = { ...plansByCategory(plans.map((p) => ({ ...p, category: OVERALL })))[0], short: "Overall" };
  const bars = plans.length ? [overall, ...byCat] : byCat;
  const cats = usePaged([...byCat].sort((a, b) => b.total - a.total), 6);
  // a category tile's figures, each opening its plans
  const tileStats = (category: string) => [
    { key: "waiting", label: "in sign-off", tip: "Waiting for sign-off", pick: (p: TestPlan) => p.category === category && isWaiting(p) },
    { key: "Testing", label: "testing", tip: "Approved, being tested", pick: (p: TestPlan) => p.category === category && p.phase === "Testing" },
    {
      key: "overdue",
      label: `waiting > ${WAIT_TARGET_DAYS}d`,
      tip: `Sign-offs waiting over ${WAIT_TARGET_DAYS} days`,
      pick: (p: TestPlan) => p.category === category && isOverdue(p),
    },
  ] as const;
  // a click anywhere in a bar's column: the Overall bar lists every plan in view, a category bar opens it
  const openColumn = (i: number | undefined) => {
    const c = i === undefined ? undefined : bars[i]?.category;
    if (!c) return;
    if (c !== OVERALL) return onOpenCategory(c);
    onList({
      title: "All categories",
      subtitle: `Every test plan in view, ${PHASES.filter((ph) => overall[ph]).map((ph) => `${overall[ph]} ${ph.toLowerCase()}`).join(" · ")}. Click a plan for its full details`,
      pick: () => true,
    });
  };
  // total above each bar, clear of the 3D top face
  const BarTotal = ({ x, y, width, index }: LabelProps) => {
    const total = bars[index ?? -1]?.total;
    if (!total) return null;
    const d = Math.min(9, num(width) * 0.3);
    return (
      <text x={num(x) + num(width) / 2 + d / 2} y={num(y) - d - 6} textAnchor="middle" fontSize="0.875rem" fontWeight={700} fill={COLORS.ink} pointerEvents="none">
        {total}
      </text>
    );
  };

  return (
    <div className="space-y-4">

      {/* row 1: chart beside the sign-off stage table. A minimum height, not a fixed one: when the stage table
          needs more room the row grows (and the page text shrinks to fit), it never spills into the row below */}
      <div className="grid grid-cols-1 gap-4 lg:min-h-[22.75rem] lg:grid-cols-12">
        <Card
          className="lg:col-span-7"
          icon={<BarChart3 />}
          title="Plans by Category"
          info="Overall and per category, split by phase. Click the Overall bar to list every plan, or a category bar to open that category"
          right={
            // what the colours mean; the number above a bar is its total, the numbers inside are per phase
            <div className="flex flex-wrap items-center justify-end gap-x-3.5 gap-y-1 pt-1 text-xs text-slate-600">
              {PHASES.map((ph) => (
                <span key={ph} className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: PHASE_COLOR[ph] }} />
                  {ph}
                </span>
              ))}
            </div>
          }
        >
          {/* the chart is laid over its box (absolute) so its last drawn size never props the card open: after a
              resize or a text re-fit the box sets the size and the chart follows */}
          <div className="relative min-h-[15rem] flex-1">
            <div className="absolute inset-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={bars}
                  margin={{ top: 24, right: 14, left: -14, bottom: 0 }}
                  className="cursor-pointer"
                  onClick={(state: { activeTooltipIndex?: number } | null) => openColumn(state?.activeTooltipIndex)}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                  {/* short codes (RAC, MWO…) sit flat in a band just tall enough for them; a long name (a category
                      without a code) is cut short, the tooltip shows it in full */}
                  <XAxis
                    dataKey="short"
                    tick={AXIS_TICK}
                    interval={0}
                    height={26}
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
                    >
                      <LabelList dataKey={ph} content={<SegmentCount />} />
                      {i === PHASES.length - 1 && <LabelList dataKey="total" content={<BarTotal />} />}
                    </Bar>
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        <div className="min-h-0 lg:col-span-5 [&>*]:h-full">
          {side ?? <StageApprovals plans={plans} onList={onList} />}
        </div>
      </div>

      {/* row 2: category tiles beside the AI recommendations */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card
          className="lg:col-span-8"
          icon={<LayoutGrid />}
          title="Category Overview"
          info="Click a tile to open that category, or one of its numbers to list those plans"
        >
          <div className="grid flex-1 auto-rows-fr grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {cats.rows.map((c) => (
              // a click anywhere on the tile opens the category (the "N plans" pill is its keyboard button);
              // each number opens just its plans instead
              <div
                key={c.category}
                onClick={() => onOpenCategory(c.category)}
                className="group flex cursor-pointer flex-col items-stretch rounded-xl border border-slate-200 p-3.5 text-left transition hover:border-blue-200 hover:bg-blue-50/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex min-w-0 items-center gap-2">
                    <CategoryIcon category={c.category} className="h-5 w-5 shrink-0 text-blue-700" />
                    <Truncate className="text-[1rem] font-bold text-slate-900">{c.category}</Truncate>
                  </span>
                  <Tip
                    as="button"
                    tip={c.mp > 0 ? `Open ${c.category} · ${c.mp} of them MP plans` : `Open ${c.category}`}
                    className="flex shrink-0 items-center gap-0.5 rounded-full bg-blue-50 py-0.5 pl-2.5 pr-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                  >
                    {c.total} {c.total === 1 ? "plan" : "plans"}
                    <ChevronRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </Tip>
                </div>
                <div className="mt-auto grid grid-cols-3 gap-2 pt-3">
                  {tileStats(c.category).map((st) => {
                    const n = c[st.key];
                    const red = st.key === "overdue" && n > 0;
                    return (
                      <Tip
                        key={st.key}
                        as="button"
                        tip={n ? `${st.tip} · click to see ${n === 1 ? "it" : `these ${n}`}` : st.tip}
                        onClick={(e) => {
                          if (!n) return; // nothing to list: the click opens the category like the rest of the tile
                          e.stopPropagation();
                          onList({ title: `${c.category} · ${st.label}`, subtitle: `${st.tip}. Click a plan for its full details`, pick: st.pick });
                        }}
                        className="group/stat -m-1.5 rounded-lg p-1.5 text-left transition hover:bg-white hover:shadow-[0_1px_3px_rgba(15,23,42,0.12)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                      >
                        <div className={`text-xl font-bold tabular-nums transition ${red ? "text-red-600" : "text-slate-900"} ${n ? "group-hover/stat:text-blue-700" : ""}`}>
                          {n}
                        </div>
                        <div className="text-xs text-slate-500">{st.label}</div>
                      </Tip>
                    );
                  })}
                </div>
              </div>
            ))}
            {byCat.length === 0 && (
              <div className="col-span-full py-14 text-center text-sm text-slate-500">No test plans match the current filters</div>
            )}
          </div>
          {cats.pages > 1 && <Pager {...cats} noun="categories" />}
        </Card>

        <div className="lg:col-span-4 [&>*]:h-full">
          {side ? <StageApprovals plans={plans} onList={onList} /> : <RecommendationsCard plans={plans} asOf={asOf} onFocus={onFocus} onViewAll={onViewAll} />}
        </div>
      </div>
    </div>
  );
}
