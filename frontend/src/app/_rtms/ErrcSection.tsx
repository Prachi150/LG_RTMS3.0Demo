import { useState } from "react";
import { CircleArrowDown, CircleArrowUp, CircleMinus, CirclePlus, Grid2x2, Sparkles } from "lucide-react";
import { TestPlan, fmtDate, shortCategory } from "./data";
import { ERRC_OPS, ErrcData, ErrcEntry, ErrcOp, OP_INFO, SUGGESTION_INFO, samplesText } from "./errc";
import { Segmented } from "./controls";
import { Card, Pager, TD_DENSE, TH, Tip, TR, Truncate, shortId, usePaged } from "./ui";
import ErrcDetail from "./ErrcDetail";

const OP_STYLE: Record<ErrcOp, { badge: string; chip: string; icon: React.ReactNode }> = {
  eliminate: { badge: "border-rose-200 bg-rose-50 text-rose-700", chip: "text-rose-600", icon: <CircleMinus className="h-4 w-4" /> },
  reduce: { badge: "border-amber-200 bg-amber-50 text-amber-800", chip: "text-amber-600", icon: <CircleArrowDown className="h-4 w-4" /> },
  raise: { badge: "border-emerald-200 bg-emerald-50 text-emerald-700", chip: "text-emerald-600", icon: <CircleArrowUp className="h-4 w-4" /> },
  create: { badge: "border-blue-200 bg-blue-50 text-blue-700", chip: "text-blue-600", icon: <CirclePlus className="h-4 w-4" /> },
};

const STATUS_STYLE = {
  open: "border-indigo-200 bg-indigo-50 text-indigo-700",
  accepted: "border-emerald-200 bg-emerald-50 text-emerald-700",
  rejected: "border-slate-300 bg-slate-100 text-slate-600",
} as const;

export function OpBadge({ entry }: { entry: ErrcEntry }) {
  const op = entry.op;
  return (
    <Tip
      tip={op ? OP_INFO[op].tip : "Operation not recognised"}
      className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${
        op ? OP_STYLE[op].badge : "border-slate-200 bg-slate-50 text-slate-600"
      }`}
    >
      {op ? OP_INFO[op].label : entry.opText || "—"}
    </Tip>
  );
}

function appliedText(e: ErrcEntry) {
  if (!e.appliedTo.length) return null;
  const items = e.appliedTo.reduce((n, a) => n + a.itemIds.length, 0);
  const first = e.appliedTo[0].planId ? shortId(e.appliedTo[0].planId) : e.appliedTo[0].mpId;
  const more = e.appliedTo.length > 1 ? ` +${e.appliedTo.length - 1}` : "";
  return `${first}${more}${items ? ` · ${items} ${items === 1 ? "item" : "items"}` : ""}`;
}

const ROW_H = "h-[2.75rem]";
type View = "tests" | "suggestions"; // "tests": the ERRC actions

interface Scope {
  errc: ErrcData;
  categories: string[]; // [] = every category
  suppliers?: string[]; // [] = every supplier
  plans: TestPlan[];
  source: "snapshot" | "live";
  onOpenPlan: (p: TestPlan) => void;
  planOpen: boolean;
}

// What both ERRC views share: the records in scope, the tests / suggestions switch, the operation pick,
// the open record and the coverage note.
function useErrc({ errc, categories, suppliers = [], source }: Scope, pageSize: number) {
  const [view, setView] = useState<View>("tests");
  const [op, setOp] = useState<ErrcOp | null>(null);
  const [detail, setDetail] = useState<ErrcEntry | null>(null);
  const inView = (e: ErrcEntry) =>
    (!categories.length || categories.includes(e.category)) && (!suppliers.length || suppliers.includes(e.supplier));
  const tests = errc.actions.filter(inView);
  const suggestions = errc.suggestions.filter(inView);
  const listed = view === "tests" ? tests : suggestions;
  const rows = listed.filter((e) => !op || e.op === op);
  const table = usePaged(rows, pageSize);
  // ERRC is fetched per category: name the picked ones it holds nothing for, and what an export covers
  const missing = categories.filter((c) => !errc.categories.includes(c));
  const note = missing.length
    ? `No ERRC data loaded for ${missing.join(", ")}`
    : source === "snapshot" && !categories.length && errc.categories.length
      ? `ERRC export holds ${errc.categories.join(", ")} only`
      : undefined;
  const empty = `No ERRC ${view === "tests" ? "actions" : "suggestions"}${op ? ` to ${OP_INFO[op].label.toLowerCase()}` : ""} for the categories in view`;
  return { view, setView, op, setOp, detail, setDetail, tests, suggestions, listed, rows, table, note, empty };
}

const INFO =
  "Eliminate, reduce, raise or create: changes to the tests of the MP (Master Plan) test plans, one test item each. Suggestions come from the CDR trend rule; an accepted one becomes an ERRC action. Click one for its details.";

function OpChips({ x }: { x: ReturnType<typeof useErrc> }) {
  return (
    <>
      {ERRC_OPS.map((o) => {
        const n = x.listed.filter((e) => e.op === o).length;
        const on = x.op === o;
        return (
          <Tip
            as="button"
            key={o}
            tip={`${OP_INFO[o].tip} · click to list only these`}
            aria-pressed={on}
            onClick={() => x.setOp(on ? null : o)}
            className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[0.875rem] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
              on ? "border-blue-600 bg-blue-50 text-blue-800 ring-1 ring-blue-600" : "border-slate-200 text-slate-700 hover:border-blue-200 hover:bg-slate-50"
            }`}
          >
            <span className={OP_STYLE[o].chip}>{OP_STYLE[o].icon}</span>
            <span className="tabular-nums">{n}</span>
            {OP_INFO[o].label}
          </Tip>
        );
      })}
    </>
  );
}

function ViewSwitch({ x }: { x: ReturnType<typeof useErrc> }) {
  return (
    <Segmented
      value={x.view}
      onChange={(v) => x.setView(v)}
      items={[
        { id: "tests", label: `Actions ${x.tests.length}`, tip: "ERRC actions on the MP plans" },
        { id: "suggestions", label: `Suggestions ${x.suggestions.length}`, tip: "CDR-rule suggestions: open, accepted or rejected" },
      ]}
    />
  );
}

function StatusBadge({ e }: { e: ErrcEntry }) {
  if (!e.status) return <span className="text-slate-400">—</span>;
  return (
    <Tip tip={SUGGESTION_INFO[e.status].tip} className={`inline-flex rounded-md border px-2 py-0.5 text-xs font-semibold ${STATUS_STYLE[e.status]}`}>
      {SUGGESTION_INFO[e.status].label}
    </Tip>
  );
}

// Compact list for the dashboard's side column: three records a page, each on three short lines.
export function ErrcPanel(props: Scope) {
  const x = useErrc(props, 3);
  return (
    <Card icon={<Grid2x2 />} title="ERRC Actions" info={INFO} subtitle={x.note} right={<ViewSwitch x={x} />}>
      <div className="flex flex-wrap gap-2">
        <OpChips x={x} />
      </div>
      <div className="mt-3 flex flex-1 flex-col gap-2">
        {x.table.rows.map((e) => (
          <div
            key={e.id}
            role="button"
            tabIndex={0}
            onClick={() => x.setDetail(e)}
            onKeyDown={(k) => k.key === "Enter" && x.setDetail(e)}
            className="flex h-[4.5rem] shrink-0 cursor-pointer flex-col justify-center gap-0.5 rounded-xl border border-slate-200 px-3 transition hover:border-blue-200 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <div className="flex min-w-0 items-center gap-2">
              <OpBadge entry={e} />
              <span className="min-w-0 truncate text-[0.875rem]">
                <span className="font-bold text-slate-900">{e.testName || "—"}</span>
                {e.partName && <span className="text-slate-500"> · {e.partName}</span>}
              </span>
              <Tip tip={e.category} className="ml-auto shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600">
                {shortCategory(e.category)}
              </Tip>
            </div>
            <div className="truncate text-[0.875rem] text-slate-700">
              {e.change || "—"}
              {samplesText(e) && <span className="text-slate-500"> · samples {samplesText(e)}</span>}
            </div>
            <div className="flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
              {x.view === "suggestions" ? <StatusBadge e={e} /> : <span className="truncate">{appliedText(e) ?? "Not applied to a plan"}</span>}
              <span className="shrink-0">· added {fmtDate(e.createdAt)}</span>
            </div>
          </div>
        ))}
        {x.rows.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-200 px-4 text-center text-[0.875rem] text-slate-500">
            {x.empty}
          </div>
        )}
      </div>
      <Pager {...x.table} noun={x.view === "tests" ? "ERRC actions" : "suggestions"} keepSpace />
      {x.detail && (
        <ErrcDetail entry={x.detail} plans={props.plans} onOpenPlan={props.onOpenPlan} onClose={() => x.setDetail(null)} paused={props.planOpen} />
      )}
    </Card>
  );
}

// ERRC actions as a table, for a category page (under its plans).
// Shown only while the Plan Type filter is MP alone: ERRC changes belong to the MP (Master Plan) test plans.
export default function ErrcSection(props: Scope) {
  const x = useErrc(props, 4);
  const { view, table, rows } = x;
  return (
    <Card
      icon={<Grid2x2 />}
      title="ERRC Actions"
      info={INFO}
      subtitle={x.note}
      right={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <OpChips x={x} />
          <ViewSwitch x={x} />
        </div>
      }
    >
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[52rem] table-fixed text-left text-[0.875rem]">
          <colgroup>
            {[19, 11, 10, 21, 14, 15, 10].map((w, i) => (
              <col key={i} style={{ width: `${w}%` }} />
            ))}
          </colgroup>
          <thead className="bg-slate-50">
            <tr>
              <th className={TH}>Part</th>
              <th className={TH}>Test</th>
              <th className={TH}>Action</th>
              <th className={TH}>Change</th>
              <th className={TH}>Samples</th>
              <th className={TH}>{view === "tests" ? "Applied to" : "Status"}</th>
              <th className={TH}>Added</th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((e) => (
              <tr key={e.id} tabIndex={0} onClick={() => x.setDetail(e)} onKeyDown={(k) => k.key === "Enter" && x.setDetail(e)} className={`${TR} ${ROW_H}`}>
                <td className={TD_DENSE}>
                  <div className="flex min-w-0 items-center gap-2">
                    <Tip tip={e.category} className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-600">
                      {shortCategory(e.category)}
                    </Tip>
                    <Tip tip={[e.partName, e.partNumber, e.supplier].filter(Boolean).join(" · ")} className="min-w-0 truncate">
                      <span className="font-bold text-slate-900">{e.partName || "—"}</span>
                      {e.supplier && <span className="text-slate-500"> · {e.supplier}</span>}
                    </Tip>
                  </div>
                </td>
                <td className={TD_DENSE}>
                  <Truncate className="font-semibold text-slate-800">{e.testName || "—"}</Truncate>
                </td>
                <td className={TD_DENSE}>
                  <OpBadge entry={e} />
                </td>
                <td className={TD_DENSE}>
                  <Truncate className="text-slate-700">{e.change || "—"}</Truncate>
                </td>
                <td className={TD_DENSE}>
                  <Tip tip={e.frequency ? `Samples before → after · ${e.frequency}` : "Samples before → after"} className="block truncate">
                    <span className="font-semibold tabular-nums text-slate-800">{samplesText(e) || "—"}</span>
                    {e.frequency && <span className="text-slate-500"> · {e.frequency}</span>}
                  </Tip>
                </td>
                <td className={TD_DENSE}>
                  {view === "suggestions" ? (
                    <StatusBadge e={e} />
                  ) : appliedText(e) ? (
                    <Truncate className="text-slate-700">{appliedText(e)!}</Truncate>
                  ) : (
                    <span className="text-slate-400">Not applied</span>
                  )}
                </td>
                <td className={TD_DENSE}>
                  <span className="flex items-center gap-1.5 tabular-nums text-slate-700">
                    {fmtDate(e.createdAt)}
                    {view === "tests" && e.source === "suggestion" && (
                      <Tip tip="From an accepted CDR suggestion" className="text-indigo-500">
                        <Sparkles className="h-3.5 w-3.5" />
                      </Tip>
                    )}
                  </span>
                </td>
              </tr>
            ))}
            {/* blank rows up to a full page, so the section keeps its height whatever it lists */}
            {Array.from({ length: table.size - table.rows.length }, (_, i) => (
              <tr key={`pad-${i}`} aria-hidden={!(rows.length === 0 && i === 0)} className={`border-b border-transparent ${ROW_H}`}>
                <td colSpan={7} className={`${TD_DENSE} text-center text-slate-500`}>
                  {rows.length === 0 && i === 0 ? x.empty : ""}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager {...table} noun={view === "tests" ? "ERRC actions" : "suggestions"} keepSpace />

      {x.detail && (
        <ErrcDetail entry={x.detail} plans={props.plans} onOpenPlan={props.onOpenPlan} onClose={() => x.setDetail(null)} paused={props.planOpen} />
      )}
    </Card>
  );
}
