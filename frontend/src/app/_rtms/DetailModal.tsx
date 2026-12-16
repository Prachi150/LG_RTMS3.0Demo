import { CalendarPlus } from "lucide-react";
import { DAY_MS, TestPlan, fmtDate } from "./data";
import { KpiId, KPI_LABEL, PANEL_KPIS } from "./KpiCards";
import Modal from "./Modal";
import PlanList, { ListView } from "./PlanList";
import StatusPanel from "./StatusPanel";
import TimelineRiskTab, { RiskFocus } from "./TimelineRiskTab";
import { Card, EmptyRow, Pager, StatusBadge, TD, TH, Tip, TR, Truncate, shortId, usePaged } from "./ui";

// What a modal shows: the list behind a KPI card, the view an AI recommendation points at, or the plans
// behind any other number on the dashboard (a drill-down list).
export type DetailView = { kind: "kpi"; kpi: KpiId } | { kind: "focus"; focus: Exclude<RiskFocus, null> } | ({ kind: "list" } & ListView);

const FOCUS_TITLE: Record<Exclude<RiskFocus, null>, string> = {
  waiting: "Open sign-offs",
  stages: "Sign-off delay by stage",
  rejected: "Rejected test plans & reports",
};

// KPI cards that open an Approvals & Ageing section instead of the status tabs
const KPI_SECTION: Partial<Record<KpiId, Exclude<RiskFocus, null>>> = {
  rejected: "rejected",
  overdue: "waiting",
  avgWait: "stages",
};

export default function DetailModal({
  view,
  plans,
  asOf,
  onOpen,
  onClose,
  paused,
}: {
  view: DetailView;
  plans: TestPlan[];
  asOf: Date;
  onOpen: (p: TestPlan) => void;
  onClose: () => void;
  paused?: boolean; // a plan's detail drawer is open on top
}) {
  if (view.kind === "list")
    return (
      <Modal title={view.title} subtitle={view.subtitle ?? "Click a plan for its full details"} onClose={onClose} paused={paused}>
        <PlanList view={view} plans={plans} onOpen={onOpen} />
      </Modal>
    );
  const title = view.kind === "kpi" ? KPI_LABEL[view.kpi] : FOCUS_TITLE[view.focus];
  const section = view.kind === "focus" ? view.focus : KPI_SECTION[view.kpi];

  return (
    <Modal title={title} subtitle="Click a plan for its full details" onClose={onClose} paused={paused}>
      {view.kind === "kpi" && PANEL_KPIS.includes(view.kpi) ? (
        <StatusPanel plans={plans} activeKpi={view.kpi} onOpen={onOpen} />
      ) : view.kind === "kpi" && view.kpi === "submittedThisWeek" ? (
        <SubmittedList plans={plans} asOf={asOf} onOpen={onOpen} />
      ) : section ? (
        <TimelineRiskTab plans={plans} asOf={asOf} onOpen={onOpen} only={section} />
      ) : null}
    </Modal>
  );
}

// Plans submitted in the 7 days up to the data date (the "Submitted This Week" card), newest first.
function SubmittedList({ plans, asOf, onOpen }: { plans: TestPlan[]; asOf: Date; onOpen: (p: TestPlan) => void }) {
  const recent = plans
    .filter((p) => p.submittedAt && asOf.getTime() - p.submittedAt.getTime() <= 7 * DAY_MS)
    .sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0));
  const table = usePaged(recent, 8);
  return (
    <Card icon={<CalendarPlus />} title="Submitted in the last 7 days" info="Newest first">
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[640px] table-fixed text-left text-[0.875rem]">
          <colgroup>
            <col className="w-[28%]" />
            <col className="w-[18%]" />
            <col className="w-[24%]" />
            <col className="w-[14%]" />
            <col className="w-[16%]" />
          </colgroup>
          <thead className="bg-slate-50">
            <tr>
              <th className={TH}>Plan / part</th>
              <th className={TH}>Category</th>
              <th className={TH}>Supplier</th>
              <th className={TH}>Submitted</th>
              <th className={TH}>Status</th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map((p) => (
              <tr key={p.id} tabIndex={0} onClick={() => onOpen(p)} onKeyDown={(e) => e.key === "Enter" && onOpen(p)} className={TR}>
                <td className={TD}>
                  <div className="font-bold text-slate-900">
                    <Tip tip={p.id}>{shortId(p.id)}</Tip>
                  </div>
                  <Truncate className="text-slate-500">{p.partName || p.name}</Truncate>
                </td>
                <td className={`${TD} text-slate-700`}>{p.category}</td>
                <td className={TD}>
                  <Truncate className="text-slate-700">{p.supplier || "—"}</Truncate>
                </td>
                <td className={`${TD} tabular-nums text-slate-700`}>{fmtDate(p.submittedAt)}</td>
                <td className={TD}>
                  <StatusBadge phase={p.phase} />
                </td>
              </tr>
            ))}
            {recent.length === 0 && <EmptyRow cols={5}>No test plans submitted in the last 7 days</EmptyRow>}
          </tbody>
        </table>
      </div>
      <Pager {...table} noun="plans" />
    </Card>
  );
}
