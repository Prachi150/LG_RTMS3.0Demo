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
import { applyFilters, buildDataset, computeKpis, Dataset, DEFAULT_FILTERS, Filters, fmtDateTime, options, TestPlan } from "./data";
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
        // A link may carry "#sso=<token>"; exchange it once and drop it from the address bar.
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
  const plans = useMemo(() => applyFilters(all, filters, asOf), [all, filters, asOf]);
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
    <div className="min-h-screen bg-[#eef1f5]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1760px] items-center justify-between px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-[#A50034] text-sm font-extrabold text-white">LG</div>
            <div>
              <h1 className="text-[17px] font-extrabold leading-tight text-slate-800">
                RTMS 3.0 — Test Plan &amp; Result Report Tracking
              </h1>
              <p className="text-xs text-slate-400">Reliability Test Management System · Senior Manager view</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 sm:block">
              Faclon Labs · IOsense
            </span>
            {IOSENSE.dataSource === "live" && load.status === "ready" && (
              <button
                onClick={() => {
                  clearToken();
                  setLoad({ status: "signin" });
                }}
                className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1760px] space-y-4 px-5 py-5">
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
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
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

        {data &&
          (openCategory ? (
            <CategoryDashboard
              allPlans={all}
              asOf={asOf}
              category={openCategory}
              supplier={filters.supplier}
              onBack={() => setOpenCategory(null)}
              onOpen={setOpenPlan}
            />
          ) : (
            <>
              <TopBar
                tab={tab}
                setTab={setTab}
                filters={filters}
                setFilters={setFilters}
                categories={options(all, (p) => p.category)}
                suppliers={options(
                  all.filter((p) => filters.category === "All" || p.category === filters.category),
                  (p) => p.supplier
                )}
                stages={options(all, (p) => p.stage)}
                asOf={asOf}
                source={data.source}
                onRefresh={data.source === "live" ? reload : undefined}
              />

              <InsightsBar plans={plans} asOf={asOf} onFocus={focusRisk} />

              <KpiCards kpis={kpis} active={activeKpi} onSelect={onSelectKpi} />

              {tab === "status" ? (
                <TestStatusTab
                  plans={plans}
                  onOpenCategory={setOpenCategory}
                  onOpen={setOpenPlan}
                  activeKpi={activeKpi}
                  selectNonce={focusNonce}
                />
              ) : (
                <TimelineRiskTab plans={plans} asOf={asOf} onOpen={setOpenPlan} focus={riskFocus} focusNonce={focusNonce} />
              )}
            </>
          ))}

        {data && !openCategory && (
          <footer className="pb-6 pt-2 text-center text-[11px] text-slate-400">
            IOsense {data.source === "live" ? "live data" : `snapshot as of ${fmtDateTime(asOf)}`} · {plans.length} test plans in
            view · figures recompute live with filters
          </footer>
        )}
      </main>

      <PlanDetail plan={openPlan} onClose={closePlan} />
    </div>
  );
}
