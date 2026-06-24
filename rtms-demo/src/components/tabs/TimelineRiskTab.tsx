import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
} from "recharts";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CalendarClock } from "lucide-react";
import {
  ChamberLog,
  monthlyTrend,
  approvalsByStage,
  topOverruns,
  completingThisWeekList,
  fmtDate,
  daysLeft,
} from "../../data";
import { Card, COLORS, ProgressBar } from "../ui";

export type RiskFocus = "overrun" | "completing" | "approvals" | null;

export default function TimelineRiskTab({
  tests,
  focus = null,
  focusNonce = 0,
}: {
  tests: ChamberLog[];
  focus?: RiskFocus;
  focusNonce?: number;
}) {
  const overrunRef = useRef<HTMLDivElement>(null);
  const completingRef = useRef<HTMLDivElement>(null);
  const approvalsRef = useRef<HTMLDivElement>(null);
  const [glow, setGlow] = useState<RiskFocus>(null);

  useEffect(() => {
    if (!focus) return;
    const map = {
      overrun: overrunRef,
      completing: completingRef,
      approvals: approvalsRef,
    };
    const el = map[focus]?.current;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setGlow(focus);
      const t = setTimeout(() => setGlow(null), 1900);
      return () => clearTimeout(t);
    }
  }, [focus, focusNonce]);

  const glowCls = (key: RiskFocus) =>
    glow === key ? "ring-2 ring-blue-400 ring-offset-2 transition" : "transition";

  const trend = monthlyTrend(tests);
  const stages = approvalsByStage(tests);
  const overruns = topOverruns(tests, 8);
  const completing = completingThisWeekList(tests);
  const maxStage = Math.max(1, ...stages.map((s) => s.count));

  return (
    <div className="space-y-4">
      {/* trend + stuck-by-stage */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card title="Throughput Trend" subtitle="Started vs completed vs overruns" className="lg:col-span-2">
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={trend} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef1f5" />
              <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#64748b" }} />
              <YAxis tick={{ fontSize: 11, fill: "#94a3b8" }} allowDecimals={false} />
              <Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 12 }} />
              <Legend iconType="plainline" wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="Started" stroke={COLORS.blue} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="Completed" stroke={COLORS.green} strokeWidth={2.5} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="Overruns" stroke={COLORS.red} strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        <div ref={approvalsRef} className={`scroll-mt-24 rounded-2xl ${glowCls("approvals")}`}>
        <Card title="Approvals Stuck by Stage" subtitle="Open sign-offs in the pipeline">
          <div className="space-y-3 pt-2">
            {stages.map((s) => (
              <div key={s.stage}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">
                    {s.stage}
                    <span className="ml-1.5 text-[10px] font-medium text-slate-400">{s.kind}</span>
                  </span>
                  <span className="font-bold text-slate-700">{s.count}</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-100">
                  <div
                    className="h-2.5 rounded-full"
                    style={{
                      width: `${(s.count / maxStage) * 100}%`,
                      background: s.kind === "Plan" ? COLORS.amber : COLORS.violet,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
        </div>
      </div>

      {/* over planned duration + completing this week */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div ref={overrunRef} className={`scroll-mt-24 rounded-2xl ${glowCls("overrun")}`}>
        <Card
          title="Over Planned Duration"
          subtitle="Biggest overrun first — the fire list"
          right={
            <span className="flex items-center gap-1 rounded-lg bg-red-50 px-2 py-1 text-[11px] font-bold text-red-600">
              <AlertTriangle className="h-3.5 w-3.5" />
              {overruns.length}
            </span>
          }
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-slate-400">
                <th className="pb-2 font-semibold">Test</th>
                <th className="pb-2 font-semibold">Inspector</th>
                <th className="pb-2 font-semibold">Progress</th>
                <th className="pb-2 text-right font-semibold">Overrun</th>
              </tr>
            </thead>
            <tbody>
              {overruns.map((t) => (
                <tr key={t.id} className="border-t border-slate-100">
                  <td className="py-2">
                    <div className="font-bold text-slate-700">{t.id}</div>
                    <div className="text-[10px] text-slate-400">{t.model}</div>
                  </td>
                  <td className="py-2 text-slate-500">{t.inspector}</td>
                  <td className="py-2">
                    <div className="w-20">
                      <ProgressBar value={t.progress} danger />
                    </div>
                  </td>
                  <td className="py-2 text-right">
                    <span className="rounded-md bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-600">
                      +{t.overrunDays}d
                    </span>
                  </td>
                </tr>
              ))}
              {overruns.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-400">
                    No tests over planned duration 🎉
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
        </div>

        <div ref={completingRef} className={`scroll-mt-24 rounded-2xl ${glowCls("completing")}`}>
        <Card
          title="Completing This Week"
          subtitle="Planned end within the next 7 days"
          right={
            <span className="flex items-center gap-1 rounded-lg bg-cyan-50 px-2 py-1 text-[11px] font-bold text-cyan-600">
              <CalendarClock className="h-3.5 w-3.5" />
              {completing.length}
            </span>
          }
        >
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-slate-400">
                <th className="pb-2 font-semibold">Test</th>
                <th className="pb-2 font-semibold">Category</th>
                <th className="pb-2 font-semibold">Progress</th>
                <th className="pb-2 text-right font-semibold">Ends</th>
              </tr>
            </thead>
            <tbody>
              {completing.map((t) => (
                <tr key={t.id} className="border-t border-slate-100">
                  <td className="py-2">
                    <div className="font-bold text-slate-700">{t.id}</div>
                    <div className="text-[10px] text-slate-400">{t.model}</div>
                  </td>
                  <td className="py-2 text-slate-500">{t.category}</td>
                  <td className="py-2">
                    <div className="w-20">
                      <ProgressBar value={t.progress} />
                    </div>
                  </td>
                  <td className="py-2 text-right">
                    <div className="font-bold text-slate-600">{fmtDate(t.plannedEnd)}</div>
                    <div className="text-[10px] text-cyan-600">in {daysLeft(t.plannedEnd)}d</div>
                  </td>
                </tr>
              ))}
              {completing.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-slate-400">
                    Nothing completing this week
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
