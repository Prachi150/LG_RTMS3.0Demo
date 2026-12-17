"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Info, Loader2 } from "lucide-react";
import TopBar, { Tab } from "./TopBar";
import Sidebar from "./Sidebar";
import KpiCards, { KpiId } from "./KpiCards";
import TestStatusTab from "./TestStatusTab";
import TimelineRiskTab, { RiskFocus } from "./TimelineRiskTab";
import CategoryDashboard from "./CategoryDashboard";
import PlanDetail from "./PlanDetail";
import DetailModal, { DetailView } from "./DetailModal";
import { ErrcPanel } from "./ErrcSection";
import InsightsBar from "./InsightsBar";
import { buildErrc, ErrcData, mpOnly } from "./errc";
import { useFitToScreen } from "./useFitToScreen";
import {
  applyFilters,
  buildDataset,
  computeKpis,
  countOptions,
  planTypeOptions,
  Dataset,
  DEFAULT_FILTERS,
  Filters,
  knownStageSet,
  stageOptions,
  TestPlan,
  PRODUCT_CATEGORIES,
} from "./data";
import { AuthRequiredError, fetchTables } from "./source";
import { clearToken, signInWithSso, takeSsoFromUrl } from "./auth";
import { IOSENSE } from "./iosense.config";
import SignIn from "./SignIn";
import { clearCategoryView, loadMainView, saveMainView } from "./viewState";

type Load =
  | { status: "loading" }
  | { status: "signin"; message?: string }
  | { status: "error"; message: string }
  | { status: "ready"; data: Dataset; errc: ErrcData };

const inPickedCategories = (p: TestPlan, f: Filters) => !f.category.length || f.category.includes(p.category);

export default function RtmsApp() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  // a reload of the tab comes back to the same page and filters (see viewState.ts)
  const [saved] = useState(loadMainView);
  const [tab, setTab] = useState<Tab>(saved?.tab ?? "status");
  const [filters, setFilters] = useState<Filters>(saved?.filters ?? DEFAULT_FILTERS);
  const [detail, setDetail] = useState<DetailView | null>(null);
  const [openCategory, setOpenCategory] = useState<string | null>(saved?.category ?? null);
  const [openPlan, setOpenPlan] = useState<TestPlan | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        // A link may carry "?token=<ssoToken>"; exchange it once and drop it from the address bar.
        const sso = IOSENSE.dataSource === "live" ? takeSsoFromUrl() : null;
        if (sso) {
          try {
            await signInWithSso(sso);
          } catch (e) {
            if (live) setLoad({ status: "signin", message: e instanceof Error ? e.message : String(e) });
            return;
          }
        }
        const set = await fetchTables();
        const data = buildDataset(set);
        const errc = buildErrc(set.errc, set.logs);
        if (!live) return;
        setLoad({ status: "ready", data, errc });
        // a kept view may name a supplier, stage or category the data no longer has: drop those picks
        // rather than let them filter everything out of sight
        const categories = new Set([...data.plans.map((p) => p.category), ...PRODUCT_CATEGORIES]);
        const suppliers = new Set(data.plans.map((p) => p.supplier));
        const stages = new Set(stageOptions(data.plans, data.knownStages).map((o) => o.value));
        setFilters((f) => {
          const next = {
            ...f,
            category: f.category.filter((c) => categories.has(c)),
            supplier: f.supplier.filter((s) => suppliers.has(s)),
            stage: f.stage.filter((s) => stages.has(s)),
          };
          return JSON.stringify(next) === JSON.stringify(f) ? f : next;
        });
        setOpenCategory((c) => (c && categories.has(c) ? c : null));
      } catch (e) {
        if (!live) return;
        if (e instanceof AuthRequiredError) {
          clearToken();
          setLoad({ status: "signin", message: attempt > 0 ? e.message : undefined });
        } else setLoad({ status: "error", message: e instanceof Error ? e.message : String(e) });
      }
    })();
    return () => {
      live = false;
    };
  }, [attempt]);

  useEffect(() => saveMainView({ filters, tab, category: openCategory }), [filters, tab, openCategory]);
  // moving to another page starts its category view fresh from the overview's filters
  const goCategory = useCallback(
    (c: string | null) => {
      if (c !== openCategory) clearCategoryView();
      setOpenCategory(c);
    },
    [openCategory]
  );

  const data = load.status === "ready" ? load.data : null;
  const errc = load.status === "ready" ? load.errc : null;
  // MP alone picked: the ERRC actions go beside the chart, the sign-off stage table moves down to the
  // recommendations' slot, and the recommendations show as a one-line bar
  const showErrc = !!errc && tab === "status" && mpOnly(filters.planType);
  const all = useMemo(() => data?.plans ?? [], [data]);
  const asOf = useMemo(() => data?.asOf ?? new Date(0), [data]);
  const known = useMemo(() => knownStageSet(data?.knownStages ?? { plan: [], report: [] }), [data]);
  const plans = useMemo(() => applyFilters(all, filters, asOf, known), [all, filters, asOf, known]);
  // Product lines with no plans in the data (Ceiling Fan until its plans arrive) are still offered in the category filter.
  const missingCategories = useMemo(() => PRODUCT_CATEGORIES.filter((c) => !all.some((p) => p.category === c)), [all]);
  // Every picked category keeps its tile and chart slot, with zeros when the date range holds none of its plans.
  // Supplier and stage filters drop the categories with nothing matching instead.
  const listedCategories = useMemo(() => {
    if (filters.supplier.length || filters.stage.length) return [];
    return [...new Set([...all.map((p) => p.category), ...PRODUCT_CATEGORIES])].filter(
      (c) => !filters.category.length || filters.category.includes(c)
    );
  }, [all, filters]);
  // Supplier picks that no longer exist in the picked categories are dropped rather than left filtering out of sight.
  const updateFilters = useCallback(
    (f: Filters) => setFilters({ ...f, supplier: f.supplier.filter((s) => all.some((p) => inPickedCategories(p, f) && p.supplier === s)) }),
    [all]
  );
  const categoryOptions = useMemo(
    () =>
      [...countOptions(all, (p) => p.category), ...missingCategories.map((c) => ({ value: c, label: c, count: 0 }))].sort(
        (a, b) => a.label.localeCompare(b.label)
      ),
    [all, missingCategories]
  );
  const kpis = useMemo(() => computeKpis(plans, asOf), [plans, asOf]);
  const closePlan = useCallback(() => setOpenPlan(null), []);
  const closeDetail = useCallback(() => setDetail(null), []);
  // every page fits one screen, whatever the window size, zoom level or amount of data
  const mainRef = useRef<HTMLElement>(null);
  useFitToScreen(!!data, mainRef);
  const reload = useCallback(() => {
    setLoad({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);


  // KPI cards and recommendations open their list in a modal; the page itself never moves
  const focusRisk = (focus: RiskFocus) => focus && setDetail({ kind: "focus", focus });
  const onSelectKpi = (kpi: KpiId) => setDetail({ kind: "kpi", kpi });

  return (
    <div className="flex min-h-screen bg-[var(--background)]">
      {data && (
        <Sidebar
          tab={tab}
          category={openCategory}
          onTab={(t) => {
            goCategory(null);
            setTab(t);
          }}
          onCategory={goCategory}
          onRefresh={data.source === "live" ? reload : undefined}
        />
      )}
      <main ref={mainRef} className="min-w-0 flex-1 space-y-4 self-start px-4 py-4 sm:px-6">
        {load.status === "loading" && (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white py-24 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading test plans…
          </div>
        )}

        {load.status === "signin" && <SignIn message={load.message} onSignedIn={reload} />}

        {load.status === "error" && (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-white py-20 text-center">
            <AlertTriangle className="h-6 w-6 text-red-500" />
            <div>
              <p className="text-sm font-bold text-slate-800">Test plan data could not be loaded</p>
              <p className="mt-1 text-xs text-slate-500">{load.message}</p>
            </div>
            <button
              onClick={reload}
              className="h-9 rounded-lg bg-slate-900 px-4 text-[0.875rem] font-semibold text-white hover:bg-slate-800"
            >
              Try again
            </button>
          </div>
        )}

        {data && data.source === "snapshot" && data.missingHistory.reports + data.missingHistory.plans > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <b>Export is incomplete:</b> {data.missingHistory.reports} result report
              {data.missingHistory.reports === 1 ? "" : "s"}
              {data.missingHistory.plans > 0 && ` and ${data.missingHistory.plans} test plans`} have no approval records in
              this snapshot, so they show at their last labelled stage and their wait times may be overstated. Export the
              Result_Plan_Approval and Test_Plan_Approval tables in full to correct this.
            </span>
          </div>
        )}

        {data && data.warnings.length > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{data.warnings.join(" ")}</span>
          </div>
        )}

        {data &&
          (openCategory ? (
            <CategoryDashboard
              key={openCategory} // fresh filters when the sidebar switches category
              allPlans={all}
              asOf={asOf}
              knownStages={data.knownStages}
              category={openCategory}
              supplier={filters.supplier}
              planType={filters.planType}
              errc={errc}
              source={data.source}
              range={filters.range}
              onBack={() => goCategory(null)}
              onOpen={setOpenPlan}
              planOpen={!!openPlan}
            />
          ) : (
            <>
              <TopBar
                tab={tab}
                setTab={setTab}
                filters={filters}
                setFilters={updateFilters}
                categories={categoryOptions}
                planTypes={planTypeOptions(all.filter((p) => inPickedCategories(p, filters)))}
                suppliers={countOptions(
                  all.filter((p) => inPickedCategories(p, filters)),
                  (p) => p.supplier
                )}
                stages={stageOptions(all, data.knownStages)}
                asOf={asOf}
                source={data.source}
                onRefresh={data.source === "live" ? reload : undefined}
                    />

              {showErrc && <InsightsBar plans={plans} asOf={asOf} onFocus={focusRisk} />}

              <KpiCards kpis={kpis} active={detail?.kind === "kpi" ? detail.kpi : null} onSelect={onSelectKpi} />

              {tab === "status" ? (
                <TestStatusTab
                  plans={plans}
                  asOf={asOf}
                  onFocus={focusRisk}
                  onViewAll={() => setTab("timeline")}
                  listedCategories={listedCategories}
                  onOpenCategory={goCategory}
                  onList={(v) => setDetail({ kind: "list", ...v })}
                  side={
                    showErrc && errc ? (
                      <ErrcPanel
                        errc={errc}
                        categories={filters.category}
                        suppliers={filters.supplier}
                        plans={all}
                        source={data.source}
                        onOpenPlan={setOpenPlan}
                        planOpen={!!openPlan}
                      />
                    ) : undefined
                  }
                />
              ) : (
                <TimelineRiskTab
                  plans={plans}
                  asOf={asOf}
                  range={filters.range}
                  onOpen={setOpenPlan}
                  planOpen={!!openPlan}
                />
              )}
            </>
          ))}

        {data && !openCategory && (
          <footer className="text-center text-[0.875rem] text-slate-500">
            {plans.length} test plans in view
          </footer>
        )}
      </main>

      {detail && data && !openCategory && (
        <DetailModal view={detail} plans={plans} asOf={asOf} onOpen={setOpenPlan} onClose={closeDetail} paused={!!openPlan} />
      )}
      <PlanDetail plan={openPlan} onClose={closePlan} />
    </div>
  );
}
