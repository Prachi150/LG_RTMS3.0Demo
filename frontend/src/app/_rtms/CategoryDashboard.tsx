import { useMemo, useState } from "react";
import { ArrowLeft, LayoutGrid, TrendingUp, RotateCcw } from "lucide-react";
import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from "recharts";
import {
  TestPlan,
  applyFilters,
  computeKpis,
  Filters,
  phaseDistribution,
  fmtDate,
  options,
  isOverdue,
  progressOf,
} from "./data";
import { Card, PHASE_COLOR, ProgressBar, StatusBadge, shortId } from "./ui";
import KpiCards, { KpiId } from "./KpiCards";
import TimelineRiskTab, { RiskFocus } from "./TimelineRiskTab";
import InsightsBar from "./InsightsBar";
import StatusPanel from "./StatusPanel";
import { RangeButtons, Select } from "./TopBar";

const KPI_FOCUS: Partial<Record<KpiId, RiskFocus>> = {
  overdue: "waiting",
  avgWait: "stages",
  rejected: "rejected",
};

export default function CategoryDashboard({
  allPlans,
  asOf,
  category,
  supplier,
  onBack,
  onOpen,
}: {
  allPlans: TestPlan[];
  asOf: Date;
  category: string;
  supplier: Filters["supplier"];
  onBack: () => void;
  onOpen: (p: TestPlan) => void;
}) {
  const [tab, setTab] = useState<"status" | "timeline">("status");
  const [activeKpi, setActiveKpi] = useState<KpiId | null>(null);
  const [riskFocus, setRiskFocus] = useState<RiskFocus>(null);
  const [focusNonce, setFocusNonce] = useState(0);

  // category is locked; the manager can filter within it (seeded from the overview)
  const [supplierF, setSupplierF] = useState<Filters["supplier"]>(supplier);
  const [stageF, setStageF] = useState<Filters["stage"]>("All");
  const [within, setWithin] = useState<Filters["submittedWithin"]>(0);

  const inCategory = useMemo(() => allPlans.filter((p) => p.category === category), [allPlans, category]);
  const plans = useMemo(
    () =>
      applyFilters(inCategory, { category, supplier: supplierF, stage: stageF, submittedWithin: within }, asOf).sort(
        (a, b) => (b.waitingDays ?? -1) - (a.waitingDays ?? -1)
      ),
    [inCategory, category, supplierF, stageF, within, asOf]
  );

  const kpis = computeKpis(plans, asOf);
  const dist = phaseDistribution(plans).filter((d) => d.value > 0);
  const filtersActive = supplierF !== "All" || stageF !== "All" || within !== 0;

  const focusRisk = (focus: RiskFocus) => {
    if (!focus) return;
    setTab("timeline");
    setRiskFocus(focus);
    setFocusNonce((n) => n + 1);
  };

  const onSelectKpi = (id: KpiId) => {
    setActiveKpi(id);
    const focus = KPI_FOCUS[id] ?? null;
    if (focus) focusRisk(focus);
    else {
      setTab("status");
      setFocusNonce((n) => n + 1);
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
          <p className="text-xs text-slate-400">Category Manager view · {plans.length} test plans · category locked</p>
        </div>
        <div className="ml-auto flex items-center gap-1 rounded-xl bg-slate-50 p-1">
          {tabBtn("status", <LayoutGrid className="h-4 w-4" />, "Lifecycle Status")}
          {tabBtn("timeline", <TrendingUp className="h-4 w-4" />, "Approvals & Ageing")}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
        <span className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-500">Category: {category} · locked</span>
        <RangeButtons value={within} onChange={setWithin} />
        <Select label="Supplier" value={supplierF} options={options(inCategory, (p) => p.supplier)} onChange={setSupplierF} />
        <Select label="Stage" value={stageF} options={options(inCategory, (p) => p.stage)} onChange={setStageF} />
        {filtersActive && (
          <button
            onClick={() => {
              setSupplierF("All");
              setStageF("All");
              setWithin(0);
            }}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        )}
      </div>

      <InsightsBar plans={plans} asOf={asOf} onFocus={focusRisk} />

      <KpiCards kpis={kpis} active={activeKpi} onSelect={onSelectKpi} />

      {tab === "timeline" ? (
        <TimelineRiskTab plans={plans} asOf={asOf} onOpen={onOpen} focus={riskFocus} focusNonce={focusNonce} />
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-3">
          <div className="xl:col-span-2">
            <Card title={`${category} — All Test Plans`} subtitle="Click a plan for its full lifecycle" className="h-full">
              <div className="max-h-[460px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-white">
                    <tr className="text-[10px] uppercase tracking-wide text-slate-400">
                      <th className="pb-2 font-semibold">Plan / Part</th>
                      <th className="pb-2 font-semibold">Supplier</th>
                      <th className="pb-2 font-semibold">Stage</th>
                      <th className="pb-2 font-semibold">Tests done</th>
                      <th className="pb-2 font-semibold">Submitted</th>
                      <th className="pb-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {plans.map((p) => {
                      const pr = progressOf(p);
                      return (
                        <tr key={p.id} onClick={() => onOpen(p)} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50/60">
                          <td className="py-2.5">
                            <div className="font-bold text-slate-700" title={p.id}>
                              {shortId(p.id)}
                            </div>
                            <div className="max-w-[200px] truncate text-[10px] text-slate-400">{p.partName || p.name}</div>
                          </td>
                          <td className="max-w-[140px] truncate py-2.5 text-slate-500">{p.supplier || "—"}</td>
                          <td className="py-2.5">
                            <div className="font-semibold text-slate-600">{p.stage ?? "—"}</div>
                            {p.waitingDays !== null && (p.phase === "Plan Approval" || p.phase === "Report Approval") && (
                              <div className={`text-[10px] font-semibold ${isOverdue(p) ? "text-red-500" : "text-slate-400"}`}>
                                waiting {p.waitingDays}d
                              </div>
                            )}
                          </td>
                          <td className="py-2.5">
                            {pr.total === null && pr.done === 0 ? (
                              <span className="text-slate-300">—</span>
                            ) : (
                              <>
                                <div className="w-20">
                                  <ProgressBar value={pr.pct ?? 0} />
                                </div>
                                <span className="text-[10px] text-slate-400">
                                  {pr.done}/{pr.total ?? "?"}
                                </span>
                              </>
                            )}
                          </td>
                          <td className="py-2.5 font-semibold text-slate-600">{fmtDate(p.submittedAt)}</td>
                          <td className="py-2.5">
                            <StatusBadge phase={p.phase} />
                          </td>
                        </tr>
                      );
                    })}
                    {plans.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-slate-400">
                          No test plans match the current filters
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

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

            <StatusPanel plans={plans} activeKpi={activeKpi} selectNonce={focusNonce} onOpen={onOpen} />
          </div>
        </div>
      )}
    </div>
  );
}
