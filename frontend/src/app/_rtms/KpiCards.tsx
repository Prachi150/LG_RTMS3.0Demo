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

// KPIs whose plans are listed in the status panel; the panel only appears for these.
export const PANEL_KPIS: KpiId[] = ["planApproval", "testing", "reportApproval", "completed"];

export type KpiId =
  | "planApproval"
  | "testing"
  | "reportApproval"
  | "completed"
  | "rejected"
  | "overdue"
  | "submittedThisWeek"
  | "avgWait";

export const KPI_LABEL: Record<KpiId, string> = {
  planApproval: "Plans Under Approval",
  testing: "In Testing",
  reportApproval: "Reports Under Approval",
  completed: "Completed",
  rejected: "Rejected Plans",
  overdue: `Pending > ${WAIT_TARGET_DAYS} Days`,
  submittedThisWeek: "Submitted This Week",
  avgWait: "Avg Sign-off Delay",
};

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
      label: KPI_LABEL.planApproval,
      value: String(kpis.planApproval),
      tip: "Test plans waiting for sign-off",
      icon: <ClipboardCheck className="h-5 w-5" />,
      tint: "bg-amber-500",
    },
    {
      id: "testing",
      label: KPI_LABEL.testing,
      value: String(kpis.testing),
      tip: "Approved plans being tested",
      icon: <FlaskConical className="h-5 w-5" />,
      tint: "bg-blue-600",
    },
    {
      id: "reportApproval",
      label: KPI_LABEL.reportApproval,
      value: String(kpis.reportApproval),
      tip: "Result reports waiting for sign-off",
      icon: <FileCheck2 className="h-5 w-5" />,
      tint: "bg-violet-500",
    },
    {
      id: "completed",
      label: KPI_LABEL.completed,
      value: String(kpis.completed),
      tip: "Result report signed off",
      icon: <CheckCircle2 className="h-5 w-5" />,
      tint: "bg-emerald-500",
    },
    {
      id: "rejected",
      label: KPI_LABEL.rejected,
      value: String(kpis.rejected),
      tip: "Test plans or result reports rejected at a sign-off stage",
      icon: <XCircle className="h-5 w-5" />,
      tint: "bg-slate-500",
    },
    {
      id: "overdue",
      label: KPI_LABEL.overdue,
      value: String(kpis.overdue),
      tip: `Sign-offs pending over ${WAIT_TARGET_DAYS} days at one stage`,
      icon: <Hourglass className="h-5 w-5" />,
      tint: "bg-red-500",
    },
    {
      id: "submittedThisWeek",
      label: KPI_LABEL.submittedThisWeek,
      value: String(kpis.submittedThisWeek),
      tip: "Submitted in the last 7 days",
      icon: <CalendarPlus className="h-5 w-5" />,
      tint: "bg-indigo-500",
    },
    {
      id: "avgWait",
      label: KPI_LABEL.avgWait,
      value: String(kpis.avgWaitDays),
      unit: "d",
      tip: "Average days open sign-offs have been pending",
      icon: <Timer className="h-5 w-5" />,
      tint: "bg-cyan-600",
    },
  ];

  return (
    // two rows of 4 on a desktop
    <div className="kpi-grid grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((c) => (
        <Tip
          as="button"
          key={c.id}
          tip={c.tip}
          onClick={() => onSelect(c.id)}
          className={`group flex items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04),0_1px_3px_rgba(15,23,42,0.06)] transition hover:border-blue-200 hover:shadow-[0_4px_14px_rgba(15,23,42,0.08)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
            active === c.id ? "border-blue-600 ring-1 ring-blue-600" : "border-slate-200/80"
          }`}
        >
          <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white shadow-sm ${c.tint}`}>{c.icon}</div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold leading-none tabular-nums text-slate-900">{c.value}</span>
              {c.unit && <span className="text-sm font-semibold text-slate-500">{c.unit}</span>}
            </div>
            {/* long labels wrap to a second line rather than being cut off in the 8-across row */}
            <div data-fit-text className="mt-1 line-clamp-2 text-[0.875rem] font-semibold leading-snug text-slate-600">
              {c.label}
            </div>
          </div>
        </Tip>
      ))}
    </div>
  );
}
