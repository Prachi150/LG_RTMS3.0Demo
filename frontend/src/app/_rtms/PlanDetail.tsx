import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, X, FileText, ExternalLink, Circle } from "lucide-react";
import { Step, TestItem, TestPlan, fmtDate, fmtDateTime, fmtDuration, fmtHours, progressOf, isOverdue, STALE_AFTER_HOURS } from "./data";
import { Pager, ProgressBar, StatusBadge, Tip, WaitPill, testsTip, usePaged } from "./ui";

// Where one test item stands, its pill colour and what that means.
const ITEM_STATE = {
  "Result uploaded": { cls: "bg-green-50 text-green-700", tip: "" },
  Running: { cls: "bg-blue-50 text-blue-700", tip: "Test run in progress" },
  Tested: { cls: "bg-cyan-50 text-cyan-700", tip: "Run finished, no result yet" },
  Pending: { cls: "bg-slate-50 text-slate-500", tip: "Not tested yet" },
};
const itemState = (i: TestItem): keyof typeof ITEM_STATE =>
  i.result ? "Result uploaded" : i.runs.some((r) => r.running) ? "Running" : i.runs.length ? "Tested" : "Pending";

// ["OK","OK","NG"] → "OK ×2, NG"
function summarise(remarks: string[]) {
  const counts = new Map<string, number>();
  remarks.forEach((r) => counts.set(r, (counts.get(r) ?? 0) + 1));
  return [...counts].map(([r, n]) => (n > 1 ? `${r} ×${n}` : r)).join(", ");
}

// A usable file link names a file (…/faclonreports/report.pdf). Dummy records sometimes hold only a
// server address, which opens a "404 page not found" instead of a document.
function isFileUrl(link: string) {
  try {
    const u = new URL(link);
    return /^https?:$/.test(u.protocol) && /\/[^/]+\.[a-z0-9]{2,5}$/i.test(decodeURIComponent(u.pathname));
  } catch {
    return false;
  }
}

function FileLink({ href, label }: { href: string; label: string }) {
  if (!href) return null;
  if (!isFileUrl(href))
    return (
      <Tip
        tip="The IOsense link is not a file"
        className="flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-2.5 py-1.5 text-[0.875rem] font-medium text-slate-500"
      >
        <FileText className="h-3.5 w-3.5" /> {label}: no file attached
      </Tip>
    );
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[0.875rem] font-semibold text-slate-700 hover:border-slate-300 hover:text-slate-900"
    >
      <FileText className="h-3.5 w-3.5" /> {label} <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function Steps({ steps, empty }: { steps: Step[]; empty: string }) {
  if (steps.length === 0) return <p className="text-[0.875rem] text-slate-500">{empty}</p>;
  // stages after a rejection will not be asked to approve
  const halted = steps.some((s) => s.state === "rejected");
  return (
    <ol className="space-y-2">
      {steps.map((s) => (
        <li key={s.stage} className="flex gap-2.5">
          <span
            className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${
              s.state === "approved"
                ? "bg-green-100 text-green-700"
                : s.state === "current"
                ? "bg-amber-100 text-amber-700"
                : s.state === "rejected"
                ? "bg-slate-200 text-slate-700"
                : "border border-slate-200 bg-white text-slate-300"
            }`}
          >
            {s.state === "approved" ? (
              <Check className="h-3 w-3" strokeWidth={3} />
            ) : s.state === "rejected" ? (
              <X className="h-3 w-3" strokeWidth={3} />
            ) : (
              <Circle className="h-2 w-2 fill-current" />
            )}
          </span>
          <div className="min-w-0 text-[0.875rem]">
            <div className="font-semibold text-slate-700">
              {s.stage}
              {s.approvers.length > 0 && <span className="ml-1.5 font-normal text-slate-500">{s.approvers.join(", ")}</span>}
            </div>
            <div className="text-[0.875rem] text-slate-500">
              {s.state === "approved"
                ? [s.approvedBy ? `Approved by ${s.approvedBy}` : "Approved", s.at && fmtDateTime(s.at)].filter(Boolean).join(" · ")
                : s.state === "current"
                ? "Approval pending"
                : s.state === "rejected"
                ? [s.approvedBy ? `Rejected by ${s.approvedBy}` : "Rejected", s.at && fmtDateTime(s.at)].filter(Boolean).join(" · ")
                : halted
                ? "Not needed: rejected at an earlier stage"
                : "Awaiting approval"}
              {s.remarks ? (
                <span className="text-slate-500"> · “{s.remarks}”</span>
              ) : (
                s.state === "rejected" && <span className="text-slate-400"> · no reason recorded</span>
              )}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}

// One test item: name, samples and result, with its state pill.
function ItemRow({ i }: { i: TestItem }) {
  const state = itemState(i);
  return (
    <li className="flex items-start justify-between gap-3 py-2 text-[0.875rem]">
      <div className="min-w-0">
        <div className="truncate font-semibold text-slate-700">{i.name || i.id}</div>
        <div className="truncate text-slate-500">
          {[i.sampleQty && `${i.sampleQty} samples`, i.result?.overall, i.result?.remarks.length ? `Remarks: ${summarise(i.result.remarks)}` : ""]
            .filter(Boolean)
            .join(" · ") || "—"}
          {i.result?.images.map((src, n) => (
            <a key={src + n} href={src} target="_blank" rel="noopener noreferrer" className="ml-2 text-blue-600 underline-offset-2 hover:underline">
              Photo {n + 1}
            </a>
          ))}
        </div>
      </div>
      <Tip tip={ITEM_STATE[state].tip} className={`shrink-0 rounded-md px-1.5 py-0.5 text-[0.8125rem] font-bold ${ITEM_STATE[state].cls}`}>
        {state}
      </Tip>
    </li>
  );
}

// One test run: where, who, when and how long, with its status pill.
function RunRow({ r }: { r: TestPlan["runs"][number] }) {
  const detail = [
    r.deviceName,
    r.inspector,
    r.start && `${fmtDate(r.start)} → ${r.end ? fmtDate(r.end) : "now"}`,
    r.end ? fmtDuration(r.start, r.end) + (r.plannedHours ? ` of ${fmtHours(r.plannedHours)} planned` : "") : r.plannedHours ? `${fmtHours(r.plannedHours)} planned` : "",
    r.samplesTested && `${r.samplesTested} samples`,
    r.samplesDestroyed ? `${r.samplesDestroyed} destroyed` : "",
  ]
    .filter((x) => x && x !== "—")
    .join(" · ");
  return (
    <li className="flex items-start justify-between gap-3 py-2 text-[0.875rem]">
      <div className="min-w-0">
        <div className="truncate font-semibold text-slate-700">{r.testName || r.itemId}</div>
        <Tip as="div" tip={detail} ifTruncated className="truncate text-slate-500">
          {detail}
        </Tip>
      </div>
      <Tip
        tip={[
          r.status === "Not closed"
            ? `Log says "${r.loggedStatus}", planned end ${STALE_AFTER_HOURS}+ h ago`
            : r.loggedStatus && r.loggedStatus !== r.status
            ? `Log says "${r.loggedStatus}"`
            : "",
          r.overPlan ? "Ran past planned hours" : "",
        ]
          .filter(Boolean)
          .join(" · ")}
        className={`shrink-0 rounded-md px-1.5 py-0.5 text-[0.8125rem] font-bold ${
          r.overPlan
            ? "bg-red-50 text-red-600"
            : r.running
            ? "bg-blue-50 text-blue-700"
            : r.status === "Not closed"
            ? "bg-amber-50 text-amber-700"
            : r.status === "Not Started"
            ? "bg-slate-100 text-slate-600"
            : "bg-green-50 text-green-700"
        }`}
      >
        {r.status}
        {r.overPlan && " · over plan"}
      </Tip>
    </li>
  );
}

const SECTION = "rounded-2xl border border-slate-200/80 bg-white p-4";
const LIST_PAGE = 8; // test items / runs per page, so the pop-up fits one screen

// Full details of one plan in a centred pop-up: facts | sign-offs | testing, side by side so it fits one screen.
export default function PlanDetail({ plan, onClose }: { plan: TestPlan | null; onClose: () => void }) {
  if (!plan) return null;
  return <PlanDialog key={plan.id} plan={plan} onClose={onClose} />;
}

function PlanDialog({ plan, onClose }: { plan: TestPlan; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [list, setList] = useState<"items" | "runs">("items");
  const items = usePaged(plan.items, LIST_PAGE);
  const runs = usePaged(plan.runs, LIST_PAGE);
  // opened from a list window: that window hides while this one shows, and Back returns to it
  const [fromList] = useState(() => typeof document !== "undefined" && !!document.querySelector("[data-rtms-modal]"));

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const html = document.documentElement;
    const overflow = html.style.overflow;
    html.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = overflow;
      prev?.focus();
    };
  }, [onClose]);

  const pr = progressOf(plan);
  // [label, value, full width]
  const facts: [string, string, boolean][] = [
    ["Category", plan.category, false],
    ["Plan type", plan.planType ?? "", false],
    ["Part", [plan.partName, plan.partNumber].filter(Boolean).join(" · "), true],
    ["Supplier", plan.supplier, true],
    ["Change point", plan.changePoint, true],
    ["Requester", plan.requester, true],
    ["Uploaded", [plan.uploadedBy, plan.uploadedAt && fmtDateTime(plan.uploadedAt)].filter(Boolean).join(" · "), true],
    ["Tests / samples", [plan.noOfTests, plan.noOfSamples].every((x) => x === null) ? "" : `${plan.noOfTests ?? "?"} tests · ${plan.noOfSamples ?? "?"} samples`, true],
  ];
  const shown = list === "runs" && plan.runs.length ? runs : items;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-title"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex h-[min(100%,52rem)] w-full max-w-[84rem] flex-col overflow-hidden rounded-2xl bg-[#eef1f5] shadow-[0_24px_64px_rgba(15,23,42,0.35)]">
        <header className="flex items-start gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
          {fromList && (
            <button
              onClick={onClose}
              aria-label="Back to the list"
              className="-ml-1 flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[0.875rem] font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="plan-title" className="text-lg font-bold text-slate-900">
                {plan.id}
              </h2>
              <StatusBadge phase={plan.phase} />
              {plan.waitingDays !== null && (plan.phase === "Plan Under Approval" || plan.phase === "Report Under Approval") && (
                <span className="flex items-center gap-1.5 text-[0.875rem] text-slate-500">
                  <WaitPill days={plan.waitingDays} overdue={isOverdue(plan)} /> pending at {plan.stage}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-[0.875rem] text-slate-500">{plan.name}</p>
            {plan.rejection && (
              <p className="mt-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-[0.875rem] text-slate-700">
                <b>
                  {plan.rejection.kind} rejected{plan.rejection.stage ? ` at ${plan.rejection.stage}` : ""}:
                </b>{" "}
                {plan.rejection.reason || <span className="text-slate-500">no reason recorded in IOsense</span>}
              </p>
            )}
          </div>
          <button
            ref={closeRef}
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* three columns on a wide screen; stacked (and scrolling) only on narrow ones */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)_minmax(0,1.3fr)]">
          <section className={SECTION}>
            <h3 className="mb-3 text-sm font-bold text-slate-900">Plan details</h3>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
              {facts.map(([k, v, wide]) => (
                <div key={k} className={`min-w-0 ${wide ? "col-span-2" : ""}`}>
                  <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
                  <Tip as="div" tip={v} ifTruncated className="line-clamp-2 text-[0.875rem] text-slate-700">
                    {v || "—"}
                  </Tip>
                </div>
              ))}
            </dl>
            {plan.planRowMissing && (
              <p className="mt-3 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[0.875rem] text-amber-700">
                This plan’s Test_Plan row is not in the current export; details come from its result report.
              </p>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <FileLink href={plan.fileLink} label="Test plan file" />
              {plan.report && <FileLink href={plan.report.link} label="Result report" />}
            </div>
          </section>

          <div className="flex min-w-0 flex-col gap-3">
            <section className={SECTION}>
              <h3 className="mb-3 text-sm font-bold text-slate-900">1 · Test plan sign-off</h3>
              <Steps steps={plan.planSteps} empty="Stage list not available in the export." />
            </section>
            <section className={`${SECTION} flex-1`}>
              <h3 className="mb-1 text-sm font-bold text-slate-900">3 · Result report sign-off</h3>
              {plan.report ? (
                <>
                  <p className="mb-3 text-[0.875rem] text-slate-500">
                    Requested by {plan.report.requestedBy || "—"} · {fmtDateTime(plan.report.requestedAt)}
                  </p>
                  <Steps steps={plan.report.steps} empty="Approver list not available in the export." />
                </>
              ) : (
                <p className="mt-2 text-[0.875rem] text-slate-500">No result report requested yet.</p>
              )}
            </section>
          </div>

          <section className={`${SECTION} flex min-w-0 flex-col`}>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-bold text-slate-900">2 · Testing &amp; result upload</h3>
              <Tip tip={testsTip(pr)} className="text-[0.875rem] font-semibold text-slate-500">
                {pr.done}/{pr.total ?? "?"} tests done{pr.running > 0 && ` · ${pr.running} running`}
              </Tip>
            </div>
            <ProgressBar value={pr.pct ?? 0} />
            {plan.runs.length > 0 && (
              <div className="mt-3 flex w-fit rounded-lg bg-slate-100 p-0.5" role="tablist" aria-label="Testing list">
                {(
                  [
                    ["items", `Test items (${plan.items.length})`],
                    ["runs", `Test runs (${plan.runs.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    role="tab"
                    aria-selected={list === id}
                    onClick={() => setList(id)}
                    className={`h-7 rounded-md px-2.5 text-[0.8125rem] font-semibold transition ${
                      list === id ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {list === "runs" && plan.runs.length ? (
              <ul className="mt-1 divide-y divide-slate-100">
                {runs.rows.map((r) => (
                  <RunRow key={r.id} r={r} />
                ))}
              </ul>
            ) : plan.items.length > 0 ? (
              <ul className="mt-1 divide-y divide-slate-100">
                {items.rows.map((i) => (
                  <ItemRow key={i.id} i={i} />
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[0.875rem] text-slate-500">Test item rows for this plan are not in the current export.</p>
            )}
            {shown.pages > 1 && <Pager {...shown} noun={list === "runs" ? "runs" : "tests"} />}
          </section>
        </div>
      </div>
    </div>
  );
}
