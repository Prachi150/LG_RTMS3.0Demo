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
  RadialBarChart,
  RadialBar,
} from "recharts";
import { ChevronRight } from "lucide-react";
import { TestPlan, PHASES, plansByCategory, phaseDistribution, isOverdue, isWaiting, WAIT_TARGET_DAYS } from "./data";
import { KpiId } from "./KpiCards";
import StatusPanel from "./StatusPanel";
import { Card, COLORS, PHASE_COLOR, ProgressBar } from "./ui";

export default function TestStatusTab({
  plans,
  onOpenCategory,
  onOpen,
  activeKpi,
  selectNonce = 0,
}: {
  plans: TestPlan[];
  onOpenCategory: (c: string) => void;
  onOpen: (p: TestPlan) => void;
  activeKpi?: KpiId | null;
  selectNonce?: number;
}) {
  const byCat = plansByCategory(plans);
  const dist = phaseDistribution(plans).filter((d) => d.value > 0);

  // sign-off health = % of open sign-offs still inside the wait target
  const waiting = plans.filter(isWaiting);
  const health = waiting.length ? Math.round(((waiting.length - waiting.filter(isOverdue).length) / waiting.length) * 100) : 100;
  const gaugeData = [
    { name: "health", value: health, fill: health > 80 ? COLORS.green : health > 60 ? COLORS.amber : COLORS.red },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Plans by Category" subtitle="Stacked by lifecycle phase">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={byCat} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef1f5" />
              {/* tilted + truncated so long category names don't overlap; the tooltip shows the full name */}
              <XAxis
                dataKey="short"
                tick={{ fontSize: 11, fill: "#64748b" }}
                interval={0}
                angle={-35}
                textAnchor="end"
                height={56}
                tickFormatter={(v: string) => (v.length > 10 ? `${v.slice(0, 9)}…` : v)}
              />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }}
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

        <Card title="Lifecycle Distribution" subtitle="All test plans by phase">
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie data={dist} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                {dist.map((d) => (
                  <Cell key={d.name} fill={PHASE_COLOR[d.name]} />
                ))}
              </Pie>
              <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Sign-off Health" subtitle={`% of open sign-offs waiting ≤ ${WAIT_TARGET_DAYS} days (target to be confirmed)`}>
          <div className="relative">
            <ResponsiveContainer width="100%" height={240}>
              <RadialBarChart innerRadius="70%" outerRadius="100%" data={gaugeData} startAngle={210} endAngle={-30}>
                <RadialBar background={{ fill: "#eef1f5" }} dataKey="value" cornerRadius={20} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold text-slate-800">{health}</span>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">within target</span>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <Card title="Category Overview" subtitle="Click through to the category manager view">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {byCat.map((c) => (
                <div
                  key={c.category}
                  onClick={() => onOpenCategory(c.category)}
                  className="group cursor-pointer rounded-xl border border-slate-200 p-3 transition hover:border-blue-300 hover:bg-blue-50/30"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-700">{c.category}</span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      {c.total} {c.total === 1 ? "plan" : "plans"}
                      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-blue-500" />
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-lg font-extrabold text-amber-500">{c.waiting}</div>
                      <div className="text-[10px] text-slate-400">in sign-off</div>
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-blue-600">{c.Testing}</div>
                      <div className="text-[10px] text-slate-400">testing</div>
                    </div>
                    <div>
                      <div className="text-lg font-extrabold text-red-500">{c.overdue}</div>
                      <div className="text-[10px] text-slate-400">waiting &gt; {WAIT_TARGET_DAYS}d</div>
                    </div>
                  </div>
                  <div className="mt-2.5">
                    <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                      <span>sign-offs within target</span>
                      <span className="font-bold">{c.onTarget}%</span>
                    </div>
                    <ProgressBar value={c.onTarget} danger={c.onTarget < 60} />
                  </div>
                </div>
              ))}
              {byCat.length === 0 && (
                <div className="col-span-full py-10 text-center text-sm text-slate-400">No test plans match the current filters</div>
              )}
            </div>
          </Card>
        </div>

        <div className="xl:col-span-2">
          <StatusPanel plans={plans} activeKpi={activeKpi} selectNonce={selectNonce} onOpen={onOpen} />
        </div>
      </div>
    </div>
  );
}
