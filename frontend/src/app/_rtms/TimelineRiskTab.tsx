import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useState } from "react";
import Modal from "./Modal";
import PlanList, { ListView } from "./PlanList";
import { Hourglass, X, XCircle, TrendingUp, Timer, ListOrdered } from "lucide-react";
import {
  TestPlan,
  StageLoad,
  weeklyFlow,
  stageLoad,
  waitingQueue,
  fmtDate,
  isOverdue,
  WAIT_TARGET_DAYS,
  DateRange,
  resolveRange,
  FLOW_LINES,
  inFlowWeek,
} from "./data";
import { AXIS_TICK, Card, COLORS, EmptyRow, Pager, PlanCell, StackCell, StatusBadge, TD, TD_DENSE, TH, Tip, TOOLTIP_STYLE, TR, Truncate, WaitPill, usePaged } from "./ui";

export type RiskFocus = "waiting" | "stages" | "rejected" | null;

// rows per page: the full page fits one screen, so it shows fewer, one-line rows; a modal has room for more
const PAGE = { stages: { page: 5, modal: 7 }, table: { page: 6, modal: 8 } };

export default function TimelineRiskTab({
  plans,
  asOf,
  range,
  onOpen,
  only = null,
  initialStage = null,
  planOpen = false,
}: {
  plans: TestPlan[];
  asOf: Date;
  range?: DateRange;
  onOpen: (p: TestPlan) => void;
  // just one section, for a modal: "stages" also shows the delay list a stage click narrows
  only?: RiskFocus;
  initialStage?: Pick<StageLoad, "stage" | "kind"> | null; // delay list starts narrowed to this stage
  planOpen?: boolean; // the plan drawer is open over the stage modal
}) {
  // a stage clicked in Sign-off Delay by Stage narrows Longest Sign-off Delay to it (in a modal on the full page)
  const [stageFocus, setStageFocus] = useState<Pick<StageLoad, "stage" | "kind"> | null>(initialStage);
  const [stageModal, setStageModal] = useState<Pick<StageLoad, "stage" | "kind"> | null>(null);
  const [listModal, setListModal] = useState<ListView | null>(null); // a chart week or the over-target count

  const flow = weeklyFlow(plans, asOf, range ? resolveRange(range, asOf) : undefined);

  const stages = stageLoad(plans);
  const maxStage = Math.max(1, ...stages.map((s) => s.count));
  const dense = !only;
  const td = dense ? TD_DENSE : TD;
  const stagePage = usePaged(stages, PAGE.stages[dense ? "page" : "modal"]);
  const atFocus = (p: TestPlan) => !stageFocus || (p.stage === stageFocus.stage && (p.phase === "Plan Under Approval") === (stageFocus.kind === "Plan"));
  const queue = usePaged(waitingQueue(plans).filter(atFocus), PAGE.table[dense ? "page" : "modal"]);
  const rejected = usePaged(plans.filter((p) => p.phase === "Rejected"), PAGE.table[dense ? "page" : "modal"]);
  const overdue = plans.filter((p) => isOverdue(p) && atFocus(p)).length;
  // a week clicked on the intake chart: every plan counted in that week, on any line
  const openWeek = (i: number | undefined) => {
    const w = i === undefined ? undefined : flow[i];
    if (!w || FLOW_LINES.every((l) => !w[l])) return; // an empty week has nothing to list
    const counts = FLOW_LINES.map((l) => `${w[l]} ${l.toLowerCase()}`).join(" · ");
    setListModal({
      title: `Week from ${w.week}`,
      subtitle: `${counts}. Click a plan for its full details`,
      pick: (p) => FLOW_LINES.some((l) => inFlowWeek(p, l, w.from, w.to)),
    });
  };
  const openStage = (s: StageLoad) => {
    if (!only) return setStageModal({ stage: s.stage, kind: s.kind }); // full page: the stage's list opens in a modal
    setStageFocus({ stage: s.stage, kind: s.kind });
    queue.setPage(0);
  };

  const show = (k: Exclude<RiskFocus, null>) => !only || only === k || (only === "stages" && k === "waiting");
  // in a modal the two grids dissolve ("contents") so the shown cards sit in one simple grid
  const outer = !only ? "space-y-4" : only === "stages" ? "grid grid-cols-1 gap-4 lg:grid-cols-[2fr_3fr]" : "grid grid-cols-1";

  return (
    <div className={outer}>
      {/* minimum row height on the full page (the stage list pages rather than growing); if its content needs
          more the row grows instead of spilling into the tables below */}
      <div className={only ? "contents" : "grid grid-cols-1 gap-4 lg:min-h-[17.5rem] lg:grid-cols-12"}>
        {!only && (
        <Card
          icon={<TrendingUp />}
          title="Weekly Intake"
          info="Plans submitted, reports requested, plans completed and plans rejected per week. Click a week to list its plans"
          className="lg:col-span-7"
        >
          {/* lines float above the grid on a soft shadow for a 3D feel */}
          {/* chart laid over its box (absolute) so its last drawn size never props the card open after a resize */}
          <div className="relative min-h-[11rem] flex-1 cursor-pointer [&_.recharts-line-curve]:[filter:drop-shadow(0_5px_3px_rgba(15,23,42,0.28))]">
            <div className="absolute inset-0">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={flow}
                  margin={{ top: 8, right: 16, left: -14, bottom: 0 }}
                  onClick={(state: { activeTooltipIndex?: number } | null) => openWeek(state?.activeTooltipIndex)}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                  <XAxis dataKey="week" tick={AXIS_TICK} tickMargin={8} minTickGap={16} />
                  <YAxis tick={AXIS_TICK} allowDecimals={false} />
                  <Tooltip
                    contentStyle={TOOLTIP_STYLE}
                    labelFormatter={(l, items) => `Week from ${l}${items?.some((x) => Number(x.value) > 0) ? " · click for its plans" : ""}`}
                  />
                  <Legend iconType="plainline" verticalAlign="top" align="right" height={32} wrapperStyle={{ fontSize: "0.875rem" }} />
                  <Line type="monotone" dataKey="Plans submitted" stroke={COLORS.amber} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  <Line type="monotone" dataKey="Reports requested" stroke={COLORS.violet} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  <Line type="monotone" dataKey="Completed" stroke={COLORS.green} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                  <Line type="monotone" dataKey="Rejected" stroke={COLORS.graphite} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>
        )}

        {show("stages") && (
        <div className={`min-h-0 rounded-2xl ${only ? "" : "lg:col-span-5"}`}>
          <Card
            icon={<Timer />}
            title="Sign-off Delay by Stage"
            info="Open sign-offs per stage, with average delay. Click a stage to list its plans"
            className="h-full"
          >
            <ul className={dense ? "space-y-0.5" : "space-y-1.5"}>
              {stagePage.rows.map((s) => (
                <li key={`${s.kind}-${s.stage}`}>
                  <button
                    type="button"
                    onClick={() => openStage(s)}
                    className={`-mx-2 block w-[calc(100%+1rem)] rounded-lg px-2 ${dense ? "py-1" : "py-1.5"} text-left transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none ${
                      stageFocus?.stage === s.stage && stageFocus.kind === s.kind ? "bg-slate-100" : ""
                    }`}
                  >
                    <div className={`${dense ? "mb-1" : "mb-1.5"} flex items-baseline justify-between gap-3`}>
                      <Tip tip={s.approvers.length ? `Approvers: ${s.approvers.join(", ")}` : "No approvers listed"} className="min-w-0 truncate text-[0.875rem]">
                        <span className="font-semibold text-slate-900">{s.stage}</span>
                        <span className="ml-1.5 text-slate-500">{s.kind === "Plan" ? "Test plan" : "Result report"}</span>
                      </Tip>
                      <span className="shrink-0 text-[0.875rem] tabular-nums">
                        <span className="font-bold text-slate-900">{s.count}</span>
                        <span className="ml-1.5 text-slate-500">avg {s.avgDays}d</span>
                      </span>
                    </div>
                    <div className={`${dense ? "h-1.5" : "h-2"} w-full rounded-full bg-slate-100`}>
                      <div
                        className={`${dense ? "h-1.5" : "h-2"} rounded-full`}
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
        )}
      </div>

      <div className={only ? "contents" : "grid grid-cols-1 gap-4 lg:grid-cols-2"}>
        {show("waiting") && (
        <div className="rounded-2xl">
          <Card
            icon={<ListOrdered />}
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
                  as={only || !overdue ? "span" : "button"}
                  tip={`Over the ${WAIT_TARGET_DAYS}-day target${!only && overdue ? " · click to list them" : ""}`}
                  onClick={
                    only || !overdue
                      ? undefined
                      : () =>
                          setListModal({
                            title: `Waiting over ${WAIT_TARGET_DAYS} days${stageFocus ? ` · ${stageFocus.stage}` : ""}`,
                            subtitle: `Open sign-offs past the ${WAIT_TARGET_DAYS}-day target, longest first. Click a plan for its full details`,
                            pick: (p) => isOverdue(p) && atFocus(p),
                          })
                  }
                  className={`flex items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-[0.875rem] font-semibold text-red-700 ${
                    !only && overdue ? "transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/40" : ""
                  }`}
                >
                  <Hourglass className="h-4 w-4" />
                  {overdue} over {WAIT_TARGET_DAYS}d
                </Tip>
              </div>
            }
          >
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[36rem] table-fixed lg:min-w-0 text-left text-[0.875rem]">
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
                    const steps = p.phase === "Plan Under Approval" ? p.planSteps : p.report?.steps ?? [];
                    const who = steps.find((s) => s.state === "current")?.approvers.join(", ");
                    return (
                      <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={TR}>
                        <td className={td}>
                          <PlanCell p={p} dense={dense} />
                        </td>
                        <td className={td}>
                          <StackCell main={p.stage ?? "—"} sub={who} dense={dense} />
                        </td>
                        <td className={td}>
                          <StatusBadge phase={p.phase} />
                        </td>
                        <td className={`${td} text-right`}>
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
        )}

        {show("rejected") && (
        <div className="rounded-2xl">
          <Card
            icon={<XCircle />}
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
              <table className="w-full min-w-[40rem] table-fixed lg:min-w-0 text-left text-[0.875rem]">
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
                      <td className={td}>
                        <PlanCell p={p} dense={dense} />
                      </td>
                      <td className={td}>
                        <Truncate className="text-slate-700">{p.supplier || "—"}</Truncate>
                      </td>
                      <td className={td}>
                        <StackCell
                          main={p.stage ?? "—"}
                          sub={dense ? (p.rejection?.kind === "Result report" ? "Report" : "Plan") : p.rejection?.kind ?? "Test plan"}
                          dense={dense}
                        />
                      </td>
                      <td className={td}>
                        {p.rejection?.reason ? (
                          <Tip as="div" tip={p.rejection.reason} className={`${dense ? "truncate" : "line-clamp-2"} text-slate-700`}>
                            {p.rejection.reason}
                          </Tip>
                        ) : (
                          <Tip tip="The approver entered no remarks when rejecting" className="text-slate-400">
                            Not recorded
                          </Tip>
                        )}
                      </td>
                      <td className={`${td} text-right tabular-nums text-slate-700`}>{fmtDate(p.submittedAt)}</td>
                    </tr>
                  ))}
                  {rejected.total === 0 && <EmptyRow cols={5}>No rejected test plans or reports</EmptyRow>}
                </tbody>
              </table>
            </div>
            <Pager {...rejected} noun="plans" />
          </Card>
        </div>
        )}
      </div>

      {listModal && (
        <Modal title={listModal.title} subtitle={listModal.subtitle} onClose={() => setListModal(null)} paused={planOpen}>
          <PlanList view={listModal} plans={plans} onOpen={onOpen} />
        </Modal>
      )}

      {stageModal && (
        <Modal
          title={`${stageModal.stage} · open sign-offs`}
          subtitle={`${stageModal.kind === "Plan" ? "Test plans" : "Result reports"} waiting at this stage, longest first`}
          onClose={() => setStageModal(null)}
          paused={planOpen}
        >
          <TimelineRiskTab plans={plans} asOf={asOf} onOpen={onOpen} only="waiting" initialStage={stageModal} />
        </Modal>
      )}
    </div>
  );
}
