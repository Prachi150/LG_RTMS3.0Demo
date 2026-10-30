import { Lightbulb, ChevronRight } from "lucide-react";
import { TestPlan, stageLoad, waitingQueue, computeKpis } from "./data";
import { RiskFocus } from "./TimelineRiskTab";
import { shortId } from "./ui";

export default function InsightsBar({
  plans,
  asOf,
  onFocus,
}: {
  plans: TestPlan[];
  asOf: Date;
  onFocus: (f: RiskFocus) => void;
}) {
  const chips: { tone: "red" | "blue" | "amber"; text: string; focus: RiskFocus }[] = [];

  // 1 — longest open sign-off: name the single oldest item, not a count
  const oldest = waitingQueue(plans)[0];
  if (oldest && oldest.waitingDays !== null) {
    chips.push({
      tone: "red",
      text: `${shortId(oldest.id)} waiting ${oldest.waitingDays}d at ${oldest.stage ?? "sign-off"} — longest open sign-off`,
      focus: "waiting",
    });
  }

  // 2 — bottleneck: which sign-off stage holds the most
  const neck = [...stageLoad(plans)].sort((a, b) => b.count - a.count)[0];
  if (neck) {
    chips.push({
      tone: "amber",
      text: `${neck.stage} holds ${neck.count} ${neck.kind === "Plan" ? "test plan" : "result report"}${neck.count === 1 ? "" : "s"} — top bottleneck`,
      focus: "stages",
    });
  }

  // 3 — rejections if any, otherwise intake
  const rejected = plans.filter((p) => p.phase === "Rejected");
  if (rejected.length) {
    const stages = Array.from(new Set(rejected.map((p) => p.stage).filter(Boolean)));
    chips.push({
      tone: "blue",
      text: `${rejected.length} plan${rejected.length === 1 ? "" : "s"} rejected${stages.length === 1 ? ` at ${stages[0]}` : ""} — needs resubmission`,
      focus: "rejected",
    });
  } else {
    const week = computeKpis(plans, asOf).submittedThisWeek;
    if (week) chips.push({ tone: "blue", text: `${week} plans submitted in the last 7 days`, focus: "stages" });
  }

  const toneCls: Record<string, string> = {
    red: "bg-red-50 text-red-600 border-red-100 hover:bg-red-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100 hover:bg-amber-100",
    blue: "bg-blue-50 text-blue-600 border-blue-100 hover:bg-blue-100",
  };

  return (
    <div className="flex flex-wrap items-center gap-2 px-1">
      <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
        <Lightbulb className="h-3.5 w-3.5" />
        Insights
      </span>
      {chips.map((c, i) => (
        <button
          key={i}
          onClick={() => onFocus(c.focus)}
          className={`group flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition ${toneCls[c.tone]}`}
        >
          {c.text}
          <ChevronRight className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
        </button>
      ))}
      {chips.length === 0 && (
        <span className="rounded-full border border-green-100 bg-green-50 px-3 py-1 text-xs font-semibold text-green-600">
          No open sign-offs — pipeline is clear
        </span>
      )}
    </div>
  );
}
