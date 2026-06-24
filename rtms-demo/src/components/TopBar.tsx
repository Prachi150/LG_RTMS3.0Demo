import { LayoutGrid, TrendingUp, RotateCcw, ChevronDown, Radio } from "lucide-react";
import {
  ALL_MODELS,
  CATEGORIES,
  Category,
  DEFAULT_FILTERS,
  Filters,
  Purpose,
  PURPOSES,
} from "../data";

export type Tab = "status" | "timeline";

function Select<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { v: T; t: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="relative shrink-0">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="appearance-none rounded-lg border border-slate-200 bg-white py-1.5 pl-2.5 pr-7 text-xs font-medium text-slate-700 hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
      >
        {options.map((o) => (
          <option key={o.v} value={o.v}>
            {label}: {o.t}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

export default function TopBar({
  tab,
  setTab,
  filters,
  setFilters,
  range,
  setRange,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  filters: Filters;
  setFilters: (f: Filters) => void;
  range: Filters["startedWithin"];
  setRange: (r: Filters["startedWithin"]) => void;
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

  const rangeBtn = (v: Filters["startedWithin"], label: string) => (
    <button
      onClick={() => setRange(v)}
      className={`rounded-md px-2.5 py-1 text-xs font-bold transition ${
        range === v ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-100"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex items-center gap-2 overflow-x-auto rounded-2xl border border-slate-200 bg-white px-3 py-2 shadow-sm">
      {/* tabs */}
      <div className="flex shrink-0 items-center gap-1 rounded-lg bg-slate-50 p-1">
        {tabBtn("status", <LayoutGrid className="h-4 w-4" />, "Test Status")}
        {tabBtn("timeline", <TrendingUp className="h-4 w-4" />, "Schedule & Risk")}
      </div>

      {/* started-within range */}
      <div className="flex shrink-0 items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5">
        {rangeBtn(0, "All")}
        {rangeBtn(7, "7D")}
        {rangeBtn(30, "30D")}
        {rangeBtn(90, "90D")}
      </div>

      {/* filters */}
      <Select<Category | "All">
        label="Category"
        value={filters.category}
        onChange={(v) => setFilters({ ...filters, category: v })}
        options={[{ v: "All", t: "All categories" }, ...CATEGORIES.map((c) => ({ v: c, t: c }))]}
      />
      <Select<string>
        label="Model"
        value={filters.model}
        onChange={(v) => setFilters({ ...filters, model: v })}
        options={[{ v: "All", t: "All models" }, ...ALL_MODELS.map((m) => ({ v: m, t: m }))]}
      />
      <Select<Purpose | "All">
        label="Purpose"
        value={filters.purpose}
        onChange={(v) => setFilters({ ...filters, purpose: v })}
        options={[{ v: "All", t: "All purposes" }, ...PURPOSES.map((p) => ({ v: p, t: p }))]}
      />

      <button
        onClick={() => {
          setFilters(DEFAULT_FILTERS);
          setRange(0);
        }}
        className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
      >
        <RotateCcw className="h-3.5 w-3.5" />
        Reset
      </button>

      <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-green-50 px-2.5 py-1.5 text-[11px] font-bold text-green-700">
        <Radio className="h-3.5 w-3.5 animate-pulse" />
        LIVE · DEMO
      </span>
    </div>
  );
}
