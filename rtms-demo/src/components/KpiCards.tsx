import {
  Play,
  ClipboardCheck,
  FileCheck2,
  CheckCircle2,
  Flame,
  CalendarClock,
  Gauge,
  Timer,
} from "lucide-react";
import { Kpis } from "../data";

export type KpiId =
  | "running"
  | "plansPending"
  | "reportsPending"
  | "completed"
  | "overrun"
  | "completingThisWeek"
  | "avgUtilization"
  | "avgApprovalLeadHrs";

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
      id: "running",
      label: "Running Tests",
      value: String(kpis.running),
      icon: <Play className="h-4 w-4" />,
      tint: "text-blue-600 bg-blue-50",
      hint: "in chamber now",
      mandatory: true,
    },
    {
      id: "plansPending",
      label: "Plans Pending Approval",
      value: String(kpis.plansPending),
      icon: <ClipboardCheck className="h-4 w-4" />,
      tint: "text-amber-600 bg-amber-50",
      hint: "QA · QA LAB · TL LAB",
      mandatory: true,
    },
    {
      id: "reportsPending",
      label: "Reports Pending Approval",
      value: String(kpis.reportsPending),
      icon: <FileCheck2 className="h-4 w-4" />,
      tint: "text-violet-600 bg-violet-50",
      hint: "Final Test · Final Lab",
      mandatory: true,
    },
    {
      id: "completed",
      label: "Completed Test Plans",
      value: String(kpis.completed),
      icon: <CheckCircle2 className="h-4 w-4" />,
      tint: "text-green-600 bg-green-50",
      hint: "signed off",
      mandatory: true,
    },
    {
      id: "overrun",
      label: "Over Planned Duration",
      value: String(kpis.overrun),
      icon: <Flame className="h-4 w-4" />,
      tint: "text-red-600 bg-red-50",
      hint: "running late",
    },
    {
      id: "completingThisWeek",
      label: "Completing This Week",
      value: String(kpis.completingThisWeek),
      icon: <CalendarClock className="h-4 w-4" />,
      tint: "text-cyan-600 bg-cyan-50",
      hint: "next 7 days",
    },
    {
      id: "avgUtilization",
      label: "Avg Test Progress",
      value: String(kpis.avgUtilization),
      unit: "%",
      icon: <Gauge className="h-4 w-4" />,
      tint: "text-indigo-600 bg-indigo-50",
      hint: "across running tests",
    },
    {
      id: "avgApprovalLeadHrs",
      label: "Avg Approval Wait",
      value: String(kpis.avgApprovalLeadHrs),
      unit: "h",
      icon: <Timer className="h-4 w-4" />,
      tint: "text-slate-600 bg-slate-100",
      hint: "time at sign-off",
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
