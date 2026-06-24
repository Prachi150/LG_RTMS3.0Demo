import { useMemo, useState } from "react";
import TopBar, { Tab } from "./components/TopBar";
import InsightsBar from "./components/InsightsBar";
import KpiCards, { KpiId } from "./components/KpiCards";
import TestStatusTab from "./components/tabs/TestStatusTab";
import TimelineRiskTab, { RiskFocus } from "./components/tabs/TimelineRiskTab";
import CategoryDashboard from "./components/CategoryDashboard";
import { ALL_TESTS, applyFilters, Category, computeKpis, DEFAULT_FILTERS, Filters } from "./data";

const KPI_FOCUS: Partial<Record<KpiId, RiskFocus>> = {
  overrun: "overrun",
  completingThisWeek: "completing",
  avgApprovalLeadHrs: "approvals",
};

export default function App() {
  const [tab, setTab] = useState<Tab>("status");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [activeKpi, setActiveKpi] = useState<KpiId | null>(null);
  const [openCategory, setOpenCategory] = useState<Category | null>(null);
  const [riskFocus, setRiskFocus] = useState<RiskFocus>(null);
  const [focusNonce, setFocusNonce] = useState(0);

  const tests = useMemo(() => applyFilters(ALL_TESTS, filters), [filters]);
  const kpis = useMemo(() => computeKpis(tests), [tests]);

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
      setFocusNonce((n) => n + 1); // re-trigger the Test Status panel scroll/glow
    }
  };

  return (
    <div className="min-h-screen bg-[#eef1f5]">
      {/* header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1760px] items-center justify-between px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-lg-red text-sm font-extrabold text-white">
              LG
            </div>
            <div>
              <h1 className="text-[17px] font-extrabold leading-tight text-slate-800">
                RTMS 3.0 — Test Plan &amp; Result Report Tracking
              </h1>
              <p className="text-xs text-slate-400">
                Reliability Test Management System · Senior Manager view
              </p>
            </div>
          </div>
          <span className="hidden rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500 sm:block">
            Faclon Labs · IOsense
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-[1760px] space-y-4 px-5 py-5">
        {openCategory ? (
          <CategoryDashboard
            category={openCategory}
            purpose={filters.purpose}
            model={filters.model}
            onBack={() => setOpenCategory(null)}
          />
        ) : (
          <>
        <TopBar
          tab={tab}
          setTab={setTab}
          filters={filters}
          setFilters={setFilters}
          range={filters.startedWithin}
          setRange={(r) => setFilters({ ...filters, startedWithin: r })}
        />

        <InsightsBar tests={tests} onFocus={focusRisk} />

        <KpiCards kpis={kpis} active={activeKpi} onSelect={onSelectKpi} />

        {tab === "status" ? (
          <TestStatusTab
            tests={tests}
            onOpenCategory={setOpenCategory}
            activeKpi={activeKpi}
            selectNonce={focusNonce}
          />
        ) : (
          <TimelineRiskTab tests={tests} focus={riskFocus} focusNonce={focusNonce} />
        )}

        <footer className="pb-6 pt-2 text-center text-[11px] text-slate-400">
          Demo data · {tests.length} tests in current view · figures recompute live with filters
        </footer>
          </>
        )}
      </main>
    </div>
  );
}
