import { Sparkles, ChevronRight, ArrowRight, Clock, Layers, RotateCcw, CalendarPlus, CheckCircle2 } from "lucide-react";
import { TestPlan, stageLoad, waitingQueue, computeKpis } from "./data";
import { RiskFocus } from "./TimelineRiskTab";
import { InfoTip, shortId, Tip } from "./ui";

type Rec = { kind: "followUp" | "queue" | "rejected" | "intake"; tone: "risk" | "neutral"; text: string; focus: RiskFocus; tip?: string };

// Next steps worked out from the plans in view (at most three).
function buildRecommendations(plans: TestPlan[], asOf: Date): Rec[] {
  const chips: Rec[] = [];

  // 1 — longest open sign-off: name the single oldest item, not a count
  const oldest = waitingQueue(plans)[0];
  if (oldest && oldest.waitingDays !== null) {
    chips.push({
      kind: "followUp",
      tone: "risk",
      text: `Follow up ${shortId(oldest.id)} at ${oldest.stage ?? "sign-off"} — pending ${oldest.waitingDays}d, the longest open sign-off`,
      focus: "waiting",
    });
  }

  // 2 — bottleneck: which sign-off stage holds the most
  const neck = [...stageLoad(plans)].sort((a, b) => b.count - a.count)[0];
  if (neck) {
    chips.push({
      kind: "queue",
      tone: "neutral",
      text: `Clear the ${neck.stage} queue — ${neck.count} ${neck.kind === "Plan" ? "test plan" : "result report"}${neck.count === 1 ? "" : "s"} waiting, the top bottleneck`,
      focus: "stages",
    });
  }

  // 3 — rejections if any (with the approver's reason for the latest one), otherwise intake
  const rejected = plans.filter((p) => p.phase === "Rejected");
  if (rejected.length) {
    const stages = Array.from(new Set(rejected.map((p) => p.stage).filter(Boolean)));
    const when = (p: TestPlan) => (p.rejection?.at ?? p.submittedAt)?.getTime() ?? 0;
    const latest = [...rejected].filter((p) => p.rejection?.reason).sort((a, b) => when(b) - when(a))[0];
    const reason = latest?.rejection?.reason ?? "";
    const head = `Get ${rejected.length} rejected plan${rejected.length === 1 ? "" : "s"}${stages.length === 1 ? ` (at ${stages[0]})` : ""} resubmitted`;
    chips.push({
      kind: "rejected",
      tone: "neutral",
      text: latest
        ? `${head} — ${rejected.length === 1 ? "reason" : `latest, ${shortId(latest.id)}`}: “${reason.length > 48 ? `${reason.slice(0, 47)}…` : reason}”`
        : head,
      focus: "rejected",
      tip: latest ? `${shortId(latest.id)} rejected at ${latest.rejection?.stage ?? "sign-off"}: “${reason}”` : "No rejection reason recorded in IOsense",
    });
  } else {
    const week = computeKpis(plans, asOf).submittedThisWeek;
    if (week) chips.push({ kind: "intake", tone: "neutral", text: `Plan lab capacity for ${week} new plan${week === 1 ? "" : "s"} submitted in the last 7 days`, focus: "stages" });
  }
  return chips;
}

// Chip row (category pages).
export default function InsightsBar({
  plans,
  asOf,
  onFocus,
}: {
  plans: TestPlan[];
  asOf: Date;
  onFocus: (f: RiskFocus) => void;
}) {
  const chips = buildRecommendations(plans, asOf);

  const dot: Record<string, string> = { risk: "bg-red-500", neutral: "bg-slate-400" };

  return (
    // one line always (chips shorten instead of wrapping), so the page height does not depend on the advice
    <div className="flex min-w-0 items-center gap-2 overflow-hidden">
      <span className="mr-1 flex shrink-0 items-center gap-1.5 text-[0.875rem] font-semibold text-slate-500">
        <Sparkles className="h-4 w-4" />
        Recommendations
        <InfoTip label="About Recommendations" tip="Next steps suggested from the plans in view" />
      </span>
      {chips.map((c, i) => (
        <Tip
          as="button"
          key={i}
          tip={c.tip ?? "Open in Approvals & Ageing"}
          onClick={() => onFocus(c.focus)}
          className="group flex min-w-0 items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[0.875rem] font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-900"
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${dot[c.tone]}`} />
          <span className="truncate">{c.text}</span>
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-600" />
        </Tip>
      ))}
      {chips.length === 0 && (
        <span className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[0.875rem] font-medium text-slate-700">
          <span className={`h-2 w-2 rounded-full ${plans.length ? "bg-emerald-500" : "bg-slate-400"}`} />
          {plans.length ? "Nothing to chase — no open sign-offs" : "No test plans in view"}
        </span>
      )}
    </div>
  );
}

const REC_ICON: Record<Rec["kind"], { icon: React.ReactNode; tint: string }> = {
  followUp: { icon: <Clock className="h-4 w-4" />, tint: "bg-red-50 text-red-600" },
  queue: { icon: <Layers className="h-4 w-4" />, tint: "bg-amber-50 text-amber-600" },
  rejected: { icon: <RotateCcw className="h-4 w-4" />, tint: "bg-slate-100 text-slate-600" },
  intake: { icon: <CalendarPlus className="h-4 w-4" />, tint: "bg-blue-50 text-blue-600" },
};

// Side panel (overview): one row per recommendation, then a way into the full approvals view.
export function RecommendationsCard({
  plans,
  asOf,
  onFocus,
  onViewAll,
}: {
  plans: TestPlan[];
  asOf: Date;
  onFocus: (f: RiskFocus) => void;
  onViewAll: () => void;
}) {
  const recs = buildRecommendations(plans, asOf);
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05),0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="flex items-center gap-2 bg-[#0c1a45] px-5 py-3 text-white">
        <Sparkles className="h-5 w-5 text-blue-300" />
        <h3 className="text-base font-bold">Recommendations</h3>
        {/* light icon on the dark band */}
        <span className="[&_button]:text-blue-200 [&_button:hover]:text-white">
          <InfoTip label="About Recommendations" tip="Next steps suggested from the plans in view" />
        </span>
      </div>
      <ul className="flex flex-1 flex-col gap-1 p-3">
        {recs.map((r, i) => (
          <li key={i}>
            <Tip
              as="button"
              tip={r.tip ?? "Open in Approvals & Ageing"}
              onClick={() => onFocus(r.focus)}
              className="group flex w-full items-start gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg ${REC_ICON[r.kind].tint}`}>{REC_ICON[r.kind].icon}</span>
              <span className="line-clamp-2 flex-1 text-[0.875rem] font-medium leading-snug text-slate-700 group-hover:text-slate-900">{r.text}</span>
              <ChevronRight className="mt-1.5 h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-600" />
            </Tip>
          </li>
        ))}
        {recs.length === 0 && (
          <li className="flex flex-1 flex-col items-center justify-center gap-2 py-6 text-center text-[0.875rem] text-slate-500">
            <CheckCircle2 className="h-6 w-6 text-emerald-500" />
            {plans.length ? "Nothing to chase — no open sign-offs" : "No test plans in view"}
          </li>
        )}
      </ul>
      <div className="px-3 pb-3">
        <button
          onClick={onViewAll}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 text-[0.875rem] font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
        >
          View all details
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
