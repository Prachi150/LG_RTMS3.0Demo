import { LayoutGrid, TrendingUp, RotateCcw, Calendar, ChevronDown, Radio } from "lucide-react";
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
    <div className="relative">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="appearance-none rounded-xl border border-slate-200 bg-white py-2 pl-3 pr-8 text-sm font-medium text-slate-700 hover:border-blue-300 focus:outline-none focus:ring-2 focus:ring-blue-100"
      >
        {options.map((o) => (
          <option key={o.v} value={o.v}>
            {label}: {o.t}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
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
      className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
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
      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
        range === v ? "bg-blue-600 text-white" : "text-slate-500 hover:bg-slate-100"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
      {/* tabs */}
      <div className="flex items-center gap-1 rounded-xl bg-slate-50 p-1">
        {tabBtn("status", <LayoutGrid className="h-4 w-4" />, "Test Status")}
        {tabBtn("timeline", <TrendingUp className="h-4 w-4" />, "Timeline & Risk")}
      </div>

      {/* started-within range */}
      <div className="flex items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-0.5">
        {rangeBtn(0, "All")}
        {rangeBtn(7, "7D")}
        {rangeBtn(30, "30D")}
        {rangeBtn(90, "90D")}
      </div>

      <div className="hidden items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600 lg:flex">
        <Calendar className="h-4 w-4 text-slate-400" />
        01 Apr 2026 – 24 Jun 2026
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
        className="ml-auto flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
      >
        <RotateCcw className="h-4 w-4" />
        Reset
      </button>

      <span className="flex items-center gap-1.5 rounded-lg bg-green-50 px-2.5 py-1.5 text-[11px] font-bold text-green-700">
        <Radio className="h-3.5 w-3.5 animate-pulse" />
        LIVE · DEMO
      </span>
    </div>
  );
}
