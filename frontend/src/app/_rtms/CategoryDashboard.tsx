import { useMemo, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from "recharts";
import {
  TestPlan,
  applyFilters,
  computeKpis,
  countOptions,
  Dataset,
  DateRange,
  DEFAULT_FILTERS,
  Filters,
  knownStageSet,
  phaseDistribution,
  fmtDate,
  isOverdue,
  progressOf,
  stageOptions,
} from "./data";
import { Card, COLORS, EmptyRow, PHASE_COLOR, Pager, ProgressBar, StatusBadge, TD, TH, TOOLTIP_STYLE, TR, WaitPill, shortId, usePaged } from "./ui";
import KpiCards, { KpiId } from "./KpiCards";
import TimelineRiskTab, { RiskFocus } from "./TimelineRiskTab";
import InsightsBar from "./InsightsBar";
import StatusPanel from "./StatusPanel";
import { TAB_ITEMS, Tab } from "./TopBar";
import { FilterSelect, Segmented } from "./controls";
import DateRangePicker from "./DateRangePicker";

const KPI_FOCUS: Partial<Record<KpiId, RiskFocus>> = {
  overdue: "waiting",
  avgWait: "stages",
  rejected: "rejected",
};

export default function CategoryDashboard({
  allPlans,
  asOf,
  knownStages,
  category,
  supplier,
  range: initialRange,
  onBack,
  onOpen,
}: {
  allPlans: TestPlan[];
  asOf: Date;
  knownStages: Dataset["knownStages"];
  category: string;
  supplier: Filters["supplier"];
  range: DateRange;
  onBack: () => void;
  onOpen: (p: TestPlan) => void;
}) {
  const [tab, setTab] = useState<Tab>("status");
  const [activeKpi, setActiveKpi] = useState<KpiId | null>(null);
  const [riskFocus, setRiskFocus] = useState<RiskFocus>(null);
  const [focusNonce, setFocusNonce] = useState(0);

  // category is locked; the manager can filter within it (seeded from the overview)
  const [supplierF, setSupplierF] = useState<Filters["supplier"]>(supplier);
  const [stageF, setStageF] = useState<Filters["stage"]>([]);
  const [range, setRange] = useState<DateRange>(initialRange);

  const inCategory = useMemo(() => allPlans.filter((p) => p.category === category), [allPlans, category]);
  const known = useMemo(() => knownStageSet(knownStages), [knownStages]);
  const plans = useMemo(
    () =>
      applyFilters(inCategory, { category: [category], supplier: supplierF, stage: stageF, range }, asOf, known).sort(
        (a, b) => (b.waitingDays ?? -1) - (a.waitingDays ?? -1)
      ),
    [inCategory, category, supplierF, stageF, range, asOf, known]
  );
  const table = usePaged(plans, 10);

  const kpis = computeKpis(plans, asOf);
  const dist = phaseDistribution(plans).filter((d) => d.value > 0);
  const filtersActive = supplierF.length > 0 || stageF.length > 0 || range.preset !== DEFAULT_FILTERS.range.preset;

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={onBack}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          All categories
        </button>
        <div>
          <h2 className="text-xl font-bold text-slate-900">{category}</h2>
          <p className="text-[13px] text-slate-500">{plans.length} test plans</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        <Segmented value={tab} onChange={setTab} items={TAB_ITEMS} />
        <div className="mx-1 hidden h-6 w-px bg-slate-200 lg:block" />
        <DateRangePicker value={range} onChange={setRange} asOf={asOf} />
        <FilterSelect label="Supplier" value={supplierF} options={countOptions(inCategory, (p) => p.supplier)} onChange={setSupplierF} />
        <FilterSelect label="Stage" value={stageF} options={stageOptions(inCategory, knownStages)} onChange={setStageF} />
        {filtersActive && (
          <button
            onClick={() => {
              setSupplierF([]);
              setStageF([]);
              setRange(DEFAULT_FILTERS.range);
            }}
            className="ml-auto flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        )}
      </div>

      <InsightsBar plans={plans} asOf={asOf} onFocus={focusRisk} />

      <KpiCards kpis={kpis} active={activeKpi} onSelect={onSelectKpi} />

      {tab === "timeline" ? (
        <TimelineRiskTab plans={plans} asOf={asOf} range={range} onOpen={onOpen} focus={riskFocus} focusNonce={focusNonce} />
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <Card title={`${category} — all test plans`} className="xl:col-span-2">
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[760px] table-fixed text-left text-[13px]">
                <colgroup>
                  <col className="w-[26%]" />
                  <col className="w-[20%]" />
                  <col className="w-[18%]" />
                  <col className="w-[13%]" />
                  <col className="w-[10%]" />
                  <col className="w-[13%]" />
                </colgroup>
                <thead className="bg-slate-50">
                  <tr>
                    <th className={TH}>Plan / part</th>
                    <th className={TH}>Supplier</th>
                    <th className={TH}>Stage</th>
                    <th className={TH}>Tests done</th>
                    <th className={TH}>Submitted</th>
                    <th className={TH}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((p) => {
                    const pr = progressOf(p);
                    const open = p.phase === "Plan Approval" || p.phase === "Report Approval";
                    return (
                      <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={TR}>
                        <td className={TD}>
                          <div className="font-bold text-slate-900" title={p.id}>
                            {shortId(p.id)}
                          </div>
                          <div className="truncate text-slate-500">{p.partName || p.name}</div>
                        </td>
                        <td className={TD}>
                          <div className="truncate text-slate-700" title={p.supplier}>
                            {p.supplier || "—"}
                          </div>
                        </td>
                        <td className={TD}>
                          <div className="truncate font-semibold text-slate-800">{p.stage ?? "—"}</div>
                          {open && p.waitingDays !== null && (
                            <div className="mt-1">
                              <WaitPill days={p.waitingDays} overdue={isOverdue(p)} />
                            </div>
                          )}
                        </td>
                        <td className={TD}>
                          {pr.total === null && pr.done === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <>
                              <div className="w-20">
                                <ProgressBar value={pr.pct ?? 0} />
                              </div>
                              <span className="text-xs tabular-nums text-slate-500">
                                {pr.done}/{pr.total ?? "?"}
                              </span>
                            </>
                          )}
                        </td>
                        <td className={`${TD} tabular-nums text-slate-700`}>{fmtDate(p.submittedAt)}</td>
                        <td className={TD}>
                          <StatusBadge phase={p.phase} />
                        </td>
                      </tr>
                    );
                  })}
                  {plans.length === 0 && (
                    <EmptyRow cols={6}>
                      {inCategory.length === 0 ? `No ${category} test plans in the data yet` : "No test plans match the current filters"}
                    </EmptyRow>
                  )}
                </tbody>
              </table>
            </div>
            <Pager {...table} noun="plans" />
          </Card>

          <div className="flex flex-col gap-5">
            <Card title="Lifecycle Distribution">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={dist} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} stroke="none">
                    {dist.map((d) => (
                      <Cell key={d.name} fill={PHASE_COLOR[d.name]} />
                    ))}
                  </Pie>
                  <Legend iconType="circle" iconSize={9} wrapperStyle={{ fontSize: 13, color: COLORS.muted }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                </PieChart>
              </ResponsiveContainer>
            </Card>

            <StatusPanel plans={plans} activeKpi={activeKpi} selectNonce={focusNonce} onOpen={onOpen} className="flex-1" />
          </div>
        </div>
      )}
    </div>
  );
}
