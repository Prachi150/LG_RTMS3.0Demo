import { FlaskConical } from "lucide-react";
import { TestPlan, TestRun, fmtDateTime } from "./data";
import { Card, EmptyRow, Pager, ProgressBar, TD, TH, TR, shortId, usePaged } from "./ui";

// Share of the planned window (start → planned end) already used.
function elapsedPct(r: TestRun, asOf: Date) {
  if (!r.start || !r.dueAt || r.dueAt <= r.start) return null;
  return Math.max(0, Math.min(100, Math.round(((asOf.getTime() - r.start.getTime()) / (r.dueAt.getTime() - r.start.getTime())) * 100)));
}

export default function RunningTests({
  runs,
  plans,
  asOf,
  onOpen,
}: {
  runs: TestRun[];
  plans: TestPlan[];
  asOf: Date;
  onOpen: (p: TestPlan) => void;
}) {
  const byId = new Map(plans.map((p) => [p.id, p]));
  // Late runs first, then the ones closest to their planned end.
  const running = runs
    .filter((r) => r.running)
    .sort((a, b) => Number(b.overPlan) - Number(a.overPlan) || (a.dueAt?.getTime() ?? Infinity) - (b.dueAt?.getTime() ?? Infinity));
  const page = usePaged(running, 8);
  const late = running.filter((r) => r.overPlan).length;

  return (
    <Card
      title="Tests Running Now"
      subtitle="In-progress runs across all chambers and non-chamber tests"
      right={
        <span
          className={`flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1 text-[13px] font-semibold ${
            late ? "bg-red-50 text-red-700" : "bg-blue-50 text-blue-700"
          }`}
        >
          <FlaskConical className="h-4 w-4" />
          {running.length} running{late ? ` · ${late} past planned end` : ""}
        </span>
      }
    >
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[860px] table-fixed text-left text-[13px]">
          <colgroup>
            <col className="w-[12%]" />
            <col className="w-[22%]" />
            <col className="w-[14%]" />
            <col className="w-[16%]" />
            <col className="w-[22%]" />
            <col className="w-[14%]" />
          </colgroup>
          <thead className="bg-slate-50">
            <tr>
              <th className={TH}>Chamber</th>
              <th className={TH}>Test</th>
              <th className={TH}>Plan</th>
              <th className={TH}>Inspector</th>
              <th className={TH}>Started → planned end</th>
              <th className={TH}>Elapsed</th>
            </tr>
          </thead>
          <tbody>
            {page.rows.map((r) => {
              const plan = byId.get(r.planId);
              const pct = elapsedPct(r, asOf);
              const open = plan ? () => onOpen(plan) : undefined;
              return (
                <tr
                  key={r.id}
                  tabIndex={open ? 0 : -1}
                  onClick={open}
                  onKeyDown={(e) => e.key === "Enter" && open?.()}
                  className={open ? TR : "border-b border-slate-100 last:border-0"}
                >
                  <td className={`${TD} font-semibold text-slate-800`}>{r.deviceName}</td>
                  <td className={TD}>
                    <div className="truncate font-semibold text-slate-900" title={r.testName}>
                      {r.testName || "—"}
                    </div>
                    <div className="truncate text-slate-500">{r.samplesTested ? `${r.samplesTested} samples` : r.status}</div>
                  </td>
                  <td className={TD}>
                    <div className="truncate font-bold text-slate-900" title={r.planId}>
                      {r.planId ? shortId(r.planId) : "—"}
                    </div>
                    <div className="truncate text-slate-500">{plan ? plan.partName || plan.name : "plan not in data"}</div>
                  </td>
                  <td className={`${TD} truncate text-slate-700`} title={r.inspector}>
                    {r.inspector || "—"}
                  </td>
                  <td className={`${TD} text-slate-700`}>
                    <div>{fmtDateTime(r.start)}</div>
                    <div className={r.overPlan ? "font-semibold text-red-600" : "text-slate-500"}>→ {fmtDateTime(r.dueAt)}</div>
                  </td>
                  <td className={TD}>
                    {pct === null ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      <>
                        <ProgressBar value={pct} danger={r.overPlan} />
                        <span className={`text-xs ${r.overPlan ? "font-semibold text-red-600" : "text-slate-500"}`}>
                          {r.overPlan ? "past planned end" : `${pct}% of window`}
                        </span>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
            {page.total === 0 && <EmptyRow cols={6}>No tests in progress</EmptyRow>}
          </tbody>
        </table>
      </div>
      <Pager {...page} noun="runs" />
    </Card>
  );
}
