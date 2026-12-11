import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { TestPlan, fmtDate, isOverdue, progressOf, waitingQueue } from "./data";
import { KpiId } from "./KpiCards";
import { Card, Pager, ProgressBar, StatusBadge, Tip, Truncate, WaitPill, shortId, testsTip, usePaged } from "./ui";

type PanelMode = "queue" | "testing" | "completed" | "rejected";
type QueueFilter = "all" | "plans" | "reports";

const PAGE = 6;

// Shared right-hand panel used by the overview and the category dashboard.
export default function StatusPanel({
  plans,
  activeKpi,
  selectNonce = 0,
  onOpen,
  onClose,
  className = "",
}: {
  plans: TestPlan[];
  activeKpi?: KpiId | null;
  selectNonce?: number;
  onOpen: (p: TestPlan) => void;
  onClose?: () => void; // shown as an × beside the tabs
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

  const panelTabs: { id: PanelMode; label: string; short?: string; count: number; tip: string }[] = [
    { id: "queue", label: "Sign-off Queue", short: "Sign-off", count: queue.length, tip: "Waiting for sign-off, longest first" },
    { id: "testing", label: "Testing", count: testingList.length, tip: "Being tested, least progress first" },
    { id: "completed", label: "Completed", count: completedList.length, tip: "Signed off, newest first" },
    { id: "rejected", label: "Rejected", count: rejectedList.length, tip: "Rejected test plans and reports with the reason, newest first" },
  ];
  const queueTips: Record<QueueFilter, string> = {
    all: "Plans and reports",
    plans: "Test plans only",
    reports: "Result reports only",
  };

  const right = (p: TestPlan) => {
    if (mode === "queue")
      return (
        <>
          <Truncate className="max-w-[150px] text-[0.875rem] font-semibold text-slate-700">{p.stage ?? "—"}</Truncate>
          <div className="mt-1">
            <WaitPill days={p.waitingDays} overdue={isOverdue(p)} />
          </div>
        </>
      );
    if (mode === "testing") {
      const pr = progressOf(p);
      return (
        <>
          <Tip as="div" tip={testsTip(pr)} className="text-[0.875rem] font-semibold tabular-nums text-slate-700">
            {pr.done}/{pr.total ?? "?"} tests
          </Tip>
          <div className="mt-1.5 w-24">
            <ProgressBar value={pr.pct ?? 0} />
          </div>
        </>
      );
    }
    if (mode === "completed")
      return (
        <>
          <div className="text-[0.875rem] font-semibold text-slate-700">{fmtDate(p.report?.requestedAt)}</div>
          <div className="text-xs text-emerald-700">report signed off</div>
        </>
      );
    return (
      <>
        <div className="text-[0.875rem] font-semibold text-slate-700">{fmtDate(p.submittedAt)}</div>
        <Truncate className="max-w-[150px] text-xs text-slate-500">{`${p.rejection?.kind === "Result report" ? "Report" : "Plan"} at ${p.stage ?? "sign-off"}`}</Truncate>
      </>
    );
  };

  return (
    <div ref={panelRef} className={`rounded-2xl ${glow ? "ring-2 ring-slate-900 ring-offset-2 transition" : "transition"} ${className}`}>
      <Card className="h-full">
        {/* one row: full labels when the panel is wide, "Sign-off" and smaller text when it is narrow;
            on phones a 2×2 grid with each count under its label, so no tab spills out of its pill */}
        <div className="flex items-start gap-2">
          <div className="@container min-w-0 flex-1">
            <div className="mb-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 @[340px]:flex @[340px]:gap-0.5">
              {panelTabs.map((t) => (
                <Tip
                  as="button"
                  key={t.id}
                  tip={t.tip}
                  onClick={() => setMode(t.id)}
                  className={`flex flex-col items-center justify-center whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold transition @[340px]:flex-auto @[340px]:flex-row @[340px]:gap-1 @[340px]:px-1.5 @[340px]:py-2 @[440px]:text-[0.875rem] ${
                    mode === t.id ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {t.short ? (
                    <>
                      <span className="@[440px]:hidden">{t.short}</span>
                      <span className="hidden @[440px]:inline">{t.label}</span>
                    </>
                  ) : (
                    t.label
                  )}
                  <span className="text-xs font-semibold tabular-nums text-slate-500">{t.count}</span>
                </Tip>
              ))}
            </div>
          </div>
          {onClose && (
            <Tip
              as="button"
              tip="Close"
              onClick={onClose}
              aria-label="Close"
              className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </Tip>
          )}
        </div>

        {mode === "queue" && (
          <div className="mb-3 flex items-center gap-1.5">
            {(["all", "plans", "reports"] as const).map((q) => (
              <Tip
                as="button"
                key={q}
                tip={queueTips[q]}
                onClick={() => setQueueFilter(q)}
                className={`rounded-full px-3 py-1 text-[0.875rem] font-semibold capitalize transition ${
                  queueFilter === q ? "bg-slate-900 text-white" : "border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-900"
                }`}
              >
                {q}
              </Tip>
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
                    <Tip tip={p.id} className="text-sm font-bold text-slate-900">
                      {shortId(p.id)}
                    </Tip>
                    <StatusBadge phase={p.phase} />
                  </div>
                  <Truncate className="mt-0.5 text-[0.875rem] text-slate-500">{`${p.partName || p.name} · ${p.supplier || p.category}`}</Truncate>
                  {mode === "rejected" &&
                    (p.rejection?.reason ? (
                      <Truncate className="mt-0.5 text-[0.875rem] text-slate-700">{`Reason: ${p.rejection.reason}`}</Truncate>
                    ) : (
                      <div className="mt-0.5 text-[0.875rem] text-slate-400">No reason recorded</div>
                    ))}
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
