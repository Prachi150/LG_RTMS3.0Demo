import { useState } from "react";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { DateRange, RANGE_PRESETS, RangePreset, resolveRange } from "./data";
import { PANEL, usePopover } from "./controls";
import { Tip } from "./ui";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

const pad = (n: number) => String(n).padStart(2, "0");
const dayOf = (ms: number) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
const sameDay = (a: Date | null, b: Date | null) => !!a && !!b && a.getTime() === b.getTime();
const toText = (d: Date | null) => (d ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}` : "");
const toTime = (ms: number) => `${pad(new Date(ms).getHours())}:${pad(new Date(ms).getMinutes())}`;
const fmtDay = (ms: number) => new Date(ms).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

// "30/10/2026" → Date, or null when it isn't a real day.
function parseText(s: string): Date | null {
  const m = s.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const d = new Date(+m[3], +m[2] - 1, +m[1]);
  return d.getDate() === +m[1] && d.getMonth() === +m[2] - 1 ? d : null;
}
const withTime = (d: Date, hhmm: string, endOfMinute = false) => {
  const [h, m] = hhmm.split(":").map(Number);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h || 0, m || 0, endOfMinute ? 59 : 0, endOfMinute ? 999 : 0).getTime();
};

const presetLabel = (p: RangePreset) => (p === "custom" ? "Custom" : RANGE_PRESETS.find((x) => x.id === p)?.label ?? "All Time");

export function rangeSummary(r: DateRange, asOf: Date) {
  const { from, to } = resolveRange(r, asOf);
  if (from === null && to === null) return "All dates";
  if (from !== null && to !== null) return `${fmtDay(from)} - ${fmtDay(to)}`;
  return from !== null ? `From ${fmtDay(from)}` : `Until ${fmtDay(to!)}`;
}

// The range is applied to each test plan's submission date.
function rangeTip(r: DateRange, asOf: Date) {
  const { from, to } = resolveRange(r, asOf);
  const when =
    from !== null && to !== null
      ? `between ${fmtDay(from)} and ${fmtDay(to)}`
      : from !== null
      ? `from ${fmtDay(from)}`
      : to !== null
      ? `until ${fmtDay(to)}`
      : "on any date";
  return `Plans submitted ${when}`;
}

function Field({
  label,
  value,
  onChange,
  onBlur,
  type = "text",
  invalid,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  type?: "text" | "time";
  invalid?: boolean;
  placeholder?: string;
}) {
  return (
    <label
      className={`relative flex flex-col rounded-lg border px-3 pb-1.5 pt-1 transition focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/15 ${
        invalid ? "border-red-400" : "border-slate-200"
      }`}
    >
      <span className={`text-xs font-medium ${invalid ? "text-red-700" : "text-blue-700"}`}>{label} *</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        className="w-full bg-transparent text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:outline-none"
      />
    </label>
  );
}

export default function DateRangePicker({ value, onChange, asOf }: { value: DateRange; onChange: (r: DateRange) => void; asOf: Date }) {
  const { open, setOpen, ref } = usePopover();
  const today = dayOf(asOf.getTime());

  // Draft state: nothing reaches the dashboard until Apply.
  const [preset, setPreset] = useState<RangePreset>(value.preset);
  const [start, setStart] = useState<Date | null>(null);
  const [end, setEnd] = useState<Date | null>(null);
  const [startText, setStartText] = useState("");
  const [endText, setEndText] = useState("");
  const [startTime, setStartTime] = useState("00:00");
  const [endTime, setEndTime] = useState("23:59");
  const [picking, setPicking] = useState(false);
  const [hover, setHover] = useState<Date | null>(null);
  const [view, setView] = useState({ y: today.getFullYear(), m: today.getMonth() });
  const [monthGrid, setMonthGrid] = useState(false);

  const load = (r: DateRange) => {
    const { from, to } = resolveRange(r, asOf);
    const s = from !== null ? dayOf(from) : null;
    const e = to !== null ? dayOf(to) : null;
    setPreset(r.preset);
    setStart(s);
    setEnd(e);
    setStartText(toText(s));
    setEndText(toText(e));
    setStartTime(from !== null ? toTime(from) : "00:00");
    setEndTime(to !== null ? toTime(to) : "23:59");
    setPicking(false);
    const focus = e ?? s ?? today;
    setView({ y: focus.getFullYear(), m: focus.getMonth() });
    setMonthGrid(false);
  };

  const custom = (s: Date | null, e: Date | null) => {
    setPreset("custom");
    setStart(s);
    setEnd(e);
    setStartText(toText(s));
    setEndText(toText(e));
  };

  const clickDay = (d: Date) => {
    if (!picking || !start) {
      custom(d, null);
      setPicking(true);
    } else {
      const [a, b] = d < start ? [d, start] : [start, d];
      custom(a, b);
      setPicking(false);
    }
  };

  const startBad = startText !== "" && !parseText(startText);
  const endBad = endText !== "" && !parseText(endText);
  const finalEnd = end ?? start;
  const from = start ? withTime(start, startTime) : null;
  const to = finalEnd ? withTime(finalEnd, endTime, true) : null;
  const orderBad = from !== null && to !== null && from > to;
  const canApply = preset !== "custom" || (!!start && !startBad && !endBad && !orderBad);

  const apply = () => {
    if (!canApply) return;
    onChange(preset === "custom" ? { preset, from: from!, to: to! } : { preset });
    setOpen(false);
  };

  // Calendar cells for the viewed month, Sunday first.
  const first = new Date(view.y, view.m, 1);
  const days = new Date(view.y, view.m + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(first.getDay()).fill(null), ...Array.from({ length: days }, (_, i) => new Date(view.y, view.m, i + 1))];
  const lo = start;
  const hi = end ?? (picking && hover && start ? hover : null);
  const [rangeA, rangeB] = lo && hi ? (hi < lo ? [hi, lo] : [lo, hi]) : [lo, lo];
  const step = (n: number) => setView(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));

  return (
    <div ref={ref} className="relative">
      <Tip
        as="button"
        tip={rangeTip(value, asOf)}
        onClick={() => {
          if (open) return setOpen(false);
          load(value);
          setOpen(true);
        }}
        aria-expanded={open}
        className={`flex h-9 items-center gap-2 rounded-lg border bg-white pl-3 pr-2 text-[0.875rem] transition hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
          value.preset !== "all" ? "border-slate-400" : "border-slate-200"
        }`}
      >
        <span className="font-semibold text-slate-500">Duration:</span>
        <span className="rounded-md bg-slate-900 px-2 py-0.5 text-xs font-semibold text-white">{presetLabel(value.preset)}</span>
        <span className="hidden max-w-[260px] truncate tabular-nums text-slate-800 sm:inline">{rangeSummary(value, asOf)}</span>
        <CalendarDays className="h-4 w-4 text-slate-500" />
      </Tip>

      {open && (
        <div className={`${PANEL} flex w-[min(620px,calc(100vw-2rem))] flex-col overflow-hidden`}>
          <div className="flex flex-col sm:flex-row">
            <ul className="flex gap-1 overflow-x-auto border-b border-slate-100 p-2 sm:max-h-[440px] sm:w-56 sm:shrink-0 sm:flex-col sm:overflow-y-auto sm:border-b-0 sm:border-r">
              {[{ id: "custom" as const, label: "Custom" }, ...RANGE_PRESETS].map((p) => (
                <li key={p.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => (p.id === "custom" ? setPreset("custom") : load({ preset: p.id }))}
                    className={`w-full whitespace-nowrap rounded-lg px-3 py-2 text-left text-[0.875rem] transition ${
                      preset === p.id ? "bg-slate-100 font-semibold text-slate-900" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>

            <div className="flex-1 p-4">
              <div className="grid grid-cols-2 gap-3">
                <Field
                  label="Start Date"
                  value={startText}
                  placeholder="dd/mm/yyyy"
                  invalid={startBad}
                  onChange={setStartText}
                  onBlur={() => {
                    const d = parseText(startText);
                    if (d) {
                      custom(d, end && end < d ? d : end);
                      setView({ y: d.getFullYear(), m: d.getMonth() });
                    }
                  }}
                />
                <Field
                  label="Start Time"
                  type="time"
                  value={startTime}
                  onChange={(v) => {
                    setStartTime(v);
                    if (preset !== "custom") custom(start, end);
                  }}
                />
                <Field
                  label="End Date"
                  value={endText}
                  placeholder="dd/mm/yyyy"
                  invalid={endBad}
                  onChange={setEndText}
                  onBlur={() => {
                    const d = parseText(endText);
                    if (d) {
                      custom(start && start > d ? d : start ?? d, d);
                      setView({ y: d.getFullYear(), m: d.getMonth() });
                    }
                  }}
                />
                <Field
                  label="End Time"
                  type="time"
                  value={endTime}
                  invalid={orderBad}
                  onChange={(v) => {
                    setEndTime(v);
                    if (preset !== "custom") custom(start, end);
                  }}
                />
              </div>
              {orderBad && <p className="mt-2 text-xs font-medium text-red-700">The end must be after the start.</p>}
              {preset === "all" && <p className="mt-2 text-xs text-slate-500">Showing every plan regardless of submission date.</p>}

              <div className="mt-4 border-t border-slate-100 pt-3">
                <div className="mb-2 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setMonthGrid(!monthGrid)}
                    className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[0.875rem] font-semibold uppercase tracking-wide text-slate-800 hover:bg-slate-100"
                  >
                    {monthGrid ? view.y : `${MONTHS[view.m]} ${view.y}`}
                    <ChevronDown className={`h-4 w-4 transition ${monthGrid ? "rotate-180" : ""}`} />
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={monthGrid ? "Previous year" : "Previous month"}
                      onClick={() => (monthGrid ? setView((v) => ({ ...v, y: v.y - 1 })) : step(-1))}
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={monthGrid ? "Next year" : "Next month"}
                      onClick={() => (monthGrid ? setView((v) => ({ ...v, y: v.y + 1 })) : step(1))}
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-600 hover:bg-slate-100"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {monthGrid ? (
                  <div className="grid grid-cols-4 gap-1.5 py-2">
                    {MONTHS.map((name, i) => (
                      <button
                        key={name}
                        type="button"
                        onClick={() => {
                          setView((v) => ({ ...v, m: i }));
                          setMonthGrid(false);
                        }}
                        className={`rounded-lg py-2.5 text-[0.875rem] font-medium transition ${
                          i === view.m ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-7" onMouseLeave={() => setHover(null)}>
                    {WEEKDAYS.map((w, i) => (
                      <div key={i} className="pb-1.5 text-center text-xs font-medium text-slate-500">
                        {w}
                      </div>
                    ))}
                    {cells.map((d, i) => {
                      if (!d) return <div key={i} />;
                      const isA = sameDay(d, rangeA);
                      const isB = sameDay(d, rangeB);
                      const inside = !!rangeA && !!rangeB && d > rangeA && d < rangeB;
                      const span = rangeA && rangeB && !sameDay(rangeA, rangeB);
                      return (
                        <div key={i} className="relative flex h-10 items-center justify-center">
                          {(inside || (span && (isA || isB))) && (
                            <span
                              className={`absolute inset-y-1 bg-slate-100 ${isA ? "left-1/2 right-0" : isB ? "left-0 right-1/2" : "inset-x-0"}`}
                            />
                          )}
                          <button
                            type="button"
                            onClick={() => clickDay(d)}
                            onMouseEnter={() => setHover(d)}
                            className={`relative grid h-8 w-8 place-items-center rounded-full text-[0.875rem] tabular-nums transition ${
                              isA || isB
                                ? "bg-slate-900 font-semibold text-white"
                                : sameDay(d, today)
                                ? "font-semibold text-slate-900 ring-1 ring-slate-400"
                                : d > today
                                ? "text-slate-400 hover:bg-slate-100"
                                : "text-slate-800 hover:bg-slate-200"
                            }`}
                          >
                            {d.getDate()}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
                {picking && <p className="mt-1 text-xs text-slate-500">Now pick the end date.</p>}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 px-4 py-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-9 rounded-lg border border-slate-200 px-4 text-[0.875rem] font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={!canApply}
              className="h-9 rounded-lg bg-slate-900 px-5 text-[0.875rem] font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
