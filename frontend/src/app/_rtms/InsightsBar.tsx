import { Sparkles, ChevronRight } from "lucide-react";
import { TestPlan, stageLoad, waitingQueue, computeKpis } from "./data";
import { RiskFocus } from "./TimelineRiskTab";
import { InfoTip, shortId, Tip } from "./ui";

export default function InsightsBar({
  plans,
  asOf,
  onFocus,
}: {
  plans: TestPlan[];
  asOf: Date;
  onFocus: (f: RiskFocus) => void;
}) {
  const chips: { tone: "risk" | "neutral"; text: string; focus: RiskFocus; tip?: string }[] = [];

  // 1 — longest open sign-off: name the single oldest item, not a count
  const oldest = waitingQueue(plans)[0];
  if (oldest && oldest.waitingDays !== null) {
    chips.push({
      tone: "risk",
      text: `Follow up ${shortId(oldest.id)} at ${oldest.stage ?? "sign-off"} — pending ${oldest.waitingDays}d, the longest open sign-off`,
      focus: "waiting",
    });
  }

  // 2 — bottleneck: which sign-off stage holds the most
  const neck = [...stageLoad(plans)].sort((a, b) => b.count - a.count)[0];
  if (neck) {
    chips.push({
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
      tone: "neutral",
      text: latest
        ? `${head} — ${rejected.length === 1 ? "reason" : `latest, ${shortId(latest.id)}`}: “${reason.length > 48 ? `${reason.slice(0, 47)}…` : reason}”`
        : head,
      focus: "rejected",
      tip: latest ? `${shortId(latest.id)} rejected at ${latest.rejection?.stage ?? "sign-off"}: “${reason}”` : "No rejection reason recorded in IOsense",
    });
  } else {
    const week = computeKpis(plans, asOf).submittedThisWeek;
    if (week) chips.push({ tone: "neutral", text: `Plan lab capacity for ${week} new plan${week === 1 ? "" : "s"} submitted in the last 7 days`, focus: "stages" });
  }

  const dot: Record<string, string> = { risk: "bg-red-500", neutral: "bg-slate-400" };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="mr-1 flex items-center gap-1.5 text-[0.875rem] font-semibold text-slate-500">
        <Sparkles className="h-4 w-4" />
        AI Recommendations
        <InfoTip label="About AI Recommendations" tip="Next steps suggested from the plans in view" />
      </span>
      {chips.map((c, i) => (
        <Tip
          as="button"
          key={i}
          tip={c.tip ?? "Open in Approvals & Ageing"}
          onClick={() => onFocus(c.focus)}
          className="group flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-[0.875rem] font-medium text-slate-700 transition hover:border-slate-300 hover:text-slate-900"
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${dot[c.tone]}`} />
          {c.text}
          <ChevronRight className="h-3.5 w-3.5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-slate-600" />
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
