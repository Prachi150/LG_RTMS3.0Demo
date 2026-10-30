import { LayoutGrid, TrendingUp, RotateCcw, RefreshCw } from "lucide-react";
import { DEFAULT_FILTERS, Filters, fmtDateTime } from "./data";
import { FilterSelect, Option, Segmented, Toggle } from "./controls";
import DateRangePicker from "./DateRangePicker";

export type Tab = "status" | "timeline";

export const TAB_ITEMS: { id: Tab; label: string; icon: React.ReactNode }[] = [
  { id: "status", label: "Lifecycle Status", icon: <LayoutGrid className="h-4 w-4" /> },
  { id: "timeline", label: "Approvals & Ageing", icon: <TrendingUp className="h-4 w-4" /> },
];

export default function TopBar({
  tab,
  setTab,
  filters,
  setFilters,
  categories,
  suppliers,
  stages,
  asOf,
  source,
  onRefresh,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  categories: Option[];
  suppliers: Option[];
  stages: Option[];
  asOf: Date;
  source: "snapshot" | "live";
  onRefresh?: () => void;
}) {
  const dirty = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
      <Segmented value={tab} onChange={setTab} items={TAB_ITEMS} />

      <div className="mx-1 hidden h-6 w-px bg-slate-200 lg:block" />

      <DateRangePicker value={filters.range} onChange={(range) => setFilters({ ...filters, range })} asOf={asOf} />
      <FilterSelect
        label="Category"
        value={filters.category}
        options={categories}
        onChange={(v) => setFilters({ ...filters, category: v, supplier: "All" })}
      />
      <FilterSelect label="Supplier" value={filters.supplier} options={suppliers} onChange={(v) => setFilters({ ...filters, supplier: v })} />
      <FilterSelect label="Stage" value={filters.stage} options={stages} onChange={(v) => setFilters({ ...filters, stage: v })} />
      <Toggle
        checked={filters.includeTest}
        onChange={(includeTest) => setFilters({ ...filters, includeTest, category: "All", supplier: "All", stage: "All" })}
      >
        Include test data
      </Toggle>

      <div className="ml-auto flex items-center gap-2">
        {dirty && (
          <button
            onClick={() => setFilters(DEFAULT_FILTERS)}
            className="flex h-9 items-center gap-1.5 rounded-lg px-3 text-[13px] font-semibold text-slate-600 hover:bg-slate-100"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        )}
        <span
          title={`Data as of ${fmtDateTime(asOf)}`}
          className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-[13px] font-semibold text-slate-700"
        >
          <span className={`h-2 w-2 rounded-full ${source === "live" ? "bg-emerald-500" : "bg-slate-400"}`} />
          {source === "live"
            ? `Live · ${asOf.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
            : `Snapshot · ${asOf.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}`}
        </span>
        {onRefresh && (
          <button
            onClick={onRefresh}
            title="Reload from IOsense"
            aria-label="Reload from IOsense"
            className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
