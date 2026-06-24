import { useMemo, useState } from "react";
import { ArrowLeft, LayoutGrid, TrendingUp, RotateCcw, ChevronDown } from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Legend,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  ALL_TESTS,
  applyFilters,
  Category,
  computeKpis,
  Filters,
  Purpose,
  PURPOSES,
  phaseDistribution,
  fmtDate,
  daysLeft,
} from "../data";
import { Card, PHASE_COLOR, ProgressBar, StatusBadge } from "./ui";
import KpiCards, { KpiId } from "./KpiCards";
import TimelineRiskTab, { RiskFocus } from "./tabs/TimelineRiskTab";
import InsightsBar from "./InsightsBar";
import StatusPanel from "./StatusPanel";

const KPI_FOCUS: Partial<Record<KpiId, RiskFocus>> = {
  overrun: "overrun",
  completingThisWeek: "completing",
  avgApprovalLeadHrs: "approvals",
};

export default function CategoryDashboard({
  category,
  purpose,
  model,
  onBack,
}: {
  category: Category;
  purpose: Filters["purpose"];
  model: Filters["model"];
  onBack: () => void;
}) {
  const [tab, setTab] = useState<"status" | "timeline">("status");
  const [activeKpi, setActiveKpi] = useState<KpiId | null>(null);
  const [riskFocus, setRiskFocus] = useState<RiskFocus>(null);
  const [focusNonce, setFocusNonce] = useState(0);

  // category is locked; the manager can filter within it (seeded from the overview)
  const [modelF, setModelF] = useState<Filters["model"]>(model);
  const [purposeF, setPurposeF] = useState<Filters["purpose"]>(purpose);
  const [startedWithin, setStartedWithin] = useState<Filters["startedWithin"]>(0);

  // models that actually exist in this category
  const catModels = useMemo(
    () =>
      Array.from(
        new Set(ALL_TESTS.filter((t) => t.category === category).map((t) => t.model))
      ).sort(),
    [category]
  );

  const tests = useMemo(
    () =>
      applyFilters(ALL_TESTS, {
        category,
        model: modelF,
        purpose: purposeF,
        startedWithin,
      }).sort((a, b) => b.overrunDays - a.overrunDays || b.progress - a.progress),
    [category, modelF, purposeF, startedWithin]
  );

  const kpis = computeKpis(tests);
  const dist = phaseDistribution(tests).filter((d) => d.value > 0);
  const filtersActive = modelF !== "All" || purposeF !== "All" || startedWithin !== 0;

  const focusRisk = (focus: RiskFocus) => {
    if (!focus) return;
    setTab("timeline");
    setRiskFocus(focus);
    setFocusNonce((n) => n + 1);
  };

  const onSelectKpi = (id: KpiId) => {
    setActiveKpi(id);
    const focus = KPI_FOCUS[id] ?? null;
    if (focus) {
      focusRisk(focus);
    } else {
      setTab("status");
      setFocusNonce((n) => n + 1); // re-trigger the status panel scroll/glow
    }
  };

  const tabBtn = (id: "status" | "timeline", icon: React.ReactNode, label: string) => (
    <button
      onClick={() => setTab(id)}
      className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
        tab === id ? "bg-blue-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="space-y-4">
      {/* breadcrumb / header + scoped tabs */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-600 shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          All Categories
        </button>
        <div>
          <h2 className="text-lg font-extrabold text-slate-800">{category}</h2>
          <p className="text-xs text-slate-400">
            Category Manager view · {tests.length} tests · category locked
          </p>
        </div>
        <div className="ml-auto flex items-center gap-1 rounded-xl bg-slate-50 p-1">
          {tabBtn("status", <LayoutGrid className="h-4 w-4" />, "Test Status")}
          {tabBtn("timeline", <TrendingUp className="h-4 w-4" />, "Schedule & Risk")}
        </div>
      </div>

      {/* scoped filters — category is locked, the rest are editable here */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-500">
          Category: {category} · locked
        </span>
        <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-0.5">
          {([0, 7, 30, 90] as const).map((v) => (
            <button
              key={v}
              onClick={() => setStartedWithin(v)}
              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                startedWithin === v ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-100"
              }`}
            >
              {v === 0 ? "All" : `${v}D`}
            </button>
          ))}
        </div>
        <CatSelect
          label="Model"
          value={modelF}
          onChange={setModelF}
          options={[{ v: "All", t: "All models" }, ...catModels.map((m) => ({ v: m, t: m }))]}
        />
        <CatSelect<Purpose | "All">
          label="Purpose"
          value={purposeF}
          onChange={setPurposeF}
          options={[{ v: "All", t: "All purposes" }, ...PURPOSES.map((p) => ({ v: p, t: p }))]}
        />
        {filtersActive && (
          <button
            onClick={() => {
              setModelF("All");
              setPurposeF("All");
              setStartedWithin(0);
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <InsightsBar tests={tests} onFocus={focusRisk} />

      {/* full 8 KPI cards — same extensive set as the senior manager view */}
      <KpiCards kpis={kpis} active={activeKpi} onSelect={onSelectKpi} />

      {tab === "timeline" ? (
        <TimelineRiskTab tests={tests} focus={riskFocus} focusNonce={focusNonce} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
          {/* full test table */}
          <div className="xl:col-span-2">
            <Card title={`${category} — All Tests`} subtitle="Full detail for this category" className="h-full">
              <div className="max-h-[460px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="text-[10px] uppercase tracking-wide text-slate-400">
                      <th className="pb-2 font-semibold">Test / Model</th>
                      <th className="pb-2 font-semibold">Inspector</th>
                      <th className="pb-2 font-semibold">Chamber</th>
                      <th className="pb-2 font-semibold">Purpose</th>
                      <th className="pb-2 font-semibold">Progress</th>
                      <th className="pb-2 font-semibold">End</th>
                      <th className="pb-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tests.map((t) => (
                      <tr key={t.id} className="border-t border-slate-100 hover:bg-slate-50/60">
                        <td className="py-2.5">
                          <div className="font-bold text-slate-700">{t.id}</div>
                          <div className="text-[10px] text-slate-400">{t.model}</div>
                        </td>
                        <td className="py-2.5 text-slate-500">{t.inspector}</td>
                        <td className="py-2.5 text-slate-500">{t.chamber}</td>
                        <td className="py-2.5 text-slate-500">{t.purpose}</td>
                        <td className="py-2.5">
                          <div className="w-20">
                            <ProgressBar value={t.progress} danger={t.overrunDays > 0} />
                          </div>
                          <span className="text-[10px] text-slate-400">{t.progress}%</span>
                        </td>
                        <td className="py-2.5">
                          <div className="font-semibold text-slate-600">{fmtDate(t.plannedEnd)}</div>
                          {t.phase === "Running" && (
                            <div
                              className={`text-[10px] font-semibold ${
                                t.overrunDays > 0 ? "text-red-500" : "text-slate-400"
                              }`}
                            >
                              {t.overrunDays > 0 ? `+${t.overrunDays}d over` : `${daysLeft(t.plannedEnd)}d left`}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5">
                          <StatusBadge phase={t.phase} />
                        </td>
                      </tr>
                    ))}
                    {tests.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-400">
                          No tests match the current filters
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* right: distribution + queue */}
          <div className="space-y-4">
            <Card title="Lifecycle Distribution">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie data={dist} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                    {dist.map((d) => (
                      <Cell key={d.name} fill={PHASE_COLOR[d.name]} />
                    ))}
                  </Pie>
                  <Legend iconType="circle" wrapperStyle={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </Card>

            <StatusPanel tests={tests} activeKpi={activeKpi} selectNonce={focusNonce} />
          </div>
        </div>
      )}
    </div>
  );
}

function CatSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { v: T; t: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="appearance-none rounded-xl border border-slate-200 bg-white py-1.5 pl-3 pr-8 text-xs font-medium text-slate-700 hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
      >
        {options.map((o) => (
          <option key={o.v} value={o.v}>
            {label}: {o.t}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
    </div>
  );
}
