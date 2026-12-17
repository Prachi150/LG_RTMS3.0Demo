import { useEffect, useMemo, useState } from "react";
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
  DEFAULT_PLAN_TYPES,
  fmtDate,
  isOverdue,
  progressOf,
  stageOptions,
} from "./data";
import { Card, Pager, PlanCell, ProgressBar, StatusBadge, TD_DENSE, TH, Tip, TR, Truncate, WaitPill, testsTip, usePaged } from "./ui";
import KpiCards, { KpiId } from "./KpiCards";
import TimelineRiskTab, { RiskFocus } from "./TimelineRiskTab";
import InsightsBar from "./InsightsBar";
import DetailModal, { DetailView } from "./DetailModal";
import { TAB_ITEMS, Tab } from "./TopBar";
import { FilterSelect, Segmented } from "./controls";
import DateRangePicker from "./DateRangePicker";
import CategoryIcon from "./CategoryIcon";
import ErrcSection from "./ErrcSection";
import { ErrcData, mpOnly } from "./errc";
import { loadCategoryView, saveCategoryView } from "./viewState";

// every row (and every blank one) the same height, so a page of plans is always the same height
const ROW_H = "h-[2.75rem]";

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
  errc,
  source,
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
  errc: ErrcData | null;
  source: "snapshot" | "live";
}) {
  // after a reload this page comes back with its own filters (see viewState.ts); otherwise it starts from the overview's
  const [saved] = useState(() => {
    const v = loadCategoryView(category);
    if (!v) return null;
    const inCat = allPlans.filter((p) => p.category === category);
    const stages = new Set(stageOptions(inCat, knownStages).map((o) => o.value));
    return { ...v, supplier: v.supplier.filter((s) => inCat.some((p) => p.supplier === s)), stage: v.stage.filter((s) => stages.has(s)) };
  });
  const [tab, setTab] = useState<Tab>(saved?.tab ?? "status");
  const [detail, setDetail] = useState<DetailView | null>(null);

  // category is locked; the manager can filter within it (seeded from the overview)
  const [supplierF, setSupplierF] = useState<Filters["supplier"]>(saved?.supplier ?? supplier);
  const [planTypeF, setPlanTypeF] = useState<Filters["planType"]>(saved?.planType ?? planType);
  const [stageF, setStageF] = useState<Filters["stage"]>(saved?.stage ?? []);
  const [range, setRange] = useState<DateRange>(saved?.range ?? initialRange);
  useEffect(
    () => saveCategoryView({ category, tab, planType: planTypeF, supplier: supplierF, stage: stageF, range }),
    [category, tab, planTypeF, supplierF, stageF, range]
  );

  const inCategory = useMemo(() => allPlans.filter((p) => p.category === category), [allPlans, category]);
  const known = useMemo(() => knownStageSet(knownStages), [knownStages]);
  const plans = useMemo(
    () =>
      applyFilters(inCategory, { category: [category], planType: planTypeF, supplier: supplierF, stage: stageF, range }, asOf, known).sort(
        (a, b) => (b.waitingDays ?? -1) - (a.waitingDays ?? -1)
      ),
    [inCategory, category, planTypeF, supplierF, stageF, range, asOf, known]
  );
  // with MP alone picked the ERRC actions sit under the plans, so the plan table gives up a few rows to keep one screen
  const showErrc = !!errc && mpOnly(planTypeF);
  const table = usePaged(plans, showErrc ? 6 : 10);

  const kpis = computeKpis(plans, asOf);
  const filtersActive = planTypeF.join() !== DEFAULT_PLAN_TYPES.join() || supplierF.length > 0 || stageF.length > 0 || range.preset !== DEFAULT_FILTERS.range.preset;

  // KPI cards and recommendations open their list in a modal; the page itself never moves
  const focusRisk = (focus: RiskFocus) => focus && setDetail({ kind: "focus", focus });
  const onSelectKpi = (kpi: KpiId) => setDetail({ kind: "kpi", kpi });

  // fills the screen height (main has 2rem of padding) so a short list does not leave the page half empty
  return (
    <div className="flex min-h-[calc(100dvh-2rem)] flex-col gap-4">
      {/* one line on a desktop whatever the category's name (it shortens instead), so every category page
          is laid out, and its text sized, the same */}
      <div data-fit-line className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:[&>*]:shrink-0">
        <Tip
          as="button"
          tip="Back to all categories"
          onClick={onBack}
          aria-label="All categories"
          className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Tip>
        <h2 className="mr-3 flex min-w-0 items-center gap-2 text-xl font-bold tracking-tight text-slate-900 lg:!shrink">
          <CategoryIcon category={category} className="h-6 w-6 shrink-0 text-blue-700" />
          <span className="truncate" title={category}>
            {category}
          </span>
          <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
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
            tip="Clear filters (back to FPA, This Month)"
            onClick={() => {
              setPlanTypeF(DEFAULT_PLAN_TYPES);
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
        <div className="flex flex-1 flex-col">
          <Card className="flex-1" icon={<ListChecks />} title={`${category} — all test plans`} info="Click a row for full details">
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[52rem] table-fixed text-left text-[0.875rem]">
                <colgroup>
                  {/* evenly spaced: every column the same width, Plan / part (id and part name) a little wider */}
                  <col className="w-[20%]" />
                  {Array.from({ length: 6 }, (_, i) => (
                    <col key={i} className="w-[13.33%]" />
                  ))}
                </colgroup>
                <thead className="bg-slate-50">
                  <tr>
                    <th className={TH}>Plan / part</th>
                    <th className={TH}>Supplier</th>
                    <th className={TH}>Stage at</th>
                    <th className={TH}>Days</th>
                    <th className={TH}>Tests done</th>
                    <th className={TH}>Submitted</th>
                    <th className={TH}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((p) => {
                    const pr = progressOf(p);
                    const open = p.phase === "Plan Under Approval" || p.phase === "Report Under Approval";
                    return (
                      <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={`${TR} ${ROW_H}`}>
                        <td className={TD_DENSE}>
                          <PlanCell p={p} dense />
                        </td>
                        <td className={TD_DENSE}>
                          <Truncate className="text-slate-700">{p.supplier || "—"}</Truncate>
                        </td>
                        <td className={TD_DENSE}>
                          <Truncate className="font-semibold text-slate-800">{p.stage ?? "—"}</Truncate>
                        </td>
                        <td className={TD_DENSE}>
                          {open ? <WaitPill days={p.waitingDays} overdue={isOverdue(p)} /> : <span className="text-slate-400">—</span>}
                        </td>
                        <td className={TD_DENSE}>
                          {pr.total === null && pr.done === 0 ? (
                            <Tip tip="No test count, none done" className="text-slate-400">
                              —
                            </Tip>
                          ) : (
                            <Tip as="div" tip={testsTip(pr)} className="flex items-center gap-2">
                              <span className="min-w-14 max-w-[9rem] flex-1">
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
                  {/* blank rows up to a full page: every category's page is the same height, so the page
                      text is sized the same whether it lists 1 plan or 10 (the empty message sits in the first) */}
                  {Array.from({ length: table.size - table.rows.length }, (_, i) => (
                    <tr key={`pad-${i}`} aria-hidden={!(plans.length === 0 && i === 0)} className={`border-b border-transparent ${ROW_H}`}>
                      <td colSpan={7} className={`${TD_DENSE} text-center text-slate-500`}>
                        {plans.length === 0 && i === 0 ? (
                          inCategory.length === 0 ? (
                            `No ${category} test plans in the data yet`
                          ) : (
                            "No test plans match the current filters"
                          )
                        ) : (
                          <span className="invisible">
                            <WaitPill days={1} overdue={false} />
                            <StatusBadge phase="Completed" />
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager {...table} noun="plans" keepSpace />
          </Card>
          {showErrc && (
            <div className="mt-4">
              <ErrcSection
                errc={errc!}
                categories={[category]}
                suppliers={supplierF}
                plans={allPlans}
                source={source}
                onOpenPlan={onOpen}
                planOpen={planOpen}
              />
            </div>
          )}
        </div>
      )}

      {detail && (
        <DetailModal view={detail} plans={plans} asOf={asOf} onOpen={onOpen} onClose={() => setDetail(null)} paused={planOpen} />
      )}
    </div>
  );
}
