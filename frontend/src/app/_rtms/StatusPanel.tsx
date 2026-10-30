import { useEffect, useRef, useState } from "react";
import { TestPlan, fmtDate, isOverdue, progressOf, waitingQueue } from "./data";
import { KpiId } from "./KpiCards";
import { Card, ProgressBar, StatusBadge, WaitText, shortId } from "./ui";

type PanelMode = "queue" | "testing" | "completed" | "rejected";

// Shared right-hand panel used by the overview and the category dashboard.
export default function StatusPanel({
  plans,
  activeKpi,
  selectNonce = 0,
  onOpen,
  className = "",
}: {
  plans: TestPlan[];
  activeKpi?: KpiId | null;
  selectNonce?: number;
  onOpen: (p: TestPlan) => void;
  className?: string;
}) {
  const [mode, setMode] = useState<PanelMode>("queue");
  const [queueFilter, setQueueFilter] = useState<"all" | "plans" | "reports">("all");
  const panelRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState(false);

  const queue = waitingQueue(plans);
  const panelQueue =
    queueFilter === "plans"
      ? queue.filter((p) => p.phase === "Plan Approval")
      : queueFilter === "reports"
      ? queue.filter((p) => p.phase === "Report Approval")
      : queue;
  const testingList = plans
    .filter((p) => p.phase === "Testing")
    .sort((a, b) => (progressOf(a).pct ?? 0) - (progressOf(b).pct ?? 0));
  const byDate = (a: TestPlan, b: TestPlan) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0);
  const completedList = plans.filter((p) => p.phase === "Completed").sort(byDate);
  const rejectedList = plans.filter((p) => p.phase === "Rejected").sort(byDate);

  useEffect(() => {
    if (!activeKpi) return;
    const sync: Partial<Record<KpiId, { m: PanelMode; q?: "all" | "plans" | "reports" }>> = {
      planApproval: { m: "queue", q: "plans" },
      reportApproval: { m: "queue", q: "reports" },
      avgWait: { m: "queue", q: "all" },
      testing: { m: "testing" },
      completed: { m: "completed" },
      rejected: { m: "rejected" },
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
    { id: "queue", label: "Sign-off Queue", count: queue.length },
    { id: "testing", label: "Testing", count: testingList.length },
    { id: "completed", label: "Completed", count: completedList.length },
    { id: "rejected", label: "Rejected", count: rejectedList.length },
  ];

  const row = (p: TestPlan, right: React.ReactNode, sub?: React.ReactNode) => (
    <button
      key={p.id}
      onClick={() => onOpen(p)}
      className="flex w-full items-center justify-between rounded-xl border border-slate-100 bg-slate-50/50 px-3 py-2 text-left transition hover:border-blue-200 hover:bg-blue-50/40"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-700" title={p.id}>
            {shortId(p.id)}
          </span>
          <StatusBadge phase={p.phase} />
        </div>
        <div className="truncate text-[11px] text-slate-400">{sub ?? `${p.partName || p.name} · ${p.supplier || p.category}`}</div>
      </div>
      <div className="ml-3 shrink-0 text-right">{right}</div>
    </button>
  );

  const empty =
    (mode === "queue" && panelQueue.length === 0) ||
    (mode === "testing" && testingList.length === 0) ||
    (mode === "completed" && completedList.length === 0) ||
    (mode === "rejected" && rejectedList.length === 0);

  return (
    <div ref={panelRef} className={`h-full rounded-2xl ${glow ? "ring-2 ring-blue-400 ring-offset-2 transition" : "transition"} ${className}`}>
      <Card className="h-full">
        <div className="mb-3 flex items-center gap-1 overflow-x-auto rounded-xl bg-slate-50 p-1">
          {panelTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setMode(t.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold transition ${
                mode === t.id ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {t.label}
              <span
                className={`rounded-md px-1.5 text-[10px] font-bold ${
                  mode === t.id ? "bg-blue-50 text-blue-600" : "bg-slate-200 text-slate-500"
                }`}
              >
                {t.count}
              </span>
            </button>
          ))}
        </div>

        {mode === "queue" && (
          <div className="mb-2 flex items-center gap-1.5">
            {(["all", "plans", "reports"] as const).map((q) => (
              <button
                key={q}
                onClick={() => setQueueFilter(q)}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize transition ${
                  queueFilter === q ? "bg-blue-600 text-white" : "border border-slate-200 text-slate-500 hover:border-blue-300"
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[330px] space-y-2 overflow-auto pr-1">
          {mode === "queue" &&
            panelQueue.map((p) =>
              row(
                p,
                <>
                  <div className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-bold text-slate-600">
                    {p.stage ?? "—"}
                  </div>
                  <div className="mt-1">
                    <WaitText days={p.waitingDays} overdue={isOverdue(p)} />
                  </div>
                </>
              )
            )}

          {mode === "testing" &&
            testingList.map((p) => {
              const pr = progressOf(p);
              return row(
                p,
                <>
                  <div className="text-[11px] font-bold text-slate-600">
                    {pr.done}/{pr.total ?? "?"} tests done
                  </div>
                  <div className="mt-1 w-24">
                    <ProgressBar value={pr.pct ?? 0} />
                  </div>
                </>
              );
            })}

          {mode === "completed" &&
            completedList.map((p) =>
              row(
                p,
                <>
                  <div className="text-[11px] font-bold text-slate-600">{fmtDate(p.report?.requestedAt)}</div>
                  <div className="text-[10px] font-semibold text-green-600">report signed off</div>
                </>
              )
            )}

          {mode === "rejected" &&
            rejectedList.map((p) =>
              row(
                p,
                <>
                  <div className="text-[11px] font-bold text-slate-600">{fmtDate(p.submittedAt)}</div>
                  <div className="text-[10px] font-semibold text-red-500">rejected at {p.stage ?? "sign-off"}</div>
                </>
              )
            )}

          {empty && <div className="py-12 text-center text-sm text-slate-400">Nothing to show here</div>}
        </div>
      </Card>
    </div>
  );
}
