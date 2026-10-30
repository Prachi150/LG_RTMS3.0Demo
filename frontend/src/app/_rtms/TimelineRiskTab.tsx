import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useEffect, useRef, useState } from "react";
import { Hourglass, XCircle } from "lucide-react";
import { TestPlan, weeklyFlow, stageLoad, waitingQueue, fmtDate, isOverdue, WAIT_TARGET_DAYS, DateRange, resolveRange } from "./data";
import { AXIS_TICK, Card, COLORS, EmptyRow, Pager, StatusBadge, TD, TH, TOOLTIP_STYLE, TR, WaitPill, shortId, usePaged } from "./ui";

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
  const queue = usePaged(waitingQueue(plans), TABLE_PAGE);
  const rejected = usePaged(plans.filter((p) => p.phase === "Rejected"), TABLE_PAGE);
  const overdue = plans.filter(isOverdue).length;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card title="Weekly Intake" subtitle="Test plans submitted vs result reports requested, per week" className="lg:col-span-2">
          <div className="min-h-[320px] flex-1">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={flow} margin={{ top: 8, right: 16, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={COLORS.grid} />
                <XAxis dataKey="week" tick={AXIS_TICK} tickMargin={8} minTickGap={16} />
                <YAxis tick={AXIS_TICK} allowDecimals={false} />
                <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={(l) => `Week from ${l}`} />
                <Legend iconType="plainline" verticalAlign="top" align="right" height={32} wrapperStyle={{ fontSize: 13 }} />
                <Line type="monotone" dataKey="Plans submitted" stroke={COLORS.amber} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
                <Line type="monotone" dataKey="Reports requested" stroke={COLORS.violet} strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div ref={stagesRef} className={`scroll-mt-24 rounded-2xl ${glowCls("stages")}`}>
          <Card title="Waiting by Stage" subtitle="Open sign-offs per approval stage" className="h-full">
            <ul className="space-y-3.5">
              {stagePage.rows.map((s) => (
                <li key={`${s.kind}-${s.stage}`}>
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-[13px]" title={s.approvers.join(", ")}>
                      <span className="font-semibold text-slate-900">{s.stage}</span>
                      <span className="ml-1.5 text-slate-500">{s.kind === "Plan" ? "Test plan" : "Result report"}</span>
                    </span>
                    <span className="shrink-0 text-[13px] tabular-nums">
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
            title="Longest Waiting"
            subtitle="Open sign-offs, oldest first — time since the last approval"
            className="h-full"
            right={
              <span className="flex shrink-0 items-center gap-1.5 rounded-lg bg-red-50 px-2.5 py-1 text-[13px] font-semibold text-red-700">
                <Hourglass className="h-4 w-4" />
                {overdue} over {WAIT_TARGET_DAYS}d
              </span>
            }
          >
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[560px] table-fixed text-left text-[13px]">
                <colgroup>
                  <col className="w-[34%]" />
                  <col className="w-[30%]" />
                  <col className="w-[22%]" />
                  <col className="w-[14%]" />
                </colgroup>
                <thead className="bg-slate-50">
                  <tr>
                    <th className={TH}>Plan</th>
                    <th className={TH}>Waiting at</th>
                    <th className={TH}>Phase</th>
                    <th className={`${TH} text-right`}>Waiting</th>
                  </tr>
                </thead>
                <tbody>
                  {queue.rows.map((p) => {
                    const steps = p.phase === "Plan Approval" ? p.planSteps : p.report?.steps ?? [];
                    const who = steps.find((s) => s.state === "current")?.approvers.join(", ");
                    return (
                      <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={TR}>
                        <td className={TD}>
                          <div className="font-bold text-slate-900" title={p.id}>
                            {shortId(p.id)}
                          </div>
                          <div className="truncate text-slate-500">{p.partName || p.name}</div>
                        </td>
                        <td className={TD}>
                          <div className="truncate font-semibold text-slate-800">{p.stage ?? "—"}</div>
                          {who && <div className="truncate text-slate-500">{who}</div>}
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
                  {queue.total === 0 && <EmptyRow cols={4}>Nothing waiting for sign-off</EmptyRow>}
                </tbody>
              </table>
            </div>
            <Pager {...queue} noun="sign-offs" />
          </Card>
        </div>

        <div ref={rejectedRef} className={`scroll-mt-24 rounded-2xl ${glowCls("rejected")}`}>
          <Card
            title="Rejected Plans"
            subtitle="Sent back at sign-off — need resubmission"
            className="h-full"
            right={
              <span className="flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-[13px] font-semibold text-slate-700">
                <XCircle className="h-4 w-4 text-slate-500" />
                {rejected.total} rejected
              </span>
            }
          >
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[560px] table-fixed text-left text-[13px]">
                <colgroup>
                  <col className="w-[32%]" />
                  <col className="w-[30%]" />
                  <col className="w-[22%]" />
                  <col className="w-[16%]" />
                </colgroup>
                <thead className="bg-slate-50">
                  <tr>
                    <th className={TH}>Plan</th>
                    <th className={TH}>Supplier</th>
                    <th className={TH}>Rejected at</th>
                    <th className={`${TH} text-right`}>Submitted</th>
                  </tr>
                </thead>
                <tbody>
                  {rejected.rows.map((p) => (
                    <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={TR}>
                      <td className={TD}>
                        <div className="font-bold text-slate-900" title={p.id}>
                          {shortId(p.id)}
                        </div>
                        <div className="truncate text-slate-500">{p.partName || p.name}</div>
                      </td>
                      <td className={TD}>
                        <div className="truncate text-slate-700" title={p.supplier}>
                          {p.supplier || "—"}
                        </div>
                      </td>
                      <td className={TD}>
                        <div className="truncate font-semibold text-slate-800">{p.stage ?? "—"}</div>
                      </td>
                      <td className={`${TD} text-right tabular-nums text-slate-700`}>{fmtDate(p.submittedAt)}</td>
                    </tr>
                  ))}
                  {rejected.total === 0 && <EmptyRow cols={4}>No rejected plans</EmptyRow>}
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
