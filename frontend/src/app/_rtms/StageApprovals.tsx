import { useState } from "react";
import { CheckCircle2, ChevronRight, Clock, ShieldCheck } from "lucide-react";
import { StepFilter, TestPlan, matchingSteps, stageTally } from "./data";
import { ListView } from "./PlanList";
import { Card, Tip } from "./ui";

type Chain = "plan" | "report";
const CHAINS: { id: Chain; label: string }[] = [
  { id: "plan", label: "Test plan" },
  { id: "report", label: "Result report" },
];

const NUM = "px-1 py-1 text-right tabular-nums";
const STATE_WORD = { approved: "approved", current: "pending", rejected: "rejected" } as const;
type Count = "approved" | "pending" | "rejected";
const COUNT_STATE = { approved: "approved", pending: "current", rejected: "rejected" } as const;
const COUNT_TONE: Record<Count, string> = {
  approved: "bg-slate-100 font-semibold text-slate-900 hover:bg-slate-200",
  pending: "bg-amber-50 font-semibold text-amber-700 hover:bg-amber-100",
  rejected: "bg-red-50 font-semibold text-red-600 hover:bg-red-100",
};

// Sign-off records per stage for the plans in view, for one chain at a time. Every number opens the plans
// behind it; a stage name opens all of that stage's sign-offs.
export default function StageApprovals({ plans, onList }: { plans: TestPlan[]; onList: (v: ListView) => void }) {
  const [chain, setChain] = useState<Chain>("plan");
  const rows = stageTally(plans, chain);
  const chainName = chain === "plan" ? "Test plan" : "Result report";
  const open = (stage: string | null, count: Count | null) => {
    const step: StepFilter = { chain, stage, state: count && COUNT_STATE[count] };
    const what = count ? STATE_WORD[COUNT_STATE[count]] : "all sign-offs";
    onList({
      title: `${stage ?? "All stages"} · ${what}`,
      subtitle: count
        ? `${chainName} sign-offs ${what} at ${stage ?? "every stage"}. Click a plan for its full details`
        : `Every ${chainName.toLowerCase()} sign-off at ${stage}: approved, pending and rejected. Click a plan for its full details`,
      pick: (p) => matchingSteps(p, step).length > 0,
      step,
    });
  };
  // a count that opens its plans; zero stays plain
  const cell = (stage: string | null, count: Count, n: number, bold = false) => (
    <td className={NUM}>
      {n ? (
        <Tip
          as="button"
          tip={`See the ${n} ${STATE_WORD[COUNT_STATE[count]]} ${chainName.toLowerCase()} sign-off${n === 1 ? "" : "s"}${stage ? ` at ${stage}` : ""}`}
          onClick={() => open(stage, count)}
          className={`min-w-[2.25rem] rounded-md px-2 py-0.5 text-right transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
            bold ? "bg-blue-100 font-bold text-blue-950 hover:bg-blue-200" : COUNT_TONE[count]
          }`}
        >
          {n}
        </Tip>
      ) : (
        <span className={`inline-block min-w-[2.25rem] px-2 ${bold ? "" : "text-slate-400"}`}>0</span>
      )}
    </td>
  );
  const total = rows.reduce((t, r) => ({ approved: t.approved + r.approved, pending: t.pending + r.pending, rejected: t.rejected + r.rejected }), {
    approved: 0,
    pending: 0,
    rejected: 0,
  });

  return (
    <Card
      title="Sign-off Stage Approvals"
      icon={<ShieldCheck />}
      info="Sign-offs of the plans in view at each stage: approved, waiting there now, rejected. Click a number or a stage to see its plans"
      right={
        <div className="flex shrink-0 rounded-lg bg-slate-100 p-0.5" role="tablist" aria-label="Sign-off chain">
          {CHAINS.map((c) => (
            <button
              key={c.id}
              role="tab"
              aria-selected={chain === c.id}
              onClick={() => setChain(c.id)}
              className={`h-7 rounded-md px-2.5 text-[0.8125rem] font-semibold transition ${
                chain === c.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="-mx-1 min-h-0 flex-1 overflow-auto">
        <table className="w-full text-[0.875rem]">
          <thead className="sticky top-0 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="rounded-l-lg px-3 py-2 text-left">Stage</th>
              <th className="px-3 py-2 text-right">Approved</th>
              <th className="px-3 py-2 text-right">Pending</th>
              <th className="rounded-r-lg px-3 py-2 text-right">Rejected</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.stage} className="border-b border-slate-100 transition last:border-0 hover:bg-slate-50/70">
                <td className="py-1 pl-1.5 pr-3">
                  <Tip
                    as="button"
                    tip={`All ${chainName.toLowerCase()} sign-offs at ${r.stage}`}
                    onClick={() => open(r.stage, null)}
                    className="group flex max-w-full items-center gap-2 rounded-md px-1.5 py-0.5 font-semibold text-slate-800 transition hover:bg-slate-100 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
                  >
                    {r.pending ? <Clock className="h-4 w-4 shrink-0 text-amber-500" /> : <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />}
                    <span className="truncate">{r.stage}</span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </Tip>
                </td>
                {cell(r.stage, "approved", r.approved)}
                {cell(r.stage, "pending", r.pending)}
                {cell(r.stage, "rejected", r.rejected)}
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 py-10 text-center text-slate-500">
                  No {chain === "plan" ? "test plan" : "result report"} sign-offs for the plans in view
                </td>
              </tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="sticky bottom-0 bg-blue-50 font-bold text-blue-950">
              <tr className="[&>td:last-child]:rounded-r-lg">
                <td className="rounded-l-lg px-3 py-1.5">Total</td>
                {cell(null, "approved", total.approved, true)}
                {cell(null, "pending", total.pending, true)}
                {cell(null, "rejected", total.rejected, true)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </Card>
  );
}
