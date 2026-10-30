import { LayoutGrid, TrendingUp, RotateCcw, ChevronDown, Database, RefreshCw } from "lucide-react";
import { DEFAULT_FILTERS, Filters, fmtDateTime } from "./data";

export type Tab = "status" | "timeline";

export function Select({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="relative shrink-0">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="max-w-[220px] appearance-none truncate rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-7 text-xs font-medium text-slate-700 hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
      >
        <option value="All">
          {label}: All
        </option>
        {options.map((o) => (
          <option key={o} value={o}>
            {label}: {o}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

export function RangeButtons({
  value,
  onChange,
}: {
  value: Filters["submittedWithin"];
  onChange: (v: Filters["submittedWithin"]) => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5" title="Submitted within">
      {([0, 7, 30, 90] as const).map((v) => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
            value === v ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-100"
          }`}
        >
          {v === 0 ? "All" : `${v}D`}
        </button>
      ))}
    </div>
  );
}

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
  categories: string[];
  suppliers: string[];
  stages: string[];
  asOf: Date;
  source: "snapshot" | "live";
  onRefresh?: () => void;
}) {
  const tabBtn = (id: Tab, icon: React.ReactNode, label: string) => (
    <button
      onClick={() => setTab(id)}
      className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
        tab === id ? "bg-blue-600 text-white shadow" : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
      <div className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-50 p-1">
        {tabBtn("status", <LayoutGrid className="h-4 w-4" />, "Lifecycle Status")}
        {tabBtn("timeline", <TrendingUp className="h-4 w-4" />, "Approvals & Ageing")}
      </div>

      <RangeButtons value={filters.submittedWithin} onChange={(v) => setFilters({ ...filters, submittedWithin: v })} />

      <Select
        label="Category"
        value={filters.category}
        options={categories}
        onChange={(v) => setFilters({ ...filters, category: v, supplier: "All" })}
      />
      <Select label="Supplier" value={filters.supplier} options={suppliers} onChange={(v) => setFilters({ ...filters, supplier: v })} />
      <Select label="Stage" value={filters.stage} options={stages} onChange={(v) => setFilters({ ...filters, stage: v })} />

      <button
        onClick={() => setFilters(DEFAULT_FILTERS)}
        className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset
      </button>

      <span
        title={`Data as of ${fmtDateTime(asOf)}`}
        className="flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-600"
      >
        <Database className="h-3.5 w-3.5" />
        {source === "live"
          ? `LIVE · ${asOf.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`
          : `SNAPSHOT · ${asOf.toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}`}
      </span>
      {onRefresh && (
        <button
          onClick={onRefresh}
          title="Reload from IOsense"
          aria-label="Reload from IOsense"
          className="shrink-0 rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-slate-700"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
