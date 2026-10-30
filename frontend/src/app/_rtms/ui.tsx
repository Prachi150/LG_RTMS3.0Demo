import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

// One meaning per hue. Phases are the lifecycle series; red is reserved for time risk
// (overdue, sign-offs past target) and never marks a phase.
export const COLORS = {
  ink: "#0f172a",
  muted: "#64748b",
  grid: "#e9edf3",
  amber: "#e59a12",
  blue: "#3b7ddd",
  violet: "#8b5cf6",
  green: "#12a37a",
  graphite: "#7b8494",
  risk: "#dc2626",
  lg: "#A50034",
};

export const PHASE_COLOR: Record<string, string> = {
  "Plan Approval": COLORS.amber,
  Testing: COLORS.blue,
  "Report Approval": COLORS.violet,
  Completed: COLORS.green,
  Rejected: COLORS.graphite,
};

export const AXIS_TICK = { fontSize: 12, fill: COLORS.muted };
export const TOOLTIP_STYLE = { borderRadius: 10, border: "1px solid #e2e8f0", fontSize: 13, boxShadow: "0 4px 16px rgba(15,23,42,0.08)" };

export function Card({
  children,
  className = "",
  bodyClassName = "",
  title,
  subtitle,
  right,
}: {
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div
      className={`flex flex-col rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.04)] ${className}`}
    >
      {(title || right) && (
        <div className="flex items-start justify-between gap-3 px-5 pt-5">
          <div className="min-w-0">
            {title && <h3 className="text-base font-bold text-slate-900">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-[13px] text-slate-500">{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
      <div className={`flex min-h-0 flex-1 flex-col p-5 pt-4 ${bodyClassName}`}>{children}</div>
    </div>
  );
}

export function StatusBadge({ phase }: { phase: string }) {
  const map: Record<string, string> = {
    "Plan Approval": "bg-amber-50 text-amber-800 border-amber-200",
    Testing: "bg-blue-50 text-blue-700 border-blue-200",
    "Report Approval": "bg-violet-50 text-violet-700 border-violet-200",
    Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Rejected: "bg-slate-100 text-slate-600 border-slate-300",
  };
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${
        map[phase] ?? "bg-slate-50 text-slate-600 border-slate-200"
      }`}
    >
      {phase}
    </span>
  );
}

export function ProgressBar({ value, danger }: { value: number; danger?: boolean }) {
  return (
    <div className="h-1.5 w-full rounded-full bg-slate-100">
      <div className={`h-1.5 rounded-full ${danger ? "bg-red-500" : "bg-emerald-500"}`} style={{ width: `${value}%` }} />
    </div>
  );
}

// Days waiting, red once past the sign-off target.
export function WaitPill({ days, overdue }: { days: number | null; overdue: boolean }) {
  return (
    <span
      className={`inline-flex min-w-[3rem] justify-center rounded-md px-2 py-0.5 text-[13px] font-bold tabular-nums ${
        overdue ? "bg-red-50 text-red-700" : "border border-slate-200 text-slate-700"
      }`}
    >
      {days === null ? "—" : days < 1 ? "<1d" : `${days}d`}
    </span>
  );
}

// Client-side paging that clamps itself when the list shrinks under it (filters, tab switches).
export function usePaged<T>(items: T[], size: number) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(page, pages - 1);
  return {
    rows: items.slice(current * size, current * size + size),
    page: current,
    pages,
    total: items.length,
    size,
    setPage,
  };
}

export function Pager({
  page,
  pages,
  total,
  size,
  setPage,
  noun = "items",
}: {
  page: number;
  pages: number;
  total: number;
  size: number;
  setPage: (n: number) => void;
  noun?: string;
}) {
  if (total === 0) return null;
  const from = page * size + 1;
  const to = Math.min(total, from + size - 1);
  const btn =
    "grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";
  return (
    <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-[13px] text-slate-500">
      <span className="tabular-nums">
        {from}–{to} of {total} {noun}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1.5">
          <button className={btn} onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="Previous page">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[3.5rem] text-center font-semibold tabular-nums text-slate-700">
            {page + 1} / {pages}
          </span>
          <button className={btn} onClick={() => setPage(page + 1)} disabled={page >= pages - 1} aria-label="Next page">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

// Shared table chrome so every list on the dashboard reads the same way.
export const TH = "px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 first:rounded-l-lg first:pl-4 last:rounded-r-lg last:pr-4";
export const TD = "px-3 py-3 align-middle first:pl-4 last:pr-4";
export const TR = "cursor-pointer border-b border-slate-100 transition last:border-0 hover:bg-slate-50 focus-visible:bg-blue-50/50 focus-visible:outline-none";

export function EmptyRow({ cols, children }: { cols: number; children: React.ReactNode }) {
  return (
    <tr>
      <td colSpan={cols} className="py-14 text-center text-sm text-slate-500">
        {children}
      </td>
    </tr>
  );
}

const SHORT_CODES: Record<string, string> = {
  ACAIRCONDITIONER: "AC",
  REFREFRIGERATOR: "REF",
  WASHINGMACHINE: "WM",
  MWOMICROWAVE: "MWO",
  WPWATERPURIFIER: "WP",
  TESTINGCATEGORY: "TC",
  TESTINGCATEGORY2: "TC2",
  TESTINGCATEGORY3: "TC3",
};

// LG_REL_REFREFRIGERATOR_778 → REF-778, LG_MP_… → MP REF-…
export function shortId(id: string) {
  const m = id.match(/^LG_(REL|MP)_([A-Z0-9]+)_(\d+)$/);
  return m ? `${m[1] === "MP" ? "MP " : ""}${SHORT_CODES[m[2]] ?? m[2].slice(0, 4)}-${m[3]}` : id;
}
