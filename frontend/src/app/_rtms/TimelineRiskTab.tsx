import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useEffect, useRef, useState } from "react";
import { Hourglass, X, XCircle } from "lucide-react";
import { TestPlan, StageLoad, weeklyFlow, stageLoad, waitingQueue, fmtDate, isOverdue, WAIT_TARGET_DAYS, DateRange, resolveRange } from "./data";
import { AXIS_TICK, Card, COLORS, EmptyRow, Pager, StatusBadge, TD, TH, Tip, TOOLTIP_STYLE, TR, Truncate, WaitPill, shortId, usePaged } from "./ui";

export type RiskFocus = "waiting" | "stages" | "rejected" | null;

const STAGE_PAGE = 7;
const TABLE_PAGE = 8;

export default function TimelineRiskTab({
  plans,
  asOf,
  range,
  onOpen,
  focus = null,
  focusNonce = 0,
}: {
  plans: TestPlan[];
  asOf: Date;
  range?: DateRange;
  onOpen: (p: TestPlan) => void;
  focus?: RiskFocus;
  focusNonce?: number;
}) {
  const waitingRef = useRef<HTMLDivElement>(null);
  const stagesRef = useRef<HTMLDivElement>(null);
  const rejectedRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState<RiskFocus>(null);
  // a stage clicked in Sign-off Delay by Stage narrows Longest Sign-off Delay to it
  const [stageFocus, setStageFocus] = useState<Pick<StageLoad, "stage" | "kind"> | null>(null);

  useEffect(() => {
    if (!focus) return;
    const el = { waiting: waitingRef, stages: stagesRef, rejected: rejectedRef }[focus]?.current;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setGlow(focus);
      const t = setTimeout(() => setGlow(null), 1900);
      return () => clearTimeout(t);
    }
  }, [focus, focusNonce]);

  const glowCls = (key: RiskFocus) => (glow === key ? "ring-2 ring-slate-900 ring-offset-2 transition" : "transition");

  const flow = weeklyFlow(plans, asOf, range ? resolveRange(range, asOf) : undefined);

  const stages = stageLoad(plans);
  const maxStage = Math.max(1, ...stages.map((s) => s.count));
  const stagePage = usePaged(stages, STAGE_PAGE);
  const atFocus = (p: TestPlan) => !stageFocus || (p.stage === stageFocus.stage && (p.phase === "Plan Approval") === (stageFocus.kind === "Plan"));
  const queue = usePaged(waitingQueue(plans).filter(atFocus), TABLE_PAGE);
  const rejected = usePaged(plans.filter((p) => p.phase === "Rejected"), TABLE_PAGE);
  const overdue = plans.filter((p) => isOverdue(p) && atFocus(p)).length;
  const openStage = (s: StageLoad) => {
    setStageFocus({ stage: s.stage, kind: s.kind });
    queue.setPage(0);
    waitingRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setGlow("waiting");
    setTimeout(() => setGlow(null), 1900);
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card
          title="Weekly Intake"
          info="Plans submitted, reports requested, plans completed and plans rejected per week"
          className="lg:col-span-2"
        >
          {/* lines float above the grid on a soft shadow for a 3D feel */}
          <div className="min-h-[20rem] flex-1 [&_.recharts-line-curve]:[filter:drop-shadow(0_5px_3px_rgba(15,23,42,0.28))]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={flow} margin={{ top: 8, right: 16, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                <XAxis dataKey="week" tick={AXIS_TICK} tickMargin={8} minTickGap={16} />
                <YAxis tick={AXIS_TICK} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(l) => `Week from ${l}`} />
                <Legend iconType="plainline" verticalAlign="top" align="right" height={32} wrapperStyle={{ fontSize: 13 }} />
                <Line type="monotone" dataKey="Plans submitted" stroke={COLORS.amber} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="Reports requested" stroke={COLORS.violet} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="Completed" stroke={COLORS.green} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="Rejected" stroke={COLORS.graphite} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div ref={stagesRef} className={`scroll-mt-24 rounded-2xl ${glowCls("stages")}`}>
          <Card
            title="Sign-off Delay by Stage"
            info="Open sign-offs per stage, with average delay. Click a stage to list its plans"
            className="h-full"
          >
            <ul className="space-y-1.5">
              {stagePage.rows.map((s) => (
                <li key={`${s.kind}-${s.stage}`}>
                  <button
                    type="button"
                    onClick={() => openStage(s)}
                    className={`-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 py-1.5 text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none ${
                      stageFocus?.stage === s.stage && stageFocus.kind === s.kind ? "bg-slate-100" : ""
                    }`}
                  >
                    <div className="mb-1.5 flex items-baseline justify-between gap-3">
                      <Tip tip={s.approvers.length ? `Approvers: ${s.approvers.join(", ")}` : "No approvers listed"} className="min-w-0 truncate text-[0.875rem]">
                        <span className="font-semibold text-slate-900">{s.stage}</span>
                        <span className="ml-1.5 text-slate-500">{s.kind === "Plan" ? "Test plan" : "Result report"}</span>
                      </Tip>
                      <span className="shrink-0 text-[0.875rem] tabular-nums">
                        <span className="font-bold text-slate-900">{s.count}</span>
                        <span className="ml-1.5 text-slate-500">avg {s.avgDays}d</span>
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100">
                      <div
                        className="h-2 rounded-full"
                        style={{ width: `${(s.count / maxStage) * 100}%`, background: s.kind === "Plan" ? COLORS.amber : COLORS.violet }}
                      />
                    </div>
                  </button>
                </li>
              ))}
            </ul>
            {stages.length === 0 && <div className="py-14 text-center text-sm text-slate-500">No open sign-offs</div>}
            <Pager {...stagePage} noun="stages" />
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div ref={waitingRef} className={`scroll-mt-24 rounded-2xl ${glowCls("waiting")}`}>
          <Card
            title="Longest Sign-off Delay"
            info="Open sign-offs, longest delay first"
            className="h-full"
            right={
              <div className="flex shrink-0 items-center gap-2">
                {stageFocus && (
                  <Tip
                    as="button"
                    tip="Show every stage again"
                    onClick={() => setStageFocus(null)}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1 text-[0.875rem] font-semibold text-white hover:bg-slate-800"
                  >
                    {stageFocus.stage} · {stageFocus.kind === "Plan" ? "Test plan" : "Result report"}
                    <X className="h-3.5 w-3.5" />
                  </Tip>
                )}
                <Tip
                  tip={`Over the ${WAIT_TARGET_DAYS}-day target`}
                  className="flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-[0.875rem] font-semibold text-red-700"
                >
                  <Hourglass className="h-4 w-4" />
                  {overdue} over {WAIT_TARGET_DAYS}d
                </Tip>
              </div>
            }
          >
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[560px] table-fixed text-left text-[0.875rem]">
                <colgroup>
                  <col className="w-[34%]" />
                  <col className="w-[30%]" />
                  <col className="w-[22%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead className="bg-slate-50">
                  <tr>
                    <th className={TH}>Plan</th>
                    <th className={TH}>Pending at</th>
                    <th className={TH}>Phase</th>
                    <th className={`${TH} text-right`}>Delay</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.rows.map((p) => {
                    const steps = p.phase === "Plan Approval" ? p.planSteps : p.report?.steps ?? [];
                    const who = steps.find((s) => s.state === "current")?.approvers.join(", ");
                    return (
                      <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={TR}>
                        <td className={TD}>
                          <div className="font-bold text-slate-900">
                            <Tip tip={p.id}>{shortId(p.id)}</Tip>
                          </div>
                          <Truncate className="text-slate-500">{p.partName || p.name}</Truncate>
                        </td>
                        <td className={TD}>
                          <Truncate className="font-semibold text-slate-800">{p.stage ?? "—"}</Truncate>
                          {who && <Truncate className="text-slate-500">{who}</Truncate>}
                        </td>
                        <td className={TD}>
                          <StatusBadge phase={p.phase} />
                        </td>
                        <td className={`${TD} text-right`}>
                          <WaitPill days={p.waitingDays} overdue={isOverdue(p)} />
                        </td>
                      </tr>
                    );
                  })}
                  {queue.total === 0 && <EmptyRow cols={4}>No open sign-offs</EmptyRow>}
                </tbody>
              </table>
            </div>
            <Pager {...queue} noun="sign-offs" />
          </Card>
        </div>

        <div ref={rejectedRef} className={`scroll-mt-24 rounded-2xl ${glowCls("rejected")}`}>
          <Card
            title="Rejected Test Plans & Reports"
            info="Rejected test plans and result reports, the stage that rejected them and the approver's reason"
            className="h-full"
            right={
              <span className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[0.875rem] font-semibold text-slate-700">
                <XCircle className="h-4 w-4 text-slate-500" />
                {rejected.total} rejected
              </span>
            }
          >
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[640px] table-fixed text-left text-[0.875rem]">
                <colgroup>
                  <col className="w-[22%]" />
                  <col className="w-[18%]" />
                  <col className="w-[18%]" />
                  <col className="w-[28%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead className="bg-slate-50">
                  <tr>
                    <th className={TH}>Plan</th>
                    <th className={TH}>Supplier</th>
                    <th className={`${TH} whitespace-nowrap`}>Rejected at</th>
                    <th className={TH}>Reason</th>
                    <th className={`${TH} text-right`}>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {rejected.rows.map((p) => (
                    <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={TR}>
                      <td className={TD}>
                        <div className="font-bold text-slate-900">
                          <Tip tip={p.id}>{shortId(p.id)}</Tip>
                        </div>
                        <Truncate className="text-slate-500">{p.partName || p.name}</Truncate>
                      </td>
                      <td className={TD}>
                        <Truncate className="text-slate-700">{p.supplier || "—"}</Truncate>
                      </td>
                      <td className={TD}>
                        <Truncate className="font-semibold text-slate-800">{p.stage ?? "—"}</Truncate>
                        <div className="text-slate-500">{p.rejection?.kind ?? "Test plan"}</div>
                      </td>
                      <td className={TD}>
                        {p.rejection?.reason ? (
                          <Tip as="div" tip={p.rejection.reason} className="line-clamp-2 text-slate-700">
                            {p.rejection.reason}
                          </Tip>
                        ) : (
                          <Tip tip="The approver entered no remarks when rejecting" className="text-slate-400">
                            Not recorded
                          </Tip>
                        )}
                      </td>
                      <td className={`${TD} text-right tabular-nums text-slate-700`}>{fmtDate(p.submittedAt)}</td>
                    </tr>
                  ))}
                  {rejected.total === 0 && <EmptyRow cols={5}>No rejected test plans or reports</EmptyRow>}
                </tbody>
              </table>
            </div>
            <Pager {...rejected} noun="plans" />
          </Card>
        </div>
      </div>
    </div>
  );
}
