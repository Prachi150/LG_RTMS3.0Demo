import {
  ClipboardCheck,
  FlaskConical,
  FileCheck2,
  CheckCircle2,
  XCircle,
  Hourglass,
  CalendarPlus,
  Timer,
} from "lucide-react";
import { Kpis, WAIT_TARGET_DAYS } from "./data";
import { Tip } from "./ui";

// Lifecycle phase → the KPI card that counts it (charts use this to open the card's list).
export const PHASE_KPI: Record<string, KpiId> = {
  "Plan Approval": "planApproval",
  Testing: "testing",
  "Report Approval": "reportApproval",
  Completed: "completed",
  Rejected: "rejected",
};

export type KpiId =
  | "planApproval"
  | "testing"
  | "reportApproval"
  | "completed"
  | "rejected"
  | "overdue"
  | "submittedThisWeek"
  | "avgWait";

interface CardDef {
  id: KpiId;
  label: string;
  value: string;
  unit?: string;
  tip: string;
  icon: React.ReactNode;
  tint: string;
}

export default function KpiCards({
  kpis,
  active,
  onSelect,
}: {
  kpis: Kpis;
  active: KpiId | null;
  onSelect: (id: KpiId) => void;
}) {
  const cards: CardDef[] = [
    {
      id: "planApproval",
      label: "Plans Pending Approval",
      value: String(kpis.planApproval),
      tip: "Test plans waiting for sign-off",
      icon: <ClipboardCheck className="h-5 w-5" />,
      tint: "text-amber-700 bg-amber-50",
    },
    {
      id: "testing",
      label: "In Testing",
      value: String(kpis.testing),
      tip: "Approved plans being tested",
      icon: <FlaskConical className="h-5 w-5" />,
      tint: "text-blue-700 bg-blue-50",
    },
    {
      id: "reportApproval",
      label: "Reports Pending Approval",
      value: String(kpis.reportApproval),
      tip: "Result reports waiting for sign-off",
      icon: <FileCheck2 className="h-5 w-5" />,
      tint: "text-violet-700 bg-violet-50",
    },
    {
      id: "completed",
      label: "Completed",
      value: String(kpis.completed),
      tip: "Result report signed off",
      icon: <CheckCircle2 className="h-5 w-5" />,
      tint: "text-emerald-700 bg-emerald-50",
    },
    {
      id: "rejected",
      label: "Rejected Plans",
      value: String(kpis.rejected),
      tip: "Test plans or result reports rejected at a sign-off stage",
      icon: <XCircle className="h-5 w-5" />,
      tint: "text-slate-600 bg-slate-100",
    },
    {
      id: "overdue",
      label: `Pending > ${WAIT_TARGET_DAYS} Days`,
      value: String(kpis.overdue),
      tip: `Sign-offs pending over ${WAIT_TARGET_DAYS} days at one stage`,
      icon: <Hourglass className="h-5 w-5" />,
      tint: "text-red-700 bg-red-50",
    },
    {
      id: "submittedThisWeek",
      label: "Submitted This Week",
      value: String(kpis.submittedThisWeek),
      tip: "Submitted in the last 7 days",
      icon: <CalendarPlus className="h-5 w-5" />,
      tint: "text-slate-600 bg-slate-100",
    },
    {
      id: "avgWait",
      label: "Avg Sign-off Delay",
      value: String(kpis.avgWaitDays),
      unit: "d",
      tip: "Average days open sign-offs have been pending",
      icon: <Timer className="h-5 w-5" />,
      tint: "text-slate-600 bg-slate-100",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <Tip
          as="button"
          key={c.id}
          tip={c.tip}
          onClick={() => onSelect(c.id)}
          className={`group flex items-center gap-3.5 rounded-xl border bg-white px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04),0_1px_3px_rgba(15,23,42,0.06)] transition hover:border-slate-300 hover:shadow-[0_4px_14px_rgba(15,23,42,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
            active === c.id ? "border-slate-900 ring-1 ring-slate-900" : "border-slate-200/80"
          }`}
        >
          <div className={`shrink-0 rounded-lg p-2.5 ${c.tint}`}>{c.icon}</div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold leading-none tabular-nums text-slate-900">{c.value}</span>
              {c.unit && <span className="text-sm font-semibold text-slate-500">{c.unit}</span>}
            </div>
            <div className="mt-1.5 truncate text-[13px] font-semibold text-slate-700">{c.label}</div>
          </div>
        </Tip>
      ))}
    </div>
  );
}
