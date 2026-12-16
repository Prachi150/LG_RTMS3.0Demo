import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { Tip } from "./ui";

// Closes a popover on outside click or Escape.
export function usePopover() {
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

export const TRIGGER =
  "flex h-9 items-center gap-2 rounded-lg border bg-white px-3 text-[0.875rem] text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40";
export const PANEL = "absolute left-0 top-full z-30 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-[0_12px_32px_rgba(15,23,42,0.14)]";

export interface Option {
  value: string;
  label: string;
  count?: number;
  group?: string;
}

const ALL = "\u0000all"; // the "All" row's key; cannot collide with a real option value

// Multi-select filter: each click toggles one option and keeps the list open; "All" clears the picks.
// With noAll there is no "All" row: every option starts ticked and the last ticked one cannot be cleared.
export function FilterSelect({
  label,
  value,
  options,
  onChange,
  allLabel = "All",
  noAll = false,
}: {
  label: string;
  value: string[]; // empty = all
  options: Option[];
  onChange: (v: string[]) => void;
  allLabel?: string;
  noAll?: boolean;
}) {
  const { open, setOpen, ref } = usePopover();
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const listId = useId();
  const searchable = options.length > 8;

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const hits = needle ? options.filter((o) => o.label.toLowerCase().includes(needle)) : options;
    return noAll ? hits : [{ value: ALL, label: allLabel } as Option, ...hits];
  }, [options, q, allLabel, noAll]);

  const isOn = (v: string) => (v === ALL ? value.length === 0 : value.includes(v));
  const toggle = (v: string) => {
    if (!noAll) return onChange(v === ALL ? [] : value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
    if (value.includes(v) && value.length === 1) return; // keep at least one ticked
    const next = value.includes(v) ? value.filter((x) => x !== v) : [...value, v];
    onChange(options.filter((o) => next.includes(o.value)).map((o) => o.value)); // option order, so Reset compares equal
  };
  // picks in option order, so the trigger names the same one first however they were clicked
  const picked = [...options.filter((o) => value.includes(o.value)), ...value.filter((v) => !options.some((o) => o.value === v)).map((v) => ({ value: v, label: v }))];
  const pickedText = picked.map((o) => o.label).join(", ");
  const narrowed = noAll ? picked.length < options.length : picked.length > 0;
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") setCursor((c) => Math.min(shown.length - 1, c + 1));
    else if (e.key === "ArrowUp") setCursor((c) => Math.max(0, c - 1));
    else if (e.key === "Enter" && shown[cursor]) toggle(shown[cursor].value);
    else return;
    e.preventDefault();
  };

  return (
    <div ref={ref} className="relative" onKeyDown={open ? onKey : undefined}>
      {/* the trigger shows only the first pick, so the tooltip names them all (or a long one in full) */}
      <Tip
        as="button"
        tip={!noAll && (picked.length > 1 || pickedText.length > 24) ? `${label}: ${pickedText}` : null}
        onClick={() => {
          setOpen(!open);
          setCursor(Math.max(0, shown.findIndex((o) => isOn(o.value))));
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`${TRIGGER} ${narrowed ? "border-slate-400" : "border-slate-200"}`}
      >
        <span className="text-slate-500">{label}</span>
        <span className="max-w-[180px] truncate font-semibold text-slate-900">{noAll ? pickedText : (picked[0]?.label ?? allLabel)}</span>
        {!noAll && picked.length > 1 && (
          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold tabular-nums text-slate-700">+{picked.length - 1}</span>
        )}
        <ChevronDown className={`h-4 w-4 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
      </Tip>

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
                className="h-9 w-full bg-transparent text-[0.875rem] text-slate-800 placeholder:text-slate-500 focus:outline-none"
              />
            </label>
          )}
          <ul id={listId} role="listbox" aria-multiselectable="true" className="max-h-[320px] overflow-auto">
            {shown.map((o, i) => {
              const header = o.group && o.group !== shown[i - 1]?.group;
              const on = isOn(o.value);
              return (
                <React.Fragment key={o.value}>
                  {header && (
                    <li className="px-2.5 pb-1 pt-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">{o.group}</li>
                  )}
                  <li
                    role="option"
                    aria-selected={on}
                    onMouseEnter={() => setCursor(i)}
                    onClick={() => toggle(o.value)}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-[0.875rem] ${
                      i === cursor ? "bg-slate-100" : ""
                    } ${on ? "font-semibold text-slate-900" : "text-slate-700"}`}
                  >
                    <span
                      className={`grid h-4 w-4 shrink-0 place-items-center rounded-[4px] border ${
                        on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white"
                      }`}
                    >
                      {on && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                    <Tip tip={o.label} ifTruncated className="min-w-0 flex-1 truncate">
                      {o.label}
                    </Tip>
                    {o.count !== undefined && <span className="tabular-nums text-xs text-slate-500">{o.count}</span>}
                  </li>
                </React.Fragment>
              );
            })}
            {shown.length === (noAll ? 0 : 1) && q && <li className="px-2.5 py-3 text-[0.875rem] text-slate-500">No match for “{q}”</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

export function Toggle({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode }) {
  return (
    <label className="flex h-9 cursor-pointer select-none items-center gap-2 rounded-lg px-1 text-[0.875rem] text-slate-600">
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
  items: { id: T; label: string; icon?: React.ReactNode; tip?: string }[];
}) {
  return (
    <div className="flex w-full items-center gap-0.5 rounded-xl bg-slate-100 p-1 sm:w-auto sm:shrink-0">
      {items.map((t) => (
        <Tip
          as="button"
          key={t.id}
          tip={t.tip}
          onClick={() => onChange(t.id)}
          className={`flex h-8 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-2.5 text-[0.875rem] font-semibold transition sm:flex-none sm:px-3.5 ${
            value === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          {t.icon}
          {t.label}
        </Tip>
      ))}
    </div>
  );
}
