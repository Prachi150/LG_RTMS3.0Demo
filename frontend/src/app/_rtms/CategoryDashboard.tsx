import { useMemo, useState } from "react";
import { ArrowLeft, ListChecks, RotateCcw } from "lucide-react";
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
import { Card, EmptyRow, Pager, PlanCell, ProgressBar, StatusBadge, TD_DENSE, TH, Tip, TR, Truncate, WaitPill, testsTip, usePaged } from "./ui";
import KpiCards, { KpiId } from "./KpiCards";
import TimelineRiskTab, { RiskFocus } from "./TimelineRiskTab";
import InsightsBar from "./InsightsBar";
import DetailModal, { DetailView } from "./DetailModal";
import { TAB_ITEMS, Tab } from "./TopBar";
import { FilterSelect, Segmented } from "./controls";
import DateRangePicker from "./DateRangePicker";
import CategoryIcon from "./CategoryIcon";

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
  planOpen = false,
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
  planOpen?: boolean; // the plan drawer is open over the modal
}) {
  const [tab, setTab] = useState<Tab>("status");
  const [detail, setDetail] = useState<DetailView | null>(null);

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

  // KPI cards and recommendations open their list in a modal; the page itself never moves
  const focusRisk = (focus: RiskFocus) => focus && setDetail({ kind: "focus", focus });
  const onSelectKpi = (kpi: KpiId) => setDetail({ kind: "kpi", kpi });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Tip
          as="button"
          tip="Back to all categories"
          onClick={onBack}
          aria-label="All categories"
          className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Tip>
        <h2 className="mr-3 flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
          <CategoryIcon category={category} className="h-6 w-6 text-blue-700" />
          {category}
          <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
            {plans.length} {plans.length === 1 ? "plan" : "plans"}
          </span>
        </h2>
        <Segmented value={tab} onChange={setTab} items={TAB_ITEMS} />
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

      <KpiCards kpis={kpis} active={detail?.kind === "kpi" ? detail.kpi : null} onSelect={onSelectKpi} />

      {tab === "timeline" ? (
        <TimelineRiskTab plans={plans} asOf={asOf} range={range} onOpen={onOpen} planOpen={planOpen} />
      ) : (
        <div className="space-y-4">
          <Card icon={<ListChecks />} title={`${category} — all test plans`} info="Click a row for full details">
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
                        <td className={TD_DENSE}>
                          <PlanCell p={p} dense />
                        </td>
                        <td className={TD_DENSE}>
                          <Truncate className="text-slate-700">{p.supplier || "—"}</Truncate>
                        </td>
                        <td className={TD_DENSE}>
                          <div className="flex min-w-0 items-center gap-2">
                            <Truncate className="min-w-0 font-semibold text-slate-800">{p.stage ?? "—"}</Truncate>
                            {open && p.waitingDays !== null && <WaitPill days={p.waitingDays} overdue={isOverdue(p)} />}
                          </div>
                        </td>
                        <td className={TD_DENSE}>
                          {pr.total === null && pr.done === 0 ? (
                            <Tip tip="No test count, none done" className="text-slate-400">
                              —
                            </Tip>
                          ) : (
                            <Tip as="div" tip={testsTip(pr)} className="flex items-center gap-2">
                              <span className="w-14 shrink-0">
                                <ProgressBar value={pr.pct ?? 0} />
                              </span>
                              <span className="text-xs tabular-nums text-slate-500">
                                {pr.done}/{pr.total ?? "?"}
                              </span>
                            </Tip>
                          )}
                        </td>
                        <td className={`${TD_DENSE} tabular-nums text-slate-700`}>{fmtDate(p.submittedAt)}</td>
                        <td className={TD_DENSE}>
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

      {detail && (
        <DetailModal view={detail} plans={plans} asOf={asOf} onOpen={onOpen} onClose={() => setDetail(null)} paused={planOpen} />
      )}
    </div>
  );
}
