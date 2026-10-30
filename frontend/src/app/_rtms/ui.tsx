import React from "react";

export const COLORS = {
  blue: "#2563eb",
  indigo: "#4f46e5",
  green: "#16a34a",
  amber: "#f59e0b",
  red: "#dc2626",
  slate: "#64748b",
  violet: "#7c3aed",
  cyan: "#0891b2",
  lg: "#A50034",
};

export const PHASE_COLOR: Record<string, string> = {
  "Plan Approval": COLORS.amber,
  Testing: COLORS.blue,
  "Report Approval": COLORS.violet,
  Completed: COLORS.green,
  Rejected: COLORS.red,
};

export function Card({
  children,
  className = "",
  title,
  subtitle,
  right,
}: {
  children: React.ReactNode;
  className?: string;
  title?: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.04)] ${className}`}
    >
      {(title || right) && (
        <div className="flex items-start justify-between px-5 pt-4">
          <div>
            {title && (
              <h3 className="text-[15px] font-bold text-slate-800">{title}</h3>
            )}
            {subtitle && (
              <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          {right}
        </div>
      )}
      <div className="p-5 pt-3">{children}</div>
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? "bg-blue-600 text-white shadow-sm"
          : "bg-white text-slate-600 border border-slate-200 hover:border-blue-300 hover:text-blue-600"
      }`}
    >
      {children}
    </button>
  );
}

export function StatusBadge({ phase }: { phase: string }) {
  const map: Record<string, string> = {
    "Plan Approval": "bg-amber-50 text-amber-700 border-amber-200",
    Testing: "bg-blue-50 text-blue-700 border-blue-200",
    "Report Approval": "bg-violet-50 text-violet-700 border-violet-200",
    Completed: "bg-green-50 text-green-700 border-green-200",
    Rejected: "bg-red-50 text-red-700 border-red-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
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
      <div
        className={`h-1.5 rounded-full ${danger ? "bg-red-500" : "bg-blue-500"}`}
        style={{ width: `${value}%` }}
      />
    </div>
  );
}

const SHORT_CODES: Record<string, string> = {
  ACAIRCONDITIONER: "AC",
  REFREFRIGERATOR: "REF",
  WASHINGMACHINE: "WM",
  MWOMICROWAVE: "MWO",
  WPWATERPURIFIER: "WP",
  TESTINGCATEGORY2: "TC2",
  TESTINGCATEGORY3: "TC3",
};

// LG_REL_REFREFRIGERATOR_778 → REF-778, LG_MP_… → MP REF-…
export function shortId(id: string) {
  const m = id.match(/^LG_(REL|MP)_([A-Z0-9]+)_(\d+)$/);
  return m ? `${m[1] === "MP" ? "MP " : ""}${SHORT_CODES[m[2]] ?? m[2].slice(0, 4)}-${m[3]}` : id;
}

export function WaitText({ days, overdue }: { days: number | null; overdue: boolean }) {
  return (
    <span className={`text-[10px] font-semibold ${overdue ? "text-red-500" : "text-slate-400"}`}>
      {days === null ? "—" : days < 1 ? "waiting < 1d" : `waiting ${days}d`}
    </span>
  );
}
