import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";
import { WAIT_TARGET_DAYS } from "./data";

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
  "Plan Under Approval": COLORS.amber,
  Testing: COLORS.blue,
  "Report Under Approval": COLORS.violet,
  Completed: COLORS.green,
  Rejected: COLORS.graphite,
};

// Lighter (amount > 0) or darker (amount < 0) version of a #rrggbb colour, for the faces of 3D shapes.
export function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(amount < 0 ? c * (1 + amount) : c + (255 - c) * amount);
  return `rgb(${mix(n >> 16)},${mix((n >> 8) & 255)},${mix(n & 255)})`;
}

// Recharts bar shape drawn as a block: front face, a lighter top and a darker right side.
// In a stacked bar each segment's top is covered by the segment drawn above it.
export function Bar3D({ x = 0, y = 0, width = 0, height = 0, fill = COLORS.muted }: { x?: number; y?: number; width?: number; height?: number; fill?: string }) {
  if (height <= 0 || width <= 0) return null;
  const d = Math.min(9, width * 0.3);
  return (
    <g>
      <path d={`M${x + width},${y} l${d},${-d} v${height} l${-d},${d} Z`} fill={shade(fill, -0.25)} />
      <path d={`M${x},${y} l${d},${-d} h${width} l${-d},${d} Z`} fill={shade(fill, 0.25)} />
      <rect x={x} y={y} width={width} height={height} fill={fill} />
    </g>
  );
}

// chart text in rem so it shrinks and grows with the rest of the page (see useFitToScreen)
export const AXIS_TICK = { fontSize: "0.8125rem", fill: COLORS.muted };
export const TOOLTIP_STYLE = { borderRadius: 10, border: "1px solid #e2e8f0", fontSize: "0.875rem", boxShadow: "0 4px 16px rgba(15,23,42,0.08)" };

// Once a tooltip has shown, the next one opens straight away, so running the pointer along a row reads each one.
let lastHidden = 0;

// Hover / keyboard-focus tooltip. The bubble is portalled to <body> so table scrollers and cards never clip it,
// sits above its anchor (below when there is no room) and stays inside the viewport.
export function Tip({
  tip,
  children,
  as: As = "span",
  delay = 300,
  ifTruncated = false,
  ...rest
}: {
  tip: React.ReactNode;
  children: React.ReactNode;
  as?: "span" | "div" | "button";
  delay?: number;
  ifTruncated?: boolean; // only when the anchor's own text is cut off
} & Omit<React.HTMLAttributes<HTMLElement>, "children">) {
  const id = useId();
  const anchor = useRef<HTMLElement | null>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [open, setOpen] = useState(false);

  const show = (el: HTMLElement) => {
    if (!tip || (ifTruncated && el.scrollWidth <= el.clientWidth)) return;
    anchor.current = el;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(true), Date.now() - lastHidden < 400 ? 0 : delay);
  };
  const hide = () => {
    clearTimeout(timer.current);
    if (open) lastHidden = Date.now();
    setOpen(false);
  };

  useLayoutEffect(() => {
    const a = anchor.current?.getBoundingClientRect();
    const b = bubble.current;
    if (!open || !a || !b) return;
    const { width, height } = b.getBoundingClientRect();
    const above = a.top - 8 - height;
    b.style.left = `${Math.min(Math.max(8, a.left + a.width / 2 - width / 2), window.innerWidth - width - 8)}px`;
    b.style.top = `${above >= 8 ? above : a.bottom + 8}px`;
    b.style.visibility = "visible";
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = () => {
      lastHidden = Date.now();
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <As
      {...rest}
      {...(As === "button" ? { type: "button" as const } : {})}
      aria-describedby={open ? id : undefined}
      onMouseEnter={(e: React.MouseEvent<HTMLElement>) => show(e.currentTarget)}
      onMouseLeave={hide}
      onFocus={(e: React.FocusEvent<HTMLElement>) => e.target.matches(":focus-visible") && show(e.currentTarget)}
      onBlur={hide}
    >
      {children}
      {open &&
        createPortal(
          <div
            ref={bubble}
            id={id}
            role="tooltip"
            style={{ left: 0, top: 0, visibility: "hidden" }}
            className="pointer-events-none fixed z-[100] max-w-[320px] rounded-md bg-slate-900 px-2 py-1 text-xs font-medium leading-snug text-white shadow-lg"
          >
            {tip}
          </div>,
          document.body
        )}
    </As>
  );
}

// One line of text, cut with an ellipsis; hovering shows all of it when it was cut.
export function Truncate({ children, className = "" }: { children: string; className?: string }) {
  return (
    <Tip as="div" tip={children} ifTruncated className={`truncate ${className}`}>
      {children}
    </Tip>
  );
}

// Small (i) beside a heading that explains what the figure counts.
export function InfoTip({ tip, label }: { tip: React.ReactNode; label: string }) {
  return (
    <Tip
      as="button"
      tip={tip}
      delay={100}
      aria-label={label}
      className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-slate-400 transition hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
    >
      <Info className="h-4 w-4" />
    </Tip>
  );
}

export function Card({
  children,
  className = "",
  bodyClassName = "",
  title,
  info,
  subtitle,
  right,
  icon,
}: {
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  icon?: React.ReactNode; // shown before the title, in the accent blue
  title?: string;
  info?: React.ReactNode;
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
            {title && (
              <div className="flex items-center gap-2">
                {icon && <span className="text-blue-700 [&>svg]:h-5 [&>svg]:w-5">{icon}</span>}
                <h3 className="text-base font-bold text-slate-900">{title}</h3>
                {info && <InfoTip tip={info} label={`About ${title}`} />}
              </div>
            )}
            {subtitle && <p className="mt-0.5 text-[0.875rem] text-slate-500">{subtitle}</p>}
          </div>
          {right}
        </div>
      )}
      <div className={`flex min-h-0 flex-1 flex-col p-5 pt-4 ${bodyClassName}`}>{children}</div>
    </div>
  );
}

export const PHASE_INFO: Record<string, string> = {
  "Plan Under Approval": "Plan waiting for sign-off",
  Testing: "Plan approved, tests running",
  "Report Under Approval": "Report waiting for sign-off",
  Completed: "Report signed off",
  Rejected: "Test plan or result report rejected, needs resubmission",
};

export function StatusBadge({ phase }: { phase: string }) {
  const map: Record<string, string> = {
    "Plan Under Approval": "bg-amber-50 text-amber-800 border-amber-200",
    Testing: "bg-blue-50 text-blue-700 border-blue-200",
    "Report Under Approval": "bg-violet-50 text-violet-700 border-violet-200",
    Completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
    Rejected: "bg-slate-100 text-slate-600 border-slate-300",
  };
  return (
    <Tip
      tip={PHASE_INFO[phase]}
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${
        map[phase] ?? "bg-slate-50 text-slate-600 border-slate-200"
      }`}
    >
      {phase}
    </Tip>
  );
}

// A test counts as done once it has a finished run or an uploaded result.
export const testsTip = (pr: { done: number; total: number | null }) =>
  pr.total === null ? `${pr.done} done · plan has no test count` : `${pr.done} of ${pr.total} tests have a run or result`;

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
    <Tip
      tip={days === null ? "No date to count from" : `Days at current stage${overdue ? ` · over ${WAIT_TARGET_DAYS}-day target` : ""}`}
      className={`inline-flex min-w-[3rem] justify-center rounded-md px-2 py-0.5 text-[0.875rem] font-bold tabular-nums ${
        overdue ? "bg-red-50 text-red-700" : "border border-slate-200 text-slate-700"
      }`}
    >
      {days === null ? "—" : days < 1 ? "<1d" : `${days}d`}
    </Tip>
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
  keepSpace = false,
}: {
  page: number;
  pages: number;
  total: number;
  size: number;
  setPage: (n: number) => void;
  noun?: string;
  keepSpace?: boolean; // hold the pager's height even with nothing listed (fixed-height pages)
}) {
  if (total === 0)
    return keepSpace ? (
      <div aria-hidden className="invisible mt-auto flex items-center pt-4 text-[0.875rem]">
        <span>0 of 0</span>
      </div>
    ) : null;
  const from = page * size + 1;
  const to = Math.min(total, from + size - 1);
  const btn =
    "grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";
  return (
    <div className="mt-auto flex items-center justify-between gap-3 pt-4 text-[0.875rem] text-slate-500">
      <span className="tabular-nums">
        {from}–{to} of {total} {noun}
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1.5">
          <Tip tip="Previous page" className="inline-flex">
            <button className={btn} onClick={() => setPage(page - 1)} disabled={page === 0} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </button>
          </Tip>
          <span className="min-w-[3.5rem] text-center font-semibold tabular-nums text-slate-700">
            {page + 1} / {pages}
          </span>
          <Tip tip="Next page" className="inline-flex">
            <button className={btn} onClick={() => setPage(page + 1)} disabled={page >= pages - 1} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </button>
          </Tip>
        </div>
      )}
    </div>
  );
}

// Shared table chrome so every list on the dashboard reads the same way.
export const TH = "px-3 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 first:rounded-l-lg first:pl-4 last:rounded-r-lg last:pr-4";
export const TD = "px-3 py-3 align-middle first:pl-4 last:pr-4";
// one-line rows for pages that must fit one screen
export const TD_DENSE = "px-3 py-2 align-middle first:pl-4 last:pr-4";

// Plan id (full id on hover) with its part: two lines, or one line when dense.
export function PlanCell({ p, dense = false }: { p: { id: string; partName: string; name: string }; dense?: boolean }) {
  const part = p.partName || p.name;
  if (dense)
    return (
      <div className="flex min-w-0 items-baseline gap-2">
        <Tip tip={p.id} className="shrink-0 font-bold text-slate-900">
          {shortId(p.id)}
        </Tip>
        <Truncate className="min-w-0 text-slate-500">{part}</Truncate>
      </div>
    );
  return (
    <>
      <div className="font-bold text-slate-900">
        <Tip tip={p.id}>{shortId(p.id)}</Tip>
      </div>
      <Truncate className="text-slate-500">{part}</Truncate>
    </>
  );
}

// A bold value with a muted detail: under it, or after it on the same line when dense.
export function StackCell({ main, sub, dense = false }: { main: string; sub?: string; dense?: boolean }) {
  if (dense)
    return (
      <div className="flex min-w-0 items-baseline gap-1.5">
        <Truncate className="max-w-[65%] shrink-0 font-semibold text-slate-800">{main}</Truncate>
        {sub && <Truncate className="min-w-0 text-slate-500">{`· ${sub}`}</Truncate>}
      </div>
    );
  return (
    <>
      <Truncate className="font-semibold text-slate-800">{main}</Truncate>
      {sub && <Truncate className="text-slate-500">{sub}</Truncate>}
    </>
  );
}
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
};

// LG_REL_REFREFRIGERATOR_778 → REF-778, LG_MP_… → MP REF-…
export function shortId(id: string) {
  const m = id.match(/^LG_(REL|MP)_([A-Z0-9]+)_(\d+)$/);
  const code = m && (SHORT_CODES[m[2]] ?? (m[2].endsWith("CEILINGFAN") ? "CF" : m[2].slice(0, 4)));
  return m ? `${m[1] === "MP" ? "MP " : ""}${code}-${m[3]}` : id;
}
