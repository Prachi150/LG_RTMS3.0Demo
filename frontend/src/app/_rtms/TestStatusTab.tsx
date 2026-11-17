import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { ChevronRight } from "lucide-react";
import { TestPlan, PHASES, plansByCategory, phaseDistribution, WAIT_TARGET_DAYS } from "./data";
import { KpiId } from "./KpiCards";
import StatusPanel from "./StatusPanel";
import { AXIS_TICK, Card, COLORS, PHASE_COLOR, Pager, TOOLTIP_STYLE, usePaged } from "./ui";

export default function TestStatusTab({
  plans,
  listedCategories = [],
  onOpenCategory,
  onOpen,
  activeKpi,
  selectNonce = 0,
}: {
  plans: TestPlan[];
  listedCategories?: string[]; // shown even with no plans in view
  onOpenCategory: (c: string) => void;
  onOpen: (p: TestPlan) => void;
  activeKpi?: KpiId | null;
  selectNonce?: number;
}) {
  const byCat = plansByCategory(plans, listedCategories);
  const dist = phaseDistribution(plans).filter((d) => d.value > 0);
  const cats = usePaged([...byCat].sort((a, b) => b.total - a.total), 6);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card title="Plans by Category">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={byCat} margin={{ top: 6, right: 6, left: -14, bottom: 0 }}>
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
              {PHASES.map((ph, i) => (
                <Bar
                  key={ph}
                  dataKey={ph}
                  stackId="a"
                  fill={PHASE_COLOR[ph]}
                  radius={i === PHASES.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Lifecycle Distribution">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={dist} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={2} stroke="none">
                {dist.map((d) => (
                  <Cell key={d.name} fill={PHASE_COLOR[d.name]} />
                ))}
              </Pie>
              <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 13, color: COLORS.muted }} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
        <Card title="Category Overview" className="xl:col-span-3">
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
                    <span className="truncate text-[15px] font-bold text-slate-900">{c.category}</span>
                    <span className="flex shrink-0 items-center gap-1 text-[13px] text-slate-500">
                      {c.total} {c.total === 1 ? "plan" : "plans"}
                      {c.mp > 0 && ` · ${c.mp} MP`}
                      <ChevronRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-700" />
                    </span>
                  </div>
                  {/* on the wide tile, keep the stat columns under the half-width tiles' columns */}
                  <div className={`mt-auto grid grid-cols-3 gap-2 pt-3 ${wide ? "sm:w-[calc(50%-23px)]" : ""}`}>
                    <div>
                      <div className="text-xl font-bold tabular-nums text-slate-900">{c.waiting}</div>
                      <div className="text-xs text-slate-500">in sign-off</div>
                    </div>
                    <div>
                      <div className="text-xl font-bold tabular-nums text-slate-900">{c.Testing}</div>
                      <div className="text-xs text-slate-500">testing</div>
                    </div>
                    <div>
                      <div className={`text-xl font-bold tabular-nums ${c.overdue ? "text-red-600" : "text-slate-900"}`}>{c.overdue}</div>
                      <div className="text-xs text-slate-500">waiting &gt; {WAIT_TARGET_DAYS}d</div>
                    </div>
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
