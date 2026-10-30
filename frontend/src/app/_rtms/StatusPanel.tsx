import { useEffect, useRef, useState } from "react";
import { TestPlan, fmtDate, isOverdue, progressOf, waitingQueue } from "./data";
import { KpiId } from "./KpiCards";
import { Card, Pager, ProgressBar, StatusBadge, WaitPill, shortId, usePaged } from "./ui";

type PanelMode = "queue" | "testing" | "completed" | "rejected";
type QueueFilter = "all" | "plans" | "reports";

const PAGE = 6;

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
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("all");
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

  const lists: Record<PanelMode, TestPlan[]> = { queue: panelQueue, testing: testingList, completed: completedList, rejected: rejectedList };
  const paged = usePaged(lists[mode], PAGE);
  const { setPage } = paged;
  useEffect(() => setPage(0), [mode, queueFilter, setPage]);

  useEffect(() => {
    if (!activeKpi) return;
    const sync: Partial<Record<KpiId, { m: PanelMode; q?: QueueFilter }>> = {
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

  const right = (p: TestPlan) => {
    if (mode === "queue")
      return (
        <>
          <div className="max-w-[150px] truncate text-[13px] font-semibold text-slate-700" title={p.stage ?? undefined}>
            {p.stage ?? "—"}
          </div>
          <div className="mt-1">
            <WaitPill days={p.waitingDays} overdue={isOverdue(p)} />
          </div>
        </>
      );
    if (mode === "testing") {
      const pr = progressOf(p);
      return (
        <>
          <div className="text-[13px] font-semibold tabular-nums text-slate-700">
            {pr.done}/{pr.total ?? "?"} tests
          </div>
          <div className="mt-1.5 w-24">
            <ProgressBar value={pr.pct ?? 0} />
          </div>
        </>
      );
    }
    if (mode === "completed")
      return (
        <>
          <div className="text-[13px] font-semibold text-slate-700">{fmtDate(p.report?.requestedAt)}</div>
          <div className="text-xs text-emerald-700">report signed off</div>
        </>
      );
    return (
      <>
        <div className="text-[13px] font-semibold text-slate-700">{fmtDate(p.submittedAt)}</div>
        <div className="max-w-[150px] truncate text-xs text-slate-500">at {p.stage ?? "sign-off"}</div>
      </>
    );
  };

  return (
    <div ref={panelRef} className={`rounded-2xl ${glow ? "ring-2 ring-slate-900 ring-offset-2 transition" : "transition"} ${className}`}>
      <Card className="h-full">
        <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 sm:grid-cols-4">
          {panelTabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setMode(t.id)}
              className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2 text-[13px] font-semibold transition ${
                mode === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {t.label}
              <span className="text-xs font-semibold tabular-nums text-slate-500">{t.count}</span>
            </button>
          ))}
        </div>

        {mode === "queue" && (
          <div className="mb-3 flex items-center gap-1.5">
            {(["all", "plans", "reports"] as const).map((q) => (
              <button
                key={q}
                onClick={() => setQueueFilter(q)}
                className={`rounded-full px-3 py-1 text-[13px] font-semibold capitalize transition ${
                  queueFilter === q ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        <ul className="divide-y divide-slate-100">
          {paged.rows.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => onOpen(p)}
                className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-3 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900" title={p.id}>
                      {shortId(p.id)}
                    </span>
                    <StatusBadge phase={p.phase} />
                  </div>
                  <div className="mt-0.5 truncate text-[13px] text-slate-500">
                    {p.partName || p.name} · {p.supplier || p.category}
                  </div>
                </div>
                <div className="shrink-0 text-right">{right(p)}</div>
              </button>
            </li>
          ))}
        </ul>
        {paged.total === 0 && <div className="py-14 text-center text-sm text-slate-500">Nothing to show here</div>}
        <Pager {...paged} noun="plans" />
      </Card>
    </div>
  );
}
