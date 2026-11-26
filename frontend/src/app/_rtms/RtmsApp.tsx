"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Info, Loader2, LogOut } from "lucide-react";
import TopBar, { Tab } from "./TopBar";
import InsightsBar from "./InsightsBar";
import KpiCards, { KpiId } from "./KpiCards";
import TestStatusTab from "./TestStatusTab";
import TimelineRiskTab, { RiskFocus } from "./TimelineRiskTab";
import CategoryDashboard from "./CategoryDashboard";
import PlanDetail from "./PlanDetail";
import {
  applyFilters,
  buildDataset,
  computeKpis,
  countOptions,
  Dataset,
  DEFAULT_FILTERS,
  Filters,
  knownStageSet,
  stageOptions,
  TestPlan,
  categoryOf,
  PRODUCT_CATEGORIES,
} from "./data";
import { AuthRequiredError, fetchTables } from "./source";
import { clearToken, signInWithSso, takeSsoFromUrl } from "./auth";
import { IOSENSE } from "./iosense.config";
import SignIn from "./SignIn";

const KPI_FOCUS: Partial<Record<KpiId, RiskFocus>> = {
  overdue: "waiting",
  avgWait: "stages",
  rejected: "rejected",
};

type Load =
  | { status: "loading" }
  | { status: "signin"; message?: string }
  | { status: "error"; message: string }
  | { status: "ready"; data: Dataset };

const inPickedCategories = (p: TestPlan, f: Filters) => !f.category.length || f.category.includes(p.category);

export default function RtmsApp() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [tab, setTab] = useState<Tab>("status");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [activeKpi, setActiveKpi] = useState<KpiId | null>(null);
  const [openCategory, setOpenCategory] = useState<string | null>(null);
  const [riskFocus, setRiskFocus] = useState<RiskFocus>(null);
  const [focusNonce, setFocusNonce] = useState(0);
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
        const data = buildDataset(await fetchTables());
        if (live) setLoad({ status: "ready", data });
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

  const data = load.status === "ready" ? load.data : null;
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
  const reload = useCallback(() => {
    setLoad({ status: "loading" });
    setAttempt((n) => n + 1);
  }, []);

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
      setFocusNonce((n) => n + 1); // re-trigger the status panel scroll/glow
    }
  };

  return (
    <div className="min-h-screen bg-[var(--background)]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold leading-tight text-slate-900">Test Plan &amp; Result Report Tracking</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {IOSENSE.dataSource === "live" && load.status === "ready" && (
              <button
                onClick={() => {
                  clearToken();
                  setLoad({ status: "signin" });
                }}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-[13px] font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-5 px-4 py-5 sm:px-6">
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
              className="h-9 rounded-lg bg-slate-900 px-4 text-[13px] font-semibold text-white hover:bg-slate-800"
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

        {data && data.orphanReports.length > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              <b>{data.orphanReports.length} result report{data.orphanReports.length === 1 ? "" : "s"} not counted:</b> their
              test plan is no longer in Test_Plan (most likely deleted in IOsense) ·{" "}
              {Object.entries(
                data.orphanReports.reduce<Record<string, number>>((m, id) => ((m[categoryOf(id)] = (m[categoryOf(id)] ?? 0) + 1), m), {})
              )
                .sort((x, y) => y[1] - x[1])
                .map(([c, n]) => `${c} ${n}`)
                .join(", ")}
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
              allPlans={all}
              asOf={asOf}
              knownStages={data.knownStages}
              category={openCategory}
              supplier={filters.supplier}
              range={filters.range}
              onBack={() => setOpenCategory(null)}
              onOpen={setOpenPlan}
            />
          ) : (
            <>
              <TopBar
                tab={tab}
                setTab={setTab}
                filters={filters}
                setFilters={updateFilters}
                categories={categoryOptions}
                suppliers={countOptions(
                  all.filter((p) => inPickedCategories(p, filters)),
                  (p) => p.supplier
                )}
                stages={stageOptions(all, data.knownStages)}
                asOf={asOf}
                source={data.source}
                onRefresh={data.source === "live" ? reload : undefined}
              />

              <InsightsBar plans={plans} asOf={asOf} onFocus={focusRisk} />

              <KpiCards kpis={kpis} active={activeKpi} onSelect={onSelectKpi} />

              {tab === "status" ? (
                <TestStatusTab
                  plans={plans}
                  asOf={asOf}
                  range={filters.range}
                  listedCategories={listedCategories}
                  onSelectKpi={onSelectKpi}
                  onOpenCategory={setOpenCategory}
                  onOpen={setOpenPlan}
                  activeKpi={activeKpi}
                  selectNonce={focusNonce}
                />
              ) : (
                <TimelineRiskTab
                  plans={plans}
                  asOf={asOf}
                  range={filters.range}
                  onOpen={setOpenPlan}
                  focus={riskFocus}
                  focusNonce={focusNonce}
                />
              )}
            </>
          ))}

        {data && !openCategory && (
          <footer className="pb-6 pt-2 text-center text-[13px] text-slate-500">
            {plans.length} test plans in view
          </footer>
        )}
      </main>

      <PlanDetail plan={openPlan} onClose={closePlan} />
    </div>
  );
}
