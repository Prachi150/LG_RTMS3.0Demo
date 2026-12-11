import { useMemo, useState } from "react";
import { ArrowLeft, RotateCcw } from "lucide-react";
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
  planTypeOptions,
  PLAN_TYPES,
  fmtDate,
  isOverdue,
  progressOf,
  stageOptions,
} from "./data";
import { Card, EmptyRow, Pager, ProgressBar, StatusBadge, TD, TH, Tip, TR, Truncate, WaitPill, shortId, testsTip, usePaged } from "./ui";
import KpiCards, { KpiId, PANEL_KPIS } from "./KpiCards";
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
  planType,
  range: initialRange,
  onBack,
  onOpen,
}: {
  allPlans: TestPlan[];
  asOf: Date;
  knownStages: Dataset["knownStages"];
  category: string;
  supplier: Filters["supplier"];
  planType: Filters["planType"];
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
  const [planTypeF, setPlanTypeF] = useState<Filters["planType"]>(planType);
  const [stageF, setStageF] = useState<Filters["stage"]>([]);
  const [range, setRange] = useState<DateRange>(initialRange);

  const inCategory = useMemo(() => allPlans.filter((p) => p.category === category), [allPlans, category]);
  const known = useMemo(() => knownStageSet(knownStages), [knownStages]);
  const plans = useMemo(
    () =>
      applyFilters(inCategory, { category: [category], planType: planTypeF, supplier: supplierF, stage: stageF, range }, asOf, known).sort(
        (a, b) => (b.waitingDays ?? -1) - (a.waitingDays ?? -1)
      ),
    [inCategory, category, planTypeF, supplierF, stageF, range, asOf, known]
  );
  const table = usePaged(plans, 10);

  const kpis = computeKpis(plans, asOf);
  const filtersActive = planTypeF.length < PLAN_TYPES.length || supplierF.length > 0 || stageF.length > 0 || range.preset !== DEFAULT_FILTERS.range.preset;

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
          className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[0.875rem] font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          All categories
        </button>
        <div>
          <h2 className="text-xl font-bold text-slate-900">{category}</h2>
          <p className="text-[0.875rem] text-slate-500">{plans.length} test plans</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        <Segmented value={tab} onChange={setTab} items={TAB_ITEMS} />
        <div className="mx-1 hidden h-6 w-px bg-slate-200 lg:block" />
        <DateRangePicker value={range} onChange={setRange} asOf={asOf} />
        <FilterSelect noAll label="Plan Type" value={planTypeF} options={planTypeOptions(inCategory)} onChange={setPlanTypeF} />
        <FilterSelect label="Supplier" value={supplierF} options={countOptions(inCategory, (p) => p.supplier)} onChange={setSupplierF} />
        <FilterSelect label="Stage" value={stageF} options={stageOptions(inCategory, knownStages)} onChange={setStageF} />
        {filtersActive && (
          <Tip
            as="button"
            tip="Clear filters (back to This Week)"
            onClick={() => {
              setPlanTypeF([...PLAN_TYPES]);
              setSupplierF([]);
              setStageF([]);
              setRange(DEFAULT_FILTERS.range);
            }}
            className="ml-auto flex h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </Tip>
        )}
      </div>

      <InsightsBar plans={plans} asOf={asOf} onFocus={focusRisk} />

      <KpiCards kpis={kpis} active={activeKpi} onSelect={onSelectKpi} />

      {tab === "timeline" ? (
        <TimelineRiskTab plans={plans} asOf={asOf} range={range} onOpen={onOpen} focus={riskFocus} focusNonce={focusNonce} />
      ) : (
        <div className="space-y-5">
          {activeKpi && PANEL_KPIS.includes(activeKpi) && (
            <StatusPanel plans={plans} activeKpi={activeKpi} selectNonce={focusNonce} onOpen={onOpen} onClose={() => setActiveKpi(null)} />
          )}
          <Card title={`${category} — all test plans`} info="Click a row for full details">
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[760px] table-fixed text-left text-[0.875rem]">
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
                          <div className="font-bold text-slate-900">
                            <Tip tip={p.id}>{shortId(p.id)}</Tip>
                          </div>
                          <Truncate className="text-slate-500">{p.partName || p.name}</Truncate>
                        </td>
                        <td className={TD}>
                          <Truncate className="text-slate-700">{p.supplier || "—"}</Truncate>
                        </td>
                        <td className={TD}>
                          <Truncate className="font-semibold text-slate-800">{p.stage ?? "—"}</Truncate>
                          {open && p.waitingDays !== null && (
                            <div className="mt-1">
                              <WaitPill days={p.waitingDays} overdue={isOverdue(p)} />
                            </div>
                          )}
                        </td>
                        <td className={TD}>
                          {pr.total === null && pr.done === 0 ? (
                            <Tip tip="No test count, none done" className="text-slate-400">
                              —
                            </Tip>
                          ) : (
                            <Tip as="div" tip={testsTip(pr)} className="w-20">
                              <ProgressBar value={pr.pct ?? 0} />
                              <span className="text-xs tabular-nums text-slate-500">
                                {pr.done}/{pr.total ?? "?"}
                              </span>
                            </Tip>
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

        </div>
      )}
    </div>
  );
}
