import { ArrowUpRight, ListChecks, Sparkles, Wrench } from "lucide-react";
import { TestPlan, fmtDateTime } from "./data";
import { ErrcEntry, OP_INFO, SUGGESTION_INFO, pct, samplesText } from "./errc";
import Modal from "./Modal";
import { Card, TD, TH, Tip, shortId } from "./ui";
import { OpBadge } from "./ErrcSection";

// One label / value line; skipped when there is no value
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  if (children === "" || children === null || children === undefined) return null;
  return (
    <div className="grid grid-cols-[9rem_minmax(0,1fr)] gap-3 border-b border-slate-100 py-1.5 last:border-0">
      <dt className="text-[0.875rem] font-semibold text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-[0.875rem] text-slate-800">{children}</dd>
    </div>
  );
}

const itemNo = (id: string) => id.match(/_(\d+)$/)?.[1] ?? id;
const monthText = (m: string) => {
  const d = new Date(`${m}-01T00:00:00`);
  return isNaN(d.getTime()) ? m : d.toLocaleDateString("en-GB", { month: "short", year: "numeric" });
};

// Everything one ERRC record holds: the change, why it was made, and which plans it was applied to.
export default function ErrcDetail({
  entry: e,
  plans,
  onOpenPlan,
  onClose,
  paused,
}: {
  entry: ErrcEntry;
  plans: TestPlan[];
  onOpenPlan: (p: TestPlan) => void;
  onClose: () => void;
  paused?: boolean;
}) {
  const op = e.op ? OP_INFO[e.op].label : e.opText || "Change";
  const why = [e.symptom, e.remark, e.description, e.trend].some(Boolean);
  const t = e.trend;

  return (
    <Modal
      title={`${op}: ${e.testName || "test"}`}
      subtitle={[e.partName, e.partNumber, e.category].filter(Boolean).join(" · ")}
      onClose={onClose}
      paused={paused}
    >
      <div className="grid auto-rows-min grid-cols-1 gap-4 lg:grid-cols-2">
        <Card icon={<Wrench />} title="The change">
          <dl>
            <Row label="Action">
              <span className="flex flex-wrap items-center gap-2">
                <OpBadge entry={e} />
                {e.change && <span>{e.change}</span>}
              </span>
            </Row>
            <Row label="Test item">{e.testName}</Row>
            <Row label="Samples">{samplesText(e) && <span className="font-semibold tabular-nums">{samplesText(e)}</span>}</Row>
            <Row label="Frequency">{e.frequency || <span className="text-slate-400">Not set</span>}</Row>
            <Row label="Test method">{e.testMethod}</Row>
            <Row label="Judgement">{e.judgement}</Row>
            <Row label="Supplier">{e.supplier}</Row>
          </dl>
        </Card>

        <Card icon={<Sparkles />} title="Why">
          {why ? (
            <dl>
              <Row label="Symptom">{e.symptom}</Row>
              <Row label="Remark">{e.remark}</Row>
              <Row label="Analysis">{e.description}</Row>
              {t && (
                <Row label="CDR trend">
                  <span className="font-semibold">
                    {[t.month && monthText(t.month), `YoY ${pct(t.yoy)}`, t.m1 !== null && `1 month ${pct(t.m1)}`, t.up !== null && (t.up ? "trending up" : "not rising")]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                  {t.reason && <span className="mt-0.5 block text-slate-500">{t.reason}</span>}
                </Row>
              )}
            </dl>
          ) : (
            <p className="text-[0.875rem] text-slate-500">No reason recorded</p>
          )}
        </Card>

        <Card icon={<ListChecks />} title="Applied to" className="lg:col-span-2">
          {e.appliedTo.length ? (
            <div className="-mx-1 overflow-x-auto">
              <table className="w-full min-w-[36rem] table-fixed text-left text-[0.875rem]">
                <colgroup>
                  <col className="w-[28%]" />
                  <col className="w-[28%]" />
                  <col className="w-[44%]" />
                </colgroup>
                <thead className="bg-slate-50">
                  <tr>
                    <th className={TH}>Test plan</th>
                    <th className={TH}>Master plan</th>
                    <th className={TH}>Test items</th>
                  </tr>
                </thead>
                <tbody>
                  {e.appliedTo.map((a) => {
                    const plan = plans.find((p) => p.id === a.planId);
                    const items = a.itemIds.map((id) => plan?.items.find((i) => i.id === id)?.name || `#${itemNo(id)}`);
                    return (
                      <tr key={`${a.planId}|${a.mpId}`} className="border-b border-slate-100 last:border-0">
                        <td className={TD}>
                          {plan ? (
                            <Tip
                              as="button"
                              tip={`Open ${a.planId}`}
                              onClick={() => onOpenPlan(plan)}
                              className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline"
                            >
                              {shortId(a.planId)}
                              <ArrowUpRight className="h-3.5 w-3.5" />
                            </Tip>
                          ) : (
                            <Tip tip={`${a.planId} · not among the loaded test plans`} className="font-bold text-slate-900">
                              {a.planId ? shortId(a.planId) : "—"}
                            </Tip>
                          )}
                        </td>
                        <td className={`${TD} text-slate-700`}>{a.mpId || "—"}</td>
                        <td className={`${TD} text-slate-700`}>
                          <Tip tip={a.itemIds.join(", ")}>{items.length ? items.join(", ") : "—"}</Tip>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[0.875rem] text-slate-500">Not applied to a test plan yet</p>
          )}
          <dl className="mt-4 grid grid-cols-1 gap-x-6 border-t border-slate-100 pt-2 sm:grid-cols-2">
            <Row label="Source">
              {e.source === "suggestion" ? `CDR suggestion${e.status ? ` · ${SUGGESTION_INFO[e.status].label.toLowerCase()}` : ""}` : "Entered directly"}
            </Row>
            <Row label="Year">{e.year ?? ""}</Row>
            <Row label="Added">{fmtDateTime(e.createdAt)}</Row>
            <Row label="Last updated">{e.updatedAt && e.updatedAt.getTime() !== e.createdAt?.getTime() ? fmtDateTime(e.updatedAt) : ""}</Row>
          </dl>
        </Card>
      </div>
    </Modal>
  );
}
