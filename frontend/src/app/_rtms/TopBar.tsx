import { BarChart3, LayoutGrid, TrendingUp, RotateCcw, RefreshCw, LogOut } from "lucide-react";
import { DEFAULT_FILTERS, Filters, fmtDateTime } from "./data";
import { FilterSelect, Option, Segmented } from "./controls";
import DateRangePicker from "./DateRangePicker";
import { Tip } from "./ui";

export type Tab = "status" | "timeline";

export const TAB_ITEMS: { id: Tab; label: string; icon: React.ReactNode; tip: string }[] = [
  {
    id: "status",
    label: "Lifecycle Status",
    icon: <LayoutGrid className="h-4 w-4" />,
    tip: "Where each plan is in its lifecycle",
  },
  {
    id: "timeline",
    label: "Approvals & Ageing",
    icon: <TrendingUp className="h-4 w-4" />,
    tip: "Sign-off waits and rejections",
  },
];

export default function TopBar({
  tab,
  setTab,
  filters,
  setFilters,
  categories,
  planTypes,
  suppliers,
  stages,
  asOf,
  source,
  onRefresh,
  onSignOut,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  categories: Option[];
  planTypes: Option[];
  suppliers: Option[];
  stages: Option[];
  asOf: Date;
  source: "snapshot" | "live";
  onRefresh?: () => void;
  onSignOut?: () => void;
}) {
  const dirty = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <header className="flex flex-wrap items-center gap-2">
      <h1 className="mr-3 flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900">
        <BarChart3 className="h-6 w-6 text-blue-700" />
        Test Plan Tracking
      </h1>
      {/* the sidebar switches pages on wider screens */}
      <div className="w-full md:hidden">
        <Segmented value={tab} onChange={setTab} items={TAB_ITEMS} />
      </div>

      <DateRangePicker value={filters.range} onChange={(range) => setFilters({ ...filters, range })} asOf={asOf} />
      <FilterSelect
        label="Category"
        value={filters.category}
        options={categories}
        onChange={(v) => setFilters({ ...filters, category: v })}
      />
      <FilterSelect noAll label="Plan Type" value={filters.planType} options={planTypes} onChange={(v) => setFilters({ ...filters, planType: v })} />
      <FilterSelect label="Supplier" value={filters.supplier} options={suppliers} onChange={(v) => setFilters({ ...filters, supplier: v })} />
      <FilterSelect label="Stage" value={filters.stage} options={stages} onChange={(v) => setFilters({ ...filters, stage: v })} />

      <div className="ml-auto flex items-center gap-2">
        {dirty && (
          <Tip
            as="button"
            tip="Clear filters (back to This Week)"
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-[0.875rem] font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </Tip>
        )}
        <Tip
          tip={
            source === "live" ? `Loaded ${fmtDateTime(asOf)}` : `Exported ${fmtDateTime(asOf)}`
          }
          className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-[0.875rem] font-semibold text-slate-700"
        >
          <span className={`h-2 w-2 rounded-full ${source === "live" ? "bg-emerald-500" : "bg-slate-400"}`} />
          {source === "live"
            ? `Live · ${asOf.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
            : `Snapshot · ${asOf.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}`}
        </Tip>
        {onRefresh && (
          <Tip
            as="button"
            tip="Reload from IOsense"
            onClick={onRefresh}
            aria-label="Reload from IOsense"
            className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 md:hidden"
          >
            <RefreshCw className="h-4 w-4" />
          </Tip>
        )}
        {onSignOut && (
          <Tip
            as="button"
            tip="Sign out of IOsense"
            onClick={onSignOut}
            aria-label="Sign out"
            className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 md:hidden"
          >
            <LogOut className="h-4 w-4" />
          </Tip>
        )}
      </div>
    </header>
  );
}
