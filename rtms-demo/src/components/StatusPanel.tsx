import { useEffect, useRef, useState } from "react";
import {
  ChamberLog,
  PLAN_STAGES,
  approvalQueue,
  fmtDate,
  daysLeft,
} from "../data";
import { KpiId } from "./KpiCards";
import { Card, ProgressBar, StatusBadge } from "./ui";

type PanelMode = "queue" | "running" | "completed";

// Shared right-hand panel used by both the senior and category dashboards.
// Always-visible tabs (Queue / Running / Completed); KPI clicks just select one.
export default function StatusPanel({
  tests,
  activeKpi,
  selectNonce = 0,
  className = "",
}: {
  tests: ChamberLog[];
  activeKpi?: KpiId | null;
  selectNonce?: number;
  className?: string;
}) {
  const [mode, setMode] = useState<PanelMode>("queue");
  const [queueFilter, setQueueFilter] = useState<"all" | "plans" | "reports">("all");
  const panelRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState(false);

  const queue = approvalQueue(tests);
  const planStages = PLAN_STAGES as readonly string[];
  const panelQueue =
    queueFilter === "plans"
      ? queue.filter((t) => planStages.includes(t.approvalStage ?? ""))
      : queueFilter === "reports"
      ? queue.filter((t) => !planStages.includes(t.approvalStage ?? ""))
      : queue;
  const runningList = tests
    .filter((t) => t.phase === "Running")
    .sort((a, b) => b.overrunDays - a.overrunDays || b.progress - a.progress);
  const completedList = tests
    .filter((t) => t.phase === "Completed")
    .sort((a, b) => b.plannedEnd.getTime() - a.plannedEnd.getTime());

  useEffect(() => {
    if (!activeKpi) return;
    const sync: Partial<Record<KpiId, { m: PanelMode; q?: "all" | "plans" | "reports" }>> = {
      plansPending: { m: "queue", q: "plans" },
      reportsPending: { m: "queue", q: "reports" },
      avgApprovalLeadHrs: { m: "queue", q: "all" },
      running: { m: "running" },
      avgUtilization: { m: "running" },
      completed: { m: "completed" },
    };
    const s = sync[activeKpi];
    if (!s) return;
    setMode(s.m);
    if (s.q) setQueueFilter(s.q);
    panelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    setGlow(true);
    const t = setTimeout(() => setGlow(false), 1600);
    return () => clearTimeout(t);
  }, [activeKpi, selectNonce]);

  const panelTabs: { id: PanelMode; label: string; count: number }[] = [
    { id: "queue", label: "Approval Queue", count: queue.length },
    { id: "running", label: "Running", count: runningList.length },
    { id: "completed", label: "Completed", count: completedList.length },
  ];

  return (
    <div
      ref={panelRef}
      className={`h-full rounded-2xl ${glow ? "ring-2 ring-blue-400 ring-offset-2 transition" : "transition"} ${className}`}
    >
      <Card className="h-full">
        {/* always-visible tab strip — click directly, or via a KPI card */}
        <div className="mb-3 flex items-center gap-1 rounded-xl bg-slate-50 p-1">
          {panelTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setMode(t.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                mode === t.id ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t.label}
              <span className={`rounded-md px-1.5 text-[10px] font-bold ${mode === t.id ? "bg-blue-50 text-blue-600" : "bg-slate-200 text-slate-500"}`}>
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {/* queue sub-filter: All / Plans / Reports */}
        {mode === "queue" && (
          <div className="mb-2 flex items-center gap-1.5">
            {(["all", "plans", "reports"] as const).map((q) => (
              <button
                key={q}
                onClick={() => setQueueFilter(q)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize transition ${
                  queueFilter === q
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 text-slate-500 hover:border-blue-300"
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[330px] space-y-2 overflow-auto pr-1">
          {mode === "queue" &&
            panelQueue.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">{t.id}</span>
                    <StatusBadge phase={t.phase} />
                  </div>
                  <div className="truncate text-[11px] text-slate-400">{t.model} · {t.category}</div>
                </div>
                <div className="text-right">
                  <div className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600">
                    {t.approvalStage}
                  </div>
                  <div className={`mt-1 text-[10px] font-semibold ${t.approvalAgeHrs > 48 ? "text-red-500" : "text-slate-400"}`}>
                    waiting {t.approvalAgeHrs}h
                  </div>
                </div>
              </div>
            ))}

          {mode === "running" &&
            runningList.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">{t.id}</span>
                    <span className="truncate text-[11px] text-slate-400">{t.model} · {t.category}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="w-32">
                      <ProgressBar value={t.progress} danger={t.overrunDays > 0} />
                    </div>
                    <span className="text-[10px] font-semibold text-slate-400">{t.progress}%</span>
                  </div>
                </div>
                <div className="ml-3 text-right">
                  <div className="text-[11px] font-bold text-slate-600">{fmtDate(t.plannedEnd)}</div>
                  <div className={`text-[10px] font-semibold ${t.overrunDays > 0 ? "text-red-500" : "text-slate-400"}`}>
                    {t.overrunDays > 0 ? `+${t.overrunDays}d over` : `${daysLeft(t.plannedEnd)}d left`}
                  </div>
                </div>
              </div>
            ))}

          {mode === "completed" &&
            completedList.map((t) => (
              <div key={t.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-700">{t.id}</span>
                    <StatusBadge phase={t.phase} />
                  </div>
                  <div className="truncate text-[11px] text-slate-400">{t.model} · {t.category} · {t.inspector}</div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-bold text-slate-600">{fmtDate(t.plannedEnd)}</div>
                  <div className="text-[10px] font-semibold text-green-600">{t.purpose}</div>
                </div>
              </div>
            ))}

          {((mode === "running" && runningList.length === 0) ||
            (mode === "completed" && completedList.length === 0) ||
            (mode === "queue" && panelQueue.length === 0)) && (
            <div className="py-12 text-center text-sm text-slate-400">Nothing to show here</div>
          )}
        </div>
      </Card>
    </div>
  );
}
