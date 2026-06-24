import { Lightbulb, ChevronRight } from "lucide-react";
import {
  ChamberLog,
  topOverruns,
  approvalsByStage,
  completingThisWeekList,
  daysLeft,
} from "../data";
import { RiskFocus } from "./tabs/TimelineRiskTab";

export default function InsightsBar({
  tests,
  onFocus,
}: {
  tests: ChamberLog[];
  onFocus: (f: RiskFocus) => void;
}) {
  const chips: { tone: "red" | "blue" | "amber"; text: string; focus: RiskFocus }[] = [];

  // 1 — worst overrun: name the single biggest fire, not a count
  const worst = topOverruns(tests, 1)[0];
  if (worst) {
    chips.push({
      tone: "red",
      text: `${worst.id} · ${worst.model} is ${worst.overrunDays}d over — worst overrun`,
      focus: "overrun",
    });
  }

  // 2 — pipeline bottleneck: which sign-off stage is holding the most
  const stages = approvalsByStage(tests).filter((s) => s.count > 0);
  const bottleneck = stages.sort((a, b) => b.count - a.count)[0];
  if (bottleneck) {
    chips.push({
      tone: "amber",
      text: `${bottleneck.stage} is the top bottleneck — ${bottleneck.count} ${bottleneck.kind.toLowerCase()}s stuck`,
      focus: "approvals",
    });
  }

  // 3 — handover urgency: the soonest test to finish
  const soonest = completingThisWeekList(tests)[0];
  if (soonest) {
    const d = daysLeft(soonest.plannedEnd);
    chips.push({
      tone: "blue",
      text: `${soonest.id} · ${soonest.model} finishes ${d <= 0 ? "today" : `in ${d}d`} — prep handover`,
      focus: "completing",
    });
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
          No risks flagged — all tests on track
        </span>
      )}
    </div>
  );
}
