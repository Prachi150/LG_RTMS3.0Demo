import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  Legend,
} from "recharts";
import { useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { TestPlan, PHASES, plansByCategory, phaseDistribution, WAIT_TARGET_DAYS, cumulativeByPhase, DateRange, resolveRange } from "./data";
import { KpiId, PHASE_KPI } from "./KpiCards";
import StatusPanel from "./StatusPanel";
import Pie3D from "./Pie3D";
import { AXIS_TICK, Bar3D, Card, COLORS, PHASE_COLOR, shade, Pager, Tip, TOOLTIP_STYLE, Truncate, usePaged } from "./ui";

type CategoryView = "category" | "cumulative";

export default function TestStatusTab({
  plans,
  asOf,
  range,
  listedCategories = [],
  onOpenCategory,
  onSelectKpi,
  onOpen,
  activeKpi,
  selectNonce = 0,
}: {
  plans: TestPlan[];
  asOf: Date;
  range: DateRange;
  listedCategories?: string[]; // shown even with no plans in view
  onOpenCategory: (c: string) => void;
  onSelectKpi: (id: KpiId) => void;
  onOpen: (p: TestPlan) => void;
  activeKpi?: KpiId | null;
  selectNonce?: number;
}) {
  const byCat = plansByCategory(plans, listedCategories);
  const dist = phaseDistribution(plans).filter((d) => d.value > 0);
  // opens on the cumulative overview; clicking it drills down to the category-wise split
  const [view, setView] = useState<CategoryView>("cumulative");
  const cumulative = view === "cumulative" ? cumulativeByPhase(plans, asOf, resolveRange(range, asOf)) : [];
  const cats = usePaged([...byCat].sort((a, b) => b.total - a.total), 6);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card
          title={view === "cumulative" ? "Plans · Cumulative" : "Plans by Category"}
          subtitle={view === "cumulative" ? "Click the chart to see it category-wise" : undefined}
          info={
            view === "category"
              ? "Plans per category, split by phase. Click a category bar to open it"
              : "Running total of plans submitted, week by week, split by their status today"
          }
          right={
            view === "category" && (
              <Tip
                as="button"
                tip="Back to the cumulative overview"
                onClick={() => setView("cumulative")}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Cumulative
              </Tip>
            )
          }
        >
          {view === "cumulative" ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart
                data={cumulative}
                margin={{ top: 14, right: 14, left: -14, bottom: 0 }}
                onClick={() => setView("category")}
                style={{ cursor: "pointer" }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                <XAxis dataKey="week" tick={AXIS_TICK} tickMargin={8} minTickGap={16} />
                <YAxis tick={AXIS_TICK} allowDecimals={false} />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  labelFormatter={(l, p) => `Up to the week of ${l} · ${p?.[0]?.payload?.total ?? 0} plans`}
                />
                <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 12, color: COLORS.muted }} />
                {PHASES.map((ph) => (
                  <Area
                    key={ph}
                    type="monotone"
                    dataKey={ph}
                    stackId="c"
                    stroke={shade(PHASE_COLOR[ph], -0.2)}
                    fill={PHASE_COLOR[ph]}
                    fillOpacity={0.85}
                  />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={byCat} margin={{ top: 14, right: 14, left: -14, bottom: 0 }}>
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
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: "#f1f5f9" }}
                  labelFormatter={(_, p) => p?.[0]?.payload?.category ?? ""}
                />
                {PHASES.map((ph) => (
                  <Bar
                    key={ph}
                    dataKey={ph}
                    stackId="a"
                    fill={PHASE_COLOR[ph]}
                    shape={<Bar3D />}
                    cursor="pointer"
                    onClick={(d: { payload?: { category?: string } }) => {
                      const c = d.payload?.category;
                      if (c) onOpenCategory(c);
                    }}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card title="Lifecycle Distribution" info="Plans in each lifecycle phase. Click a slice to see those plans">
          <Pie3D
            height={260}
            data={dist.map((d) => ({ name: d.name, value: d.value, color: PHASE_COLOR[d.name] }))}
            onSelect={(name) => onSelectKpi(PHASE_KPI[name])}
          />
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <Card
          title="Category Overview"
          info="Click a tile to open that category"
          className="xl:col-span-3"
        >
          {/* tiles share the panel's height (it matches the queue beside it); an odd last tile spans both columns */}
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
                    <Truncate className="text-[15px] font-bold text-slate-900">{c.category}</Truncate>
                    <span className="flex shrink-0 items-center gap-1 text-[13px] text-slate-500">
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

        <StatusPanel plans={plans} activeKpi={activeKpi} selectNonce={selectNonce} onOpen={onOpen} className="xl:col-span-2" />
      </div>
    </div>
  );
}
