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
import {
  ChamberLog,
  Category,
  testsByCategory,
  phaseDistribution,
  computeKpis,
} from "../../data";
import { KpiId } from "../KpiCards";
import StatusPanel from "../StatusPanel";
import { Card, COLORS, PHASE_COLOR, ProgressBar } from "../ui";

export default function TestStatusTab({
  tests,
  onOpenCategory,
  activeKpi,
  selectNonce = 0,
}: {
  tests: ChamberLog[];
  onOpenCategory: (c: Category) => void;
  activeKpi?: KpiId | null;
  selectNonce?: number;
}) {
  const byCat = testsByCategory(tests);
  const dist = phaseDistribution(tests);
  const kpis = computeKpis(tests);

  // schedule health = % of tests not overrunning
  const health = tests.length
    ? Math.round(((tests.length - kpis.overrun) / tests.length) * 100)
    : 100;
  const gaugeData = [{ name: "health", value: health, fill: health > 80 ? COLORS.green : health > 60 ? COLORS.amber : COLORS.red }];

  return (
    <div className="space-y-4">
      {/* charts row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Tests by Category" subtitle="Stacked by lifecycle phase" className="lg:col-span-1">
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={byCat} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef1f5" />
              <XAxis dataKey="short" tick={{ fontSize: 11, fill: "#64748b" }} interval={0} angle={-12} dy={8} height={40} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
              <Bar dataKey="Plan Approval" stackId="a" fill={PHASE_COLOR["Plan Approval"]} radius={[0, 0, 0, 0]} />
              <Bar dataKey="Running" stackId="a" fill={PHASE_COLOR["Running"]} />
              <Bar dataKey="Report Approval" stackId="a" fill={PHASE_COLOR["Report Approval"]} />
              <Bar dataKey="Completed" stackId="a" fill={PHASE_COLOR["Completed"]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card title="Lifecycle Distribution" subtitle="All tests by phase">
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

        <Card title="Schedule Health" subtitle="% of tests on schedule">
          <div className="relative">
            <ResponsiveContainer width="100%" height={240}>
              <RadialBarChart
                innerRadius="70%"
                outerRadius="100%"
                data={gaugeData}
                startAngle={210}
                endAngle={-30}
              >
                <RadialBar background={{ fill: "#eef1f5" }} dataKey="value" cornerRadius={20} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold text-slate-800">{health}</span>
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                on schedule
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* category cards + approval queue */}
      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <Card title="Category Overview" subtitle="Click-through to category manager view">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {byCat.map((c) => {
                const pending = c["Plan Approval"] + c["Report Approval"];
                const healthPct = c.total ? Math.round(((c.total - c.overrun) / c.total) * 100) : 100;
                return (
                  <div
                    key={c.category}
                    onClick={() => onOpenCategory(c.category)}
                    className="group cursor-pointer rounded-xl border border-slate-200 p-3 transition hover:border-blue-300 hover:bg-blue-50/30"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-700">{c.category}</span>
                      <ChevronRight className="h-4 w-4 text-slate-300 group-hover:text-blue-500" />
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <div>
                        <div className="text-lg font-extrabold text-blue-600">{c.Running}</div>
                        <div className="text-[10px] text-slate-400">running</div>
                      </div>
                      <div>
                        <div className="text-lg font-extrabold text-red-500">{c.overrun}</div>
                        <div className="text-[10px] text-slate-400">overrun</div>
                      </div>
                      <div>
                        <div className="text-lg font-extrabold text-amber-500">{pending}</div>
                        <div className="text-[10px] text-slate-400">pending</div>
                      </div>
                    </div>
                    <div className="mt-2.5">
                      <div className="mb-1 flex justify-between text-[10px] text-slate-400">
                        <span>schedule health</span>
                        <span className="font-bold">{healthPct}%</span>
                      </div>
                      <ProgressBar value={healthPct} danger={healthPct < 60} />
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>

        <div className="xl:col-span-2">
          <StatusPanel tests={tests} activeKpi={activeKpi} selectNonce={selectNonce} />
        </div>
      </div>
    </div>
  );
}
