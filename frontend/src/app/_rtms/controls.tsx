import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { CalendarRange, Check, ChevronDown, Search } from "lucide-react";
import { DateRange, RANGE_PRESETS, resolveRange } from "./data";

// Closes a popover on outside click or Escape.
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

const TRIGGER =
  "flex h-9 items-center gap-2 rounded-lg border bg-white px-3 text-[13px] text-slate-700 transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40";
const PANEL = "absolute left-0 top-full z-30 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.14)]";

export interface Option {
  value: string;
  label: string;
  count?: number;
  group?: string;
}

export function FilterSelect({
  label,
  value,
  options,
  onChange,
  allLabel = "All",
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (v: string) => void;
  allLabel?: string;
}) {
  const { open, setOpen, ref } = usePopover();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const listId = useId();
  const searchable = options.length > 8;

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const hits = needle ? options.filter((o) => o.label.toLowerCase().includes(needle)) : options;
    return [{ value: "All", label: allLabel } as Option, ...hits];
  }, [options, q, allLabel]);

  const selected = value === "All" ? null : options.find((o) => o.value === value);
  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
    setQ("");
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") setCursor((c) => Math.min(shown.length - 1, c + 1));
    else if (e.key === "ArrowUp") setCursor((c) => Math.max(0, c - 1));
    else if (e.key === "Enter" && shown[cursor]) pick(shown[cursor].value);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={ref} className="relative" onKeyDown={open ? onKey : undefined}>
      <button
        type="button"
        onClick={() => {
          setOpen(!open);
          setCursor(Math.max(0, shown.findIndex((o) => o.value === value)));
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${TRIGGER} ${selected ? "border-slate-400" : "border-slate-200"}`}
      >
        <span className="text-slate-500">{label}</span>
        <span className="max-w-[180px] truncate font-semibold text-slate-900">{selected?.label ?? allLabel}</span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className={`${PANEL} w-[300px] p-1.5`}>
          {searchable && (
            <label className="mb-1 flex items-center gap-2 rounded-lg border border-slate-200 px-2.5">
              <Search className="h-4 w-4 text-slate-400" />
              <input
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setCursor(0);
                }}
                placeholder={`Search ${label.toLowerCase()}…`}
                className="h-9 w-full bg-transparent text-[13px] text-slate-800 placeholder:text-slate-500 focus:outline-none"
              />
            </label>
          )}
          <ul id={listId} role="listbox" className="max-h-[320px] overflow-auto">
            {shown.map((o, i) => {
              const header = o.group && o.group !== shown[i - 1]?.group;
              return (
                <React.Fragment key={o.value}>
                  {header && (
                    <li className="px-2.5 pb-1 pt-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{o.group}</li>
                  )}
                  <li
                    role="option"
                    aria-selected={o.value === value}
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => pick(o.value)}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[13px] ${
                      i === cursor ? "bg-slate-100" : ""
                    } ${o.value === value ? "font-semibold text-slate-900" : "text-slate-700"}`}
                  >
                    <Check className={`h-4 w-4 shrink-0 ${o.value === value ? "text-blue-600" : "invisible"}`} />
                    <span className="min-w-0 flex-1 truncate" title={o.label}>
                      {o.label}
                    </span>
                    {o.count !== undefined && <span className="tabular-nums text-xs text-slate-500">{o.count}</span>}
                  </li>
                </React.Fragment>
              );
            })}
            {shown.length === 1 && q && <li className="px-2.5 py-3 text-[13px] text-slate-500">No match for “{q}”</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

// <input type="datetime-local"> wants local "YYYY-MM-DDTHH:mm".
const toLocalInput = (ms: number) => {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const fmt = (ms: number) =>
  new Date(ms).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function rangeLabel(r: DateRange, asOf: Date) {
  if (r.preset !== "custom") return RANGE_PRESETS.find((p) => p.id === r.preset)?.label ?? "All time";
  const { from, to } = resolveRange(r, asOf);
  if (from && to) return `${fmt(from)} – ${fmt(to)}`;
  return from ? `From ${fmt(from)}` : to ? `Until ${fmt(to)}` : "All time";
}

export function DateRangePicker({ value, onChange, asOf }: { value: DateRange; onChange: (r: DateRange) => void; asOf: Date }) {
  const { open, setOpen, ref } = usePopover();
  const resolved = resolveRange(value, asOf);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const openPanel = () => {
    // Seed the custom fields from whatever is active, so tweaking a preset is one edit.
    const end = resolved.to ?? asOf.getTime();
    setFrom(toLocalInput(resolved.from ?? end - 30 * 86400000));
    setTo(toLocalInput(end));
    setOpen(true);
  };
  const fromMs = from ? new Date(from).getTime() : NaN;
  const toMs = to ? new Date(to).getTime() : NaN;
  const invalid = !Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => (open ? setOpen(false) : openPanel())}
        aria-expanded={open}
        className={`${TRIGGER} ${value.preset !== "all" ? "border-slate-400" : "border-slate-200"}`}
      >
        <CalendarRange className="h-4 w-4 text-slate-500" />
        <span className="text-slate-500">Submitted</span>
        <span className="max-w-[300px] truncate font-semibold text-slate-900">{rangeLabel(value, asOf)}</span>
        <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className={`${PANEL} flex w-[min(540px,calc(100vw-2rem))] flex-col sm:flex-row`}>
          <ul className="flex flex-wrap gap-1 border-b border-slate-100 p-2 sm:w-44 sm:flex-col sm:flex-nowrap sm:border-b-0 sm:border-r">
            {RANGE_PRESETS.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => {
                    onChange({ preset: p.id });
                    setOpen(false);
                  }}
                  className={`w-full rounded-lg px-3 py-2 text-left text-[13px] transition ${
                    value.preset === p.id ? "bg-slate-900 font-semibold text-white" : "text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {p.label}
                </button>
              </li>
            ))}
          </ul>
          <form
            className="flex flex-1 flex-col gap-3 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (invalid) return;
              onChange({ preset: "custom", from: fromMs, to: toMs });
              setOpen(false);
            }}
          >
            <p className="text-sm font-semibold text-slate-900">Custom range</p>
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
              From
              <input
                type="datetime-local"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 px-2.5 text-[13px] font-normal text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">
              To
              <input
                type="datetime-local"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-9 rounded-lg border border-slate-200 px-2.5 text-[13px] font-normal text-slate-800 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </label>
            {fromMs > toMs && <p className="text-xs font-medium text-red-700">“From” must be before “To”.</p>}
            <div className="mt-auto flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setOpen(false)} className="h-9 rounded-lg px-3 text-[13px] font-semibold text-slate-600 hover:bg-slate-100">
                Cancel
              </button>
              <button
                type="submit"
                disabled={invalid}
                className="h-9 rounded-lg bg-slate-900 px-4 text-[13px] font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Apply range
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex h-9 cursor-pointer select-none items-center gap-2 rounded-lg px-1 text-[13px] text-slate-600">
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
          checked ? "bg-slate-900" : "bg-slate-300"
        }`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${checked ? "left-[18px]" : "left-0.5"}`} />
      </button>
      {children}
    </label>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  items,
}: {
  value: T;
  onChange: (v: T) => void;
  items: { id: T; label: string; icon?: React.ReactNode }[];
}) {
  return (
    <div className="flex w-full items-center gap-0.5 rounded-xl bg-slate-100 p-1 sm:w-auto sm:shrink-0">
      {items.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`flex h-8 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-[13px] font-semibold transition sm:flex-none sm:px-3.5 ${
            value === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}
