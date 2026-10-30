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
  icon: React.ReactNode;
  tint: string;
  hint: string;
  mandatory?: boolean;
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
      icon: <ClipboardCheck className="h-4 w-4" />,
      tint: "text-amber-600 bg-amber-50",
      hint: "test plan sign-off",
      mandatory: true,
    },
    {
      id: "testing",
      label: "In Testing",
      value: String(kpis.testing),
      icon: <FlaskConical className="h-4 w-4" />,
      tint: "text-blue-600 bg-blue-50",
      hint: "plan approved, results uploading",
      mandatory: true,
    },
    {
      id: "reportApproval",
      label: "Reports Pending Approval",
      value: String(kpis.reportApproval),
      icon: <FileCheck2 className="h-4 w-4" />,
      tint: "text-violet-600 bg-violet-50",
      hint: "result report sign-off",
      mandatory: true,
    },
    {
      id: "completed",
      label: "Completed",
      value: String(kpis.completed),
      icon: <CheckCircle2 className="h-4 w-4" />,
      tint: "text-green-600 bg-green-50",
      hint: "result report signed off",
      mandatory: true,
    },
    {
      id: "rejected",
      label: "Rejected Plans",
      value: String(kpis.rejected),
      icon: <XCircle className="h-4 w-4" />,
      tint: "text-red-600 bg-red-50",
      hint: "sent back at sign-off",
    },
    {
      id: "overdue",
      label: `Waiting > ${WAIT_TARGET_DAYS} Days`,
      value: String(kpis.overdue),
      icon: <Hourglass className="h-4 w-4" />,
      tint: "text-orange-600 bg-orange-50",
      hint: "open sign-offs past target",
    },
    {
      id: "submittedThisWeek",
      label: "Submitted This Week",
      value: String(kpis.submittedThisWeek),
      icon: <CalendarPlus className="h-4 w-4" />,
      tint: "text-cyan-600 bg-cyan-50",
      hint: "last 7 days",
    },
    {
      id: "avgWait",
      label: "Avg Sign-off Wait",
      value: String(kpis.avgWaitDays),
      unit: "d",
      icon: <Timer className="h-4 w-4" />,
      tint: "text-slate-600 bg-slate-100",
      hint: "since last approval",
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
      {cards.map((c) => (
        <button
          key={c.id}
          onClick={() => onSelect(c.id)}
          className={`group relative flex items-center gap-2.5 rounded-xl border bg-white px-3 py-2.5 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04),0_1px_3px_rgba(15,23,42,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(15,23,42,0.08)] ${
            active === c.id ? "border-blue-400 ring-2 ring-blue-100" : "border-slate-200/80"
          }`}
        >
          <div className={`rounded-lg p-2 ${c.tint}`}>{c.icon}</div>
          <div className="min-w-0">
            <div className="flex items-baseline gap-0.5">
              <span className="text-xl font-extrabold leading-none text-slate-800">{c.value}</span>
              {c.unit && <span className="text-xs font-bold text-slate-400">{c.unit}</span>}
            </div>
            <div className="mt-1 truncate text-[10px] font-semibold text-slate-500">{c.label}</div>
            <div className="truncate text-[9px] text-slate-400">{c.hint}</div>
          </div>
          {c.mandatory && (
            <span className="absolute right-1.5 top-1.5 rounded bg-slate-100 px-1 py-0.5 text-[7px] font-bold uppercase tracking-wide text-slate-400">
              KPI
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
