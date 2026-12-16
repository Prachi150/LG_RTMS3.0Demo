import { ListChecks } from "lucide-react";
import { Step, StepFilter, TestPlan, fmtDate, isOverdue, isWaiting, matchingSteps, progressOf } from "./data";
import { Card, EmptyRow, Pager, PlanCell, StackCell, StatusBadge, TD, TH, Tip, TR, Truncate, WaitPill, usePaged } from "./ui";

// A drill-down: the plans behind a number somewhere on the dashboard (a stage-table cell, a category
// tile figure, a chart bar or point). `step` adds the matching sign-off records as a column.
export interface ListView {
  title: string;
  subtitle?: string;
  pick: (p: TestPlan) => boolean;
  step?: StepFilter;
}

const STATE_LABEL: Record<Step["state"], string> = { approved: "Approved", current: "Pending", rejected: "Rejected", pending: "Not reached" };
const STATE_TONE: Record<Step["state"], string> = {
  approved: "text-emerald-700",
  current: "text-amber-600",
  rejected: "text-red-600",
  pending: "text-slate-400",
};

const who = (email?: string) => (email ? email.split("@")[0] : "");

// One sign-off record, on one line: state (when the list mixes them), stage (when it spans stages), who and when.
function StepCell({ s, filter }: { s: Step; filter: StepFilter }) {
  if (s.state === "current")
    return (
      <div className="flex min-w-0 items-center gap-2">
        {!filter.state && <span className={`shrink-0 font-semibold ${STATE_TONE.current}`}>Pending</span>}
        {!filter.stage && <Truncate className="min-w-0 font-semibold text-slate-800">{s.stage}</Truncate>}
        {s.approvers.length > 0 && <Truncate className="min-w-0 text-slate-500">{s.approvers.join(", ")}</Truncate>}
      </div>
    );
  const head = [!filter.state && STATE_LABEL[s.state], !filter.stage && s.stage].filter(Boolean).join(" · ");
  const by = [who(s.approvedBy), s.at && fmtDate(s.at)].filter(Boolean).join(" · ");
  return (
    <Tip as="div" tip={stepText(s)} className="min-w-0">
      <div className="flex min-w-0 items-baseline gap-1.5">
        {head && <span className={`shrink-0 font-semibold ${STATE_TONE[s.state]}`}>{head}</span>}
        <span className="truncate text-slate-700">{by || "—"}</span>
      </div>
      {s.remarks && <div className="truncate text-slate-500">“{s.remarks}”</div>}
    </Tip>
  );
}

const stepText = (s: Step) =>
  [STATE_LABEL[s.state], s.stage, s.approvedBy && `by ${s.approvedBy}`, s.at && fmtDate(s.at), s.remarks && `“${s.remarks}”`].filter(Boolean).join(" · ");

// Several matching records (a plan approved at more than one stage): one line naming the stages, latest
// date after them; each record in full on hover. Keeps every row the same height.
function StepsSummary({ steps, filter }: { steps: Step[]; filter: StepFilter }) {
  const latest = steps.reduce<Date | undefined>((d, s) => (s.at && (!d || s.at > d) ? s.at : d), undefined);
  return (
    <Tip
      as="div"
      tip={
        <ul className="space-y-0.5">
          {steps.map((s, i) => (
            <li key={i}>{stepText(s)}</li>
          ))}
        </ul>
      }
      className="min-w-0"
    >
      <div className="flex min-w-0 items-baseline gap-1.5">
        <span className="shrink-0 font-semibold text-slate-800">{steps.length} stages</span>
        <span className="truncate text-slate-700">{steps.map((s) => (filter.state ? s.stage : `${s.stage} (${STATE_LABEL[s.state].toLowerCase()})`)).join(" → ")}</span>
      </div>
      {latest && <div className="truncate text-slate-500">latest {fmtDate(latest)}</div>}
    </Tip>
  );
}

// Where a plan that is not waiting on a sign-off stands
function nowAt(p: TestPlan): { main: string; sub?: string } {
  if (p.phase === "Testing") {
    const pr = progressOf(p);
    return { main: "Testing", sub: `${pr.done}/${pr.total ?? "?"} tests done` };
  }
  if (p.phase === "Rejected")
    return { main: `${p.rejection?.kind ?? "Test plan"} · ${p.rejection?.stage ?? p.stage ?? "—"}`, sub: p.rejection?.reason || "No reason recorded" };
  if (p.phase === "Completed") return { main: "Report signed off", sub: p.report?.waitingSince ? fmtDate(p.report.waitingSince) : undefined };
  const chain = p.phase === "Report Under Approval" ? "Result report sign-off" : "Test plan sign-off";
  return { main: p.stage ?? "—", sub: isWaiting(p) ? chain : `Submitted ${fmtDate(p.submittedAt)}` };
}

const lastAt = (steps: Step[]) => Math.max(0, ...steps.map((s) => s.at?.getTime() ?? 0));

export default function PlanList({ view, plans, onOpen }: { view: ListView; plans: TestPlan[]; onOpen: (p: TestPlan) => void }) {
  const step = view.step;
  // open sign-offs longest first; otherwise the latest sign-off (or submission) first
  const rows = plans
    .filter(view.pick)
    .map((p) => ({ p, steps: step ? matchingSteps(p, step) : [] }))
    .sort((a, b) =>
      step && step.state !== "current"
        ? lastAt(b.steps) - lastAt(a.steps)
        : isWaiting(b.p) !== isWaiting(a.p)
          ? Number(isWaiting(b.p)) - Number(isWaiting(a.p))
          : (b.p.waitingDays ?? -1) - (a.p.waitingDays ?? -1) || (b.p.submittedAt?.getTime() ?? 0) - (a.p.submittedAt?.getTime() ?? 0)
    );
  const table = usePaged(rows, 8);

  return (
    <Card icon={<ListChecks />} title={`${rows.length} ${rows.length === 1 ? "test plan" : "test plans"}`} info="Click a row for the plan's full details">
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[48rem] table-fixed text-left text-[0.875rem]">
          {/* evenly spaced: every column the same width, Plan / part (id and part name) a little wider;
              in a sign-off list the sign-off column (who and when) gets the extra instead */}
          <colgroup>
            {(step ? [18, 14, 14, 26, 14, 14] : [20, 16, 16, 16, 16, 16]).map((w, i) => (
              <col key={i} style={{ width: `${w}%` }} />
            ))}
          </colgroup>
          <thead className="bg-slate-50">
            <tr>
              <th className={TH}>Plan / part</th>
              <th className={TH}>Category</th>
              <th className={TH}>Supplier</th>
              <th className={TH}>{step ? "Sign-off" : "Stage at"}</th>
              <th className={TH}>Days</th>
              <th className={TH}>Status</th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map(({ p, steps }) => (
              <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={TR}>
                <td className={TD}>
                  <PlanCell p={p} />
                </td>
                <td className={`${TD} text-slate-700`}>
                  <Truncate>{p.category || "—"}</Truncate>
                </td>
                <td className={TD}>
                  <Truncate className="text-slate-700">{p.supplier || "—"}</Truncate>
                </td>
                <td className={TD}>
                  {step ? (
                    steps.length > 1 ? (
                      <StepsSummary steps={steps} filter={step} />
                    ) : (
                      steps[0] && <StepCell s={steps[0]} filter={step} />
                    )
                  ) : (
                    <StackCell {...nowAt(p)} />
                  )}
                </td>
                <td className={TD}>
                  {isWaiting(p) ? (
                    <WaitPill days={p.waitingDays} overdue={isOverdue(p)} />
                  ) : (
                    <Tip tip="Not waiting on a sign-off" className="text-slate-400">
                      —
                    </Tip>
                  )}
                </td>
                <td className={TD}>
                  <StatusBadge phase={p.phase} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && <EmptyRow cols={6}>No test plans here for the current filters</EmptyRow>}
          </tbody>
        </table>
      </div>
      <Pager {...table} noun="plans" />
    </Card>
  );
}
