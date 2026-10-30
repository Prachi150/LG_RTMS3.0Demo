import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { useEffect, useRef, useState } from "react";
import { Hourglass, XCircle } from "lucide-react";
import { TestPlan, weeklyFlow, stageLoad, waitingQueue, fmtDate, isOverdue, WAIT_TARGET_DAYS } from "./data";
import { Card, COLORS, StatusBadge, shortId } from "./ui";

export type RiskFocus = "waiting" | "stages" | "rejected" | null;

export default function TimelineRiskTab({
  plans,
  asOf,
  onOpen,
  focus = null,
  focusNonce = 0,
}: {
  plans: TestPlan[];
  asOf: Date;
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

  const glowCls = (key: RiskFocus) => (glow === key ? "ring-2 ring-blue-400 ring-offset-2 transition" : "transition");

  const flow = weeklyFlow(plans, asOf);
  const stages = stageLoad(plans);
  const queue = waitingQueue(plans).slice(0, 10);
  const rejected = plans.filter((p) => p.phase === "Rejected");
  const maxStage = Math.max(1, ...stages.map((s) => s.count));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Weekly Intake" subtitle="Test plans submitted vs result reports requested, per week" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={flow} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef1f5" />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: "#64748b" }} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
              <Tooltip
                contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }}
                labelFormatter={(l) => `Week from ${l}`}
              />
              <Legend iconType="plainline" wrapperStyle={{ fontSize: 11 }} />
              <Line type="linear" dataKey="Plans submitted" stroke={COLORS.amber} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="linear" dataKey="Reports requested" stroke={COLORS.violet} strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <div ref={stagesRef} className={`scroll-mt-24 rounded-2xl ${glowCls("stages")}`}>
          <Card title="Waiting by Stage" subtitle="Open sign-offs per approval stage">
            <div className="space-y-3 pt-2">
              {stages.map((s) => (
                <div key={`${s.kind}-${s.stage}`}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="min-w-0 truncate font-semibold text-slate-600" title={s.approvers.join(", ")}>
                      {s.stage}
                      <span className="ml-1.5 text-[10px] font-medium text-slate-400">
                        {s.kind === "Plan" ? "Test plan" : "Result report"}
                        {s.approvers.length > 0 && ` · ${s.approvers.join(", ")}`}
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 font-bold text-slate-700">
                      {s.count}
                      <span className="ml-1 text-[10px] font-medium text-slate-400">avg {s.avgDays}d</span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100">
                    <div
                      className="h-2.5 rounded-full"
                      style={{ width: `${(s.count / maxStage) * 100}%`, background: s.kind === "Plan" ? COLORS.amber : COLORS.violet }}
                    />
                  </div>
                </div>
              ))}
              {stages.length === 0 && <div className="py-10 text-center text-sm text-slate-400">No open sign-offs</div>}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div ref={waitingRef} className={`scroll-mt-24 rounded-2xl ${glowCls("waiting")}`}>
          <Card
            title="Longest Waiting"
            subtitle="Open sign-offs, oldest first — time since the last approval"
            right={
              <span className="flex items-center gap-1 rounded-lg bg-red-50 px-2 py-1 text-[11px] font-bold text-red-600">
                <Hourglass className="h-3.5 w-3.5" />
                {plans.filter(isOverdue).length} &gt; {WAIT_TARGET_DAYS}d
              </span>
            }
          >
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-slate-400">
                  <th className="pb-2 font-semibold">Plan</th>
                  <th className="pb-2 font-semibold">Waiting at</th>
                  <th className="pb-2 font-semibold">Phase</th>
                  <th className="pb-2 text-right font-semibold">Waiting</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((p) => {
                  const steps = p.phase === "Plan Approval" ? p.planSteps : p.report?.steps ?? [];
                  const who = steps.find((s) => s.state === "current")?.approvers.join(", ");
                  return (
                    <tr key={p.id} onClick={() => onOpen(p)} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50/60">
                      <td className="py-2">
                        <div className="font-bold text-slate-700" title={p.id}>
                          {shortId(p.id)}
                        </div>
                        <div className="max-w-[180px] truncate text-[10px] text-slate-400">{p.partName || p.name}</div>
                      </td>
                      <td className="py-2">
                        <div className="font-semibold text-slate-600">{p.stage ?? "—"}</div>
                        {who && <div className="text-[10px] text-slate-400">{who}</div>}
                      </td>
                      <td className="py-2">
                        <StatusBadge phase={p.phase} />
                      </td>
                      <td className="py-2 text-right">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                            isOverdue(p) ? "bg-red-50 text-red-600" : "bg-slate-50 text-slate-600"
                          }`}
                        >
                          {p.waitingDays === null ? "—" : `${p.waitingDays}d`}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {queue.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-400">
                      Nothing waiting for sign-off
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>

        <div ref={rejectedRef} className={`scroll-mt-24 rounded-2xl ${glowCls("rejected")}`}>
          <Card
            title="Rejected Plans"
            subtitle="Sent back at sign-off — need resubmission"
            right={
              <span className="flex items-center gap-1 rounded-lg bg-red-50 px-2 py-1 text-[11px] font-bold text-red-600">
                <XCircle className="h-3.5 w-3.5" />
                {rejected.length}
              </span>
            }
          >
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-[10px] uppercase tracking-wide text-slate-400">
                  <th className="pb-2 font-semibold">Plan</th>
                  <th className="pb-2 font-semibold">Supplier</th>
                  <th className="pb-2 font-semibold">Rejected at</th>
                  <th className="pb-2 text-right font-semibold">Submitted</th>
                </tr>
              </thead>
              <tbody>
                {rejected.map((p) => (
                  <tr key={p.id} onClick={() => onOpen(p)} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50/60">
                    <td className="py-2">
                      <div className="font-bold text-slate-700" title={p.id}>
                        {shortId(p.id)}
                      </div>
                      <div className="max-w-[180px] truncate text-[10px] text-slate-400">{p.partName || p.name}</div>
                    </td>
                    <td className="py-2 text-slate-500">{p.supplier || "—"}</td>
                    <td className="py-2 font-semibold text-red-600">{p.stage ?? "—"}</td>
                    <td className="py-2 text-right font-semibold text-slate-600">{fmtDate(p.submittedAt)}</td>
                  </tr>
                ))}
                {rejected.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-400">
                      No rejected plans
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </div>
      </div>
    </div>
  );
}
