// ──────────────────────────────────────────────────────────────────────────
// RTMS 3.0 — Test Plan & Result Report tracking
// Turns IOsense table rows (Test_Plan, approvals, items, result reports,
// result uploads) into one lifecycle record per test plan.
// Device and sensor ids come from iosense.config.ts.
// ──────────────────────────────────────────────────────────────────────────
import type { TableRow, TableSet } from "./source";
import { DEVICES, TEST_LOG_DEVICES } from "./iosense.config";

const TP = DEVICES.testPlan.sensors;
const TI = DEVICES.testItem.sensors;
const RP = DEVICES.resultPlan.sensors;
const RU = DEVICES.resultUpload.sensors;

export const DAY_MS = 86400000;
// Placeholder until the lab sets a sign-off target.
export const WAIT_TARGET_DAYS = 7;

// Sign-offs still pending from before this date are old records nobody will action, so they are left
// out of every figure, filter and list: a test plan in plan sign-off submitted earlier, or a result
// report in report sign-off requested earlier (undated ones too). Plans that moved on stay.
export const IGNORE_APPROVALS_BEFORE = new Date(2026, 11, 1); // 1 Dec 2026, local time

export const PHASES = ["Plan Under Approval", "Testing", "Report Under Approval", "Completed", "Rejected"] as const;
export type Phase = (typeof PHASES)[number];

export type StepState = "approved" | "current" | "pending" | "rejected";

export interface Step {
  stage: string;
  approvers: string[]; // names configured for the stage
  state: StepState;
  approvedBy?: string; // email from the approval (or, on a rejected step, the rejection) record
  remarks?: string;
  at?: Date;
}

export interface TestRun {
  id: string;
  planId: string;
  itemId: string;
  testName: string;
  inspector: string;
  start: Date | null;
  end: Date | null;
  status: string; // what the dashboard shows (see runStatus)
  loggedStatus: string; // status field as stored on the log record
  running: boolean;
  samplesTested: string;
  samplesDestroyed: number | null;
  plannedHours: number | null;
  overPlan: boolean; // ran (or has been running) longer than its planned duration
  deviceId: string; // Non_Chamber_Tests or a chamber device
  deviceName: string; // "Chamber 1", "Non-chamber", …
  dueAt: Date | null; // planned end while the run is in progress
}

export interface TestItem {
  id: string;
  planId: string;
  name: string;
  method: string;
  standard: string;
  sampleQty: string;
  runs: TestRun[];
  result?: { submittedBy: string; submissionId: string; remarks: string[]; overall: string; images: string[] };
}

export interface ResultReport {
  id: string;
  planId: string;
  link: string;
  requestedBy: string;
  requestedAt: Date | null;
  state: "pending" | "completed" | "rejected";
  currentStage: string | null;
  steps: Step[];
  waitingSince: Date | null;
}

export interface TestPlan {
  id: string;
  name: string;
  category: string;
  planType: PlanType | null; // MP or FPA test plan; null when neither the data nor the ID says
  partName: string;
  partNumber: string;
  supplier: string;
  changePoint: string;
  requester: string;
  uploadedBy: string;
  uploadedAt: Date | null;
  submittedAt: Date | null; // uploadedAt, or the report request when the plan row is not in the data
  fileLink: string;
  noOfTests: number | null;
  noOfSamples: number | null;
  statusText: string;
  phase: Phase;
  stage: string | null; // stage holding the plan right now (plan or report sign-off)
  planSteps: Step[];
  report: ResultReport | null;
  items: TestItem[];
  runs: TestRun[];
  resultsUploaded: number;
  waitingSince: Date | null;
  waitingDays: number | null; // only while waiting on a sign-off or in testing
  // Rejected plans: what was rejected (the test plan or its result report), at which stage, and the
  // approver's remarks from the REJECTED approval record ("" when none was entered).
  rejection: { kind: "Test plan" | "Result report"; stage: string | null; reason: string; by: string; at: Date | null } | null;
  planRowMissing: boolean;
}

export interface Dataset {
  asOf: Date;
  source: "snapshot" | "live";
  plans: TestPlan[];
  // Stage names configured for a sign-off chain or seen on an approval record. A plan whose
  // label is outside this set (a part name typed into the stage field, …) is "unrecognised".
  knownStages: { plan: string[]; report: string[] };
  // Open items whose sign-off history is absent from the data, so their stage may be stale.
  missingHistory: { plans: number; reports: number };
  ignoredApprovals: number; // pending sign-offs dropped by IGNORE_APPROVALS_BEFORE
  runs: TestRun[]; // every test run from Non_Chamber_Tests and the chambers, newest first
  warnings: string[]; // devices whose data could not be loaded
  orphanReports: string[]; // live only: plan ids of result reports with no Test_Plan row (not counted)
}

// ── helpers ─────────────────────────────────────────────────────────────────
function str(v: unknown): string {
  if (v === null || v === undefined) return "";
  const s = String(v).trim();
  return s === "N/A" || s === "None" || s === "null" || s === ":" || s === "NO_NEXT_STAGE" ? "" : s;
}
function num(v: unknown): number | null {
  const n = Number(str(v));
  return str(v) && Number.isFinite(n) ? n : null;
}
function epoch(v: unknown): Date | null {
  const n = num(v);
  return n && n > 1e11 ? new Date(n) : null;
}
function created(r: TableRow): Date | null {
  const t = r.createdAt ? Date.parse(r.createdAt) : NaN;
  return Number.isFinite(t) ? new Date(t) : null;
}
function obj(v: unknown): Record<string, { name?: string; email?: string }[]> | null {
  if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, { name?: string; email?: string }[]>;
  const s = str(v);
  if (!s.startsWith("{")) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
const same = (a: string, b: string | null) => !!b && a.toLowerCase().replace(/\s+/g, " ") === b.toLowerCase().replace(/\s+/g, " ");
const latest = (ds: (Date | null)[]) => ds.reduce<Date | null>((m, d) => (d && (!m || d > m) ? d : m), null);
function list(v: unknown): string[] {
  if (Array.isArray(v)) return v.map(String);
  try {
    const x = JSON.parse(str(v) || "[]");
    return Array.isArray(x) ? x.map(String) : [];
  } catch {
    return [];
  }
}
const byPlan = <T extends { planId: string }>(xs: T[]) => {
  const m = new Map<string, T[]>();
  xs.forEach((x) => m.set(x.planId, [...(m.get(x.planId) ?? []), x]));
  return m;
};

const CATEGORY_CODES: Record<string, string> = {
  ACAIRCONDITIONER: "Air Conditioner",
  REFREFRIGERATOR: "Refrigerator",
  WASHINGMACHINE: "Washing Machine",
  MWOMICROWAVE: "Microwave",
  WPWATERPURIFIER: "Water Purifier",
};
const SHORT: Record<string, string> = {
  "Air Conditioner": "RAC",
  Refrigerator: "REF",
  "Washing Machine": "WM",
  Microwave: "MWO",
  "Water Purifier": "WP",
  "Ceiling Fan": "CF",
};
// RAC, REF, WM … (the codes the charts use)
export const shortCategory = (c: string) => SHORT[c] ?? c;

// Every product line LG tests. One with no plans in the data still appears as an empty category (see RtmsApp).
export const PRODUCT_CATEGORIES = [...Object.values(CATEGORY_CODES), "Ceiling Fan"];

const categoryCode = (planId: string) => planId.match(/^LG_(?:REL|MP)_([A-Z0-9]+)_\d+$/)?.[1];

// Test plan types. IOsense has a Plan Type column (Test_Plan D25) but it is empty or "N/A" in the data so far,
// so the plan ID decides when it is blank: LG_MP_… are MP plans, LG_REL_… are FPA plans (all named "FPA Test Plan").
export const PLAN_TYPES = ["MP", "FPA"] as const;
export type PlanType = (typeof PLAN_TYPES)[number];

export function planTypeOf(planId: string, typeField: string, name: string): PlanType | null {
  const fromText = (t: string): PlanType | null =>
    /\bMP\b|mass\s*prod/i.test(t) ? "MP" : /\bFPA\b|first\s*part/i.test(t) ? "FPA" : null;
  return (
    fromText(typeField) ??
    (/^LG_MP_/.test(planId) ? "MP" : /^LG_REL_/.test(planId) ? "FPA" : null) ??
    fromText(name)
  );
}

export function categoryOf(planId: string): string {
  const code = categoryCode(planId);
  if (!code) return "Other";
  // No export has a Ceiling Fan plan yet, so match the product-name part of the code instead of guessing its prefix.
  if (code.endsWith("CEILINGFAN")) return "Ceiling Fan";
  return CATEGORY_CODES[code] ?? code.charAt(0) + code.slice(1).toLowerCase();
}

// Test categories hold dummy data under changing names (TESTINGCATEGORY2, CATEGORYTEST, TESTING20…), so any code
// containing TEST is dropped when the dataset is built and never reaches a figure, filter or list. No product code has it.
const isHiddenPlan = (planId: string) => (categoryCode(planId) ?? "").includes("TEST");

interface Approval {
  planId: string;
  stage: string;
  status: string;
  remarks: string;
  email: string;
  at: Date | null;
}
// Test_Plan_Approval and Result_Plan_Approval share one layout; the key is a plan or result id.
const toApproval =
  (key: string, s: { stage: string; remarks: string; status: string; approverEmail: string }) =>
  (r: TableRow): Approval => ({
    planId: str(r.data[key]),
    stage: str(r.data[s.stage]),
    remarks: str(r.data[s.remarks]),
    status: str(r.data[s.status]).toUpperCase(),
    email: str(r.data[s.approverEmail]),
    at: created(r),
  });

const latestFirst = (a: Approval, b: Approval) => (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0);
const isRejection = (a: Approval) => /REJECT/.test(a.status);

const approvedAt = (approvals: Approval[], stage: string) =>
  approvals.some((a) => same(stage, a.stage) && a.status === "APPROVED");

// The status label keeps naming the last stage that acted, even after it approved
// (e.g. "Under Approval : HOD" with an HOD approval on record). Step past approved
// stages; when none are left the sign-off chain is complete.
function resolveStage(order: string[], approvals: Approval[], label: string | null) {
  if (label && !approvedAt(approvals, label)) return { current: label, passed: false };
  const from = label ? order.findIndex((s) => same(s, label)) : -1;
  if (label && from < 0) return { current: label, passed: false };
  const next = order.slice(from + 1).find((s) => !approvedAt(approvals, s));
  return next ? { current: next, passed: false } : { current: null, passed: order.length > 0 };
}

function buildSteps(
  config: Record<string, { name?: string }[]> | null,
  approvals: Approval[],
  current: string | null,
  outcome: "pending" | "passed" | "rejected"
): Step[] {
  const order = config ? Object.keys(config) : [];
  for (const a of approvals) if (a.stage && !order.some((s) => same(s, a.stage))) order.push(a.stage);
  if (current && !order.some((s) => same(s, current))) order.push(current);
  return order.map((stage) => {
    const rejectedHere = outcome === "rejected" && same(stage, current);
    // a rejected step carries the rejection record, so its remarks are the reason given
    const rec = approvals
      .filter((a) => same(stage, a.stage) && (rejectedHere ? isRejection(a) : a.status === "APPROVED"))
      .sort(latestFirst)[0];
    const base = {
      stage,
      approvers: (config?.[stage] ?? []).map((p) => (p.name ?? "").replace(/\s+/g, " ").trim()).filter(Boolean),
      approvedBy: rec?.email,
      remarks: rec?.remarks || undefined,
      at: rec?.at ?? undefined,
    };
    if (outcome === "passed") return { ...base, state: "approved" as const };
    if (same(stage, current)) return { ...base, state: outcome === "rejected" ? ("rejected" as const) : ("current" as const) };
    return { ...base, state: rec ? ("approved" as const) : ("pending" as const) };
  });
}

// A run's stored status is not kept up to date: records ended hours ago still say "Not Started",
// while an "In Progress" run carries its planned end as endDateTime. IOsense itself shows such
// a past "Not Started" run as Completed, so read it the same way:
//   results uploaded for the item → Completed; explicit Completed/aborted → as stored;
//   "Not Started" (or blank) → by its times; "In Progress" → in progress, late once past its end,
//   and "Not closed" once its planned end is more than STALE_AFTER_HOURS old (never ended in IOsense).
export const STALE_AFTER_HOURS = 24;

export function runStatus(logged: string, start: Date | null, end: Date | null, asOf: Date, resultUploaded: boolean) {
  const closed = /complete|done|finished|abort|cancel/i.test(logged);
  let status: string;
  if (closed) status = logged;
  else if (resultUploaded) status = "Completed";
  else if (/progress|running|started/i.test(logged) && !/not\s*started/i.test(logged))
    status = end && asOf.getTime() - end.getTime() > STALE_AFTER_HOURS * 3600000 ? "Not closed" : "In Progress";
  else if (start && start > asOf) status = "Not Started";
  else if (end && end <= asOf) status = "Completed";
  else if (start) status = "In Progress";
  else status = logged || "Not Started";
  const running = status === "In Progress";
  return { status, running, loggedStatus: logged };
}

// ── adapter: IOsense tables → lifecycle records ─────────────────────────────
export function buildDataset(set: TableSet): Dataset {
  const { tables, asOf } = set;
  const TPA = DEVICES.testPlanApproval;
  const RPA = DEVICES.resultPlanApproval;
  const planApprovals = byPlan(tables[TPA.devID].map(toApproval(TPA.sensors.planId, TPA.sensors)));
  const reportApprovals = new Map<string, Approval[]>();
  tables[RPA.devID].map(toApproval(RPA.sensors.resultId, RPA.sensors)).forEach((a) =>
    reportApprovals.set(a.planId, [...(reportApprovals.get(a.planId) ?? []), a])
  );

  const resultItemIds = new Set(tables[DEVICES.resultUpload.devID].map((r) => str(r.data[RU.itemId])).filter(Boolean));
  const runs = byPlan(
    set.logs.map((l): TestRun => {
      const start = l.startDateTime ? new Date(l.startDateTime) : null;
      const end = l.endDateTime ? new Date(l.endDateTime) : null;
      const { status, running, loggedStatus } = runStatus(str(l.status), start, end, asOf, resultItemIds.has(str(l.itemId)));
      const plannedHours = num(l.plannedDuration);
      const ranHours = start ? ((running ? asOf : end ?? asOf).getTime() - start.getTime()) / 3600000 : null;
      const deviceId = str(l.devID) || DEVICES.nonChamberTests.devID;
      return {
        id: l._id,
        planId: str(l.planId),
        itemId: str(l.itemId),
        testName: str(l.testName).replace(/\s+/g, " "),
        inspector: str(l.inspector),
        start,
        end,
        status,
        loggedStatus,
        running,
        samplesTested: str(l.sampleQuantityTested),
        samplesDestroyed: num(l.sampleQuantityDestroyed),
        plannedHours: plannedHours && plannedHours > 0 ? plannedHours : null,
        overPlan:
          (!!plannedHours && plannedHours > 0 && ranHours !== null && ranHours > plannedHours) ||
          (running && !!end && end < asOf),
        deviceId,
        deviceName: TEST_LOG_DEVICES.find((d) => d.devID === deviceId)?.name ?? deviceId,
        dueAt: running ? end : null,
      };
    })
  );

  const uploads = new Map<string, TableRow>();
  tables[DEVICES.resultUpload.devID].forEach((r) => uploads.set(str(r.data[RU.itemId]), r));
  const toResult = (up: TableRow): NonNullable<TestItem["result"]> => ({
    submittedBy: str(up.data[RU.submittedBy]),
    submissionId: str(up.data[RU.submissionId]),
    remarks: RU.remarks.flatMap((k) => list(up.data[k])),
    images: RU.images.flatMap((k) => list(up.data[k])),
    overall: str(up.data[RU.overallRemarks]),
  });

  const itemRows = tables[DEVICES.testItem.devID];
  const itemIds = new Set(itemRows.map((r) => str(r.data[TI.id])));
  const runsFor = (planId: string, itemId: string) => (runs.get(planId) ?? []).filter((x) => x.itemId === itemId);
  const items = byPlan([
    ...itemRows.map((r): TestItem => {
      const id = str(r.data[TI.id]);
      const planId = str(r.data[TI.planId]);
      const up = uploads.get(id);
      return {
        id,
        planId,
        name: str(r.data[TI.name]),
        method: str(r.data[TI.method]),
        standard: str(r.data[TI.standard]),
        sampleQty: str(r.data[TI.sampleQty]),
        runs: runsFor(planId, id),
        result: up ? toResult(up) : undefined,
      };
    }),
    // A result upload names its test item, so the item is known even when its Test_Item row is not.
    ...[...uploads.entries()]
      .filter(([id]) => id && !itemIds.has(id))
      .map(([id, up]): TestItem => {
        const planId = str(up.data[RU.planId]);
        return {
          id,
          planId,
          name: str(up.data[RU.itemName]),
          method: str(up.data[RU.method]),
          standard: str(up.data[RU.standard]),
          sampleQty: str(up.data[RU.sampleQty]),
          runs: runsFor(planId, id),
          result: toResult(up),
        };
      }),
  ]);

  const reports = new Map<string, ResultReport>();
  for (const r of tables[DEVICES.resultPlan.devID]) {
    const id = str(r.data[RP.id]);
    const planId = str(r.data[RP.planId]);
    const statusText = str(r.data[RP.status]);
    const approvals = reportApprovals.get(id) ?? [];
    const config = obj(r.data[RP.approversJson]);
    let state: ResultReport["state"] = /reject/i.test(statusText) ? "rejected" : /approved|complete|closed/i.test(statusText) ? "completed" : "pending";
    let currentStage = state === "completed" ? null : str(r.data[RP.stage]) || null;
    if (state === "pending") {
      const res = resolveStage(config ? Object.keys(config) : [], approvals, currentStage);
      currentStage = res.current;
      if (res.passed) state = "completed";
    }
    const report: ResultReport = {
      id,
      planId,
      link: str(r.data[RP.reportLink]),
      requestedBy: str(r.data[RP.requestedBy]),
      requestedAt: epoch(r.data[RP.requestedTime]),
      state,
      currentStage,
      steps: buildSteps(config, approvals, currentStage, state === "completed" ? "passed" : state === "rejected" ? "rejected" : "pending"),
      waitingSince: latest([epoch(r.data[RP.requestedTime]), ...approvals.map((a) => a.at)]),
    };
    const prev = reports.get(planId);
    if (!prev || (report.requestedAt?.getTime() ?? 0) >= (prev.requestedAt?.getTime() ?? 0)) reports.set(planId, report);
  }

  const planRows = new Map<string, TableRow>();
  tables[DEVICES.testPlan.devID].forEach((r) => planRows.set(str(r.data[TP.id]), r));
  const reportRows = new Map<string, TableRow>();
  tables[DEVICES.resultPlan.devID].forEach((r) => reportRows.set(str(r.data[RP.planId]), r));
  // Live Test_Plan is complete, so a report whose plan row is missing points at a plan that no longer
  // exists (deleted in IOsense); count those reports instead of the plans. A snapshot export is partial,
  // so there the report stands in for its plan.
  const orphanReports =
    set.source === "live" ? [...reports.keys()].filter((id) => id && !planRows.has(id) && !isHiddenPlan(id)) : [];
  const ids = new Set(
    [...planRows.keys(), ...(set.source === "live" ? [] : [...reports.keys()])].filter((id) => id && !isHiddenPlan(id))
  );

  const plans: TestPlan[] = [];
  for (const id of ids) {
    const row = planRows.get(id)?.data;
    const rrow = reportRows.get(id)?.data;
    const report = reports.get(id) ?? null;
    const approvals = planApprovals.get(id) ?? [];
    const statusText = str(row?.[TP.status]);
    const config = obj(row?.[TP.stagesJson]);
    const stageLabel = str(row?.[TP.planStage]) || statusText.split(":")[1]?.trim() || null;

    let phase: Phase;
    let planCurrent: string | null = null;
    if (/reject/i.test(statusText)) {
      phase = "Rejected";
      planCurrent = stageLabel;
    } else if (report) phase = report.state === "completed" ? "Completed" : report.state === "rejected" ? "Rejected" : "Report Under Approval";
    else if (/result report under approval/i.test(statusText)) phase = "Report Under Approval";
    else if (/complete|closed|final report/i.test(statusText)) phase = "Completed";
    else if (/approved|testing|in progress|upload/i.test(statusText) && !/under approval/i.test(statusText)) phase = "Testing";
    else {
      const res = resolveStage(config ? Object.keys(config) : [], approvals, stageLabel);
      phase = res.passed ? "Testing" : "Plan Under Approval";
      planCurrent = res.current;
    }

    const planOutcome = phase === "Plan Under Approval" ? "pending" : phase === "Rejected" ? "rejected" : "passed";
    const planSteps = row ? buildSteps(config, approvals, planCurrent, planOutcome) : [];

    const uploadedAt = epoch(row?.[TP.uploadedDate]);
    let waitingSince: Date | null = null;
    if (phase === "Plan Under Approval") waitingSince = latest([uploadedAt, ...approvals.map((a) => a.at)]);
    else if (phase === "Testing") waitingSince = latest([uploadedAt, ...approvals.map((a) => a.at)]);
    else if (phase === "Report Under Approval") waitingSince = report?.waitingSince ?? null;

    const planItems = items.get(id) ?? [];
    const name = str(row?.[TP.name]) || str(rrow?.[RP.planName]) || id;
    plans.push({
      id,
      name,
      category: categoryOf(id),
      planType: planTypeOf(id, str(row?.[TP.planType]), name),
      partName: str(row?.[TP.partName]) || str(rrow?.[RP.partName]),
      partNumber: str(row?.[TP.partNumber]) || str(rrow?.[RP.partNumber]),
      supplier: str(row?.[TP.supplier]) || str(rrow?.[RP.supplier]),
      changePoint: str(row?.[TP.changePoint]),
      requester: str(row?.[TP.requester]) || str(rrow?.[RP.requesterEmail]),
      uploadedBy: str(row?.[TP.uploadedBy]),
      uploadedAt,
      submittedAt: uploadedAt ?? report?.requestedAt ?? null,
      fileLink: str(row?.[TP.fileLink]),
      noOfTests: num(row?.[TP.noOfTests]),
      noOfSamples: num(row?.[TP.noOfSamples]),
      statusText,
      phase,
      stage:
        phase === "Report Under Approval" || (phase === "Rejected" && report?.state === "rejected")
          ? report?.currentStage ?? stageLabel
          : phase === "Plan Under Approval" || phase === "Rejected"
          ? planCurrent
          : null,
      planSteps,
      report,
      items: planItems,
      runs: (runs.get(id) ?? []).sort((a, b) => (b.start?.getTime() ?? 0) - (a.start?.getTime() ?? 0)),
      resultsUploaded: planItems.filter((i) => i.result).length,
      waitingSince,
      waitingDays: waitingSince ? Math.max(0, Math.floor((asOf.getTime() - waitingSince.getTime()) / DAY_MS)) : null,
      rejection:
        phase !== "Rejected"
          ? null
          : report?.state === "rejected"
          ? (() => {
              // the report's rejected step already carries its rejection record
              const step = report.steps.find((s) => s.state === "rejected");
              return {
                kind: "Result report" as const,
                stage: report.currentStage ?? step?.stage ?? null,
                reason: step?.remarks ?? "",
                by: step?.approvedBy ?? "",
                at: step?.at ?? null,
              };
            })()
          : (() => {
              const rec = approvals.filter(isRejection).sort(latestFirst)[0];
              return { kind: "Test plan" as const, stage: planCurrent ?? rec?.stage ?? null, reason: rec?.remarks ?? "", by: rec?.email ?? "", at: rec?.at ?? null };
            })(),
      planRowMissing: !row,
    });
  }

  plans.sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0));

  const pendingSince = (p: TestPlan) =>
    p.phase === "Plan Under Approval" ? p.submittedAt : p.phase === "Report Under Approval" ? p.report?.requestedAt ?? p.submittedAt : undefined;
  const stale = (p: TestPlan) => {
    const since = pendingSince(p);
    return since !== undefined && (!since || since < IGNORE_APPROVALS_BEFORE);
  };
  const ignoredApprovals = plans.filter(stale).length;
  for (let i = plans.length - 1; i >= 0; i--) if (stale(plans[i])) plans.splice(i, 1);

  // One spelling per stage: "QA LAB", "QA Lab" and "qa  lab" all become the most common form.
  const configKeys = (rows: TableRow[], key: string) => rows.flatMap((r) => Object.keys(obj(r.data[key]) ?? {}));
  const planKnown = [...configKeys(tables[DEVICES.testPlan.devID], TP.stagesJson), ...[...planApprovals.values()].flat().map((a) => a.stage)];
  const reportKnown = [...configKeys(tables[DEVICES.resultPlan.devID], RP.approversJson), ...[...reportApprovals.values()].flat().map((a) => a.stage)];
  const canon = stageCanon([
    ...planKnown,
    ...reportKnown,
    ...plans.flatMap((p) => [p.stage, ...p.planSteps.map((s) => s.stage), ...(p.report?.steps.map((s) => s.stage) ?? [])]),
  ]);
  for (const p of plans) {
    p.stage = canon(p.stage);
    p.planSteps.forEach((s) => (s.stage = canon(s.stage) ?? s.stage));
    if (p.report) {
      p.report.currentStage = canon(p.report.currentStage);
      p.report.steps.forEach((s) => (s.stage = canon(s.stage) ?? s.stage));
    }
  }
  const knownStages = {
    plan: uniq(planKnown.map(canon)),
    report: uniq(reportKnown.map(canon)),
  };

  const missingHistory = {
    plans: plans.filter((p) => p.phase === "Plan Under Approval" && !planApprovals.has(p.id) && p.planSteps[0]?.state !== "current").length,
    reports: plans.filter((p) => p.phase === "Report Under Approval" && p.report && !reportApprovals.has(p.report.id)).length,
  };
  const allRuns = [...runs.values()].flat().filter((r) => !isHiddenPlan(r.planId)).sort((a, b) => (b.start?.getTime() ?? 0) - (a.start?.getTime() ?? 0));
  return { asOf, source: set.source, plans, knownStages, missingHistory, ignoredApprovals, runs: allRuns, warnings: set.warnings, orphanReports };
}

const stageKey = (s: string) => s.replace(/_/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
const uniq = (xs: (string | null)[]) => Array.from(new Set(xs.filter((x): x is string => !!x)));

// Returns a mapper from any spelling of a stage to its most frequent spelling.
function stageCanon(labels: (string | null | undefined)[]) {
  const seen = new Map<string, Map<string, number>>();
  for (const raw of labels) {
    const l = raw ? raw.replace(/_/g, " ").replace(/\s+/g, " ").trim() : "";
    if (!l) continue;
    const k = stageKey(l);
    const forms = seen.get(k) ?? new Map<string, number>();
    forms.set(l, (forms.get(l) ?? 0) + 1);
    seen.set(k, forms);
  }
  const best = new Map<string, string>();
  seen.forEach((forms, k) => best.set(k, [...forms.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]));
  return (s: string | null | undefined) => (s ? best.get(stageKey(s)) ?? null : null);
}

// ── Filters ────────────────────────────────────────────────────────────────
export type RangePreset =
  | "all"
  | "today"
  | "yesterday"
  | "thisWeek"
  | "lastWeek"
  | "7d"
  | "thisMonth"
  | "lastMonth"
  | "30d"
  | "90d"
  | "12m"
  | "thisYear"
  | "lastYear"
  | "custom";
export interface DateRange {
  preset: RangePreset;
  from?: number; // epoch ms, custom only
  to?: number;
}
export const RANGE_PRESETS: { id: Exclude<RangePreset, "custom">; label: string }[] = [
  { id: "all", label: "All Time" },
  { id: "today", label: "Today" },
  { id: "yesterday", label: "Yesterday" },
  { id: "thisWeek", label: "This Week (Sun - Today)" },
  { id: "lastWeek", label: "Last Week (Sun - Sat)" },
  { id: "7d", label: "Last 7 Days" },
  { id: "thisMonth", label: "This Month" },
  { id: "lastMonth", label: "Last Month" },
  { id: "30d", label: "Last 30 Days" },
  { id: "90d", label: "Last 90 Days" },
  { id: "12m", label: "Last 12 Months" },
  { id: "thisYear", label: "This Year" },
  { id: "lastYear", label: "Last Calendar Year" },
];

const dayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const dayEnd = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999).getTime();
const shift = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);

// Presets are whole calendar days counted back from the data's as-of time, not the viewer's clock.
export function resolveRange(r: DateRange, asOf: Date): { from: number | null; to: number | null } {
  const y = asOf.getFullYear();
  const m = asOf.getMonth();
  const today = dayEnd(asOf);
  const sunday = shift(asOf, -asOf.getDay());
  switch (r.preset) {
    case "custom":
      return { from: r.from ?? null, to: r.to ?? null };
    case "today":
      return { from: dayStart(asOf), to: today };
    case "yesterday":
      return { from: dayStart(shift(asOf, -1)), to: dayEnd(shift(asOf, -1)) };
    case "thisWeek":
      return { from: dayStart(sunday), to: today };
    case "lastWeek":
      return { from: dayStart(shift(sunday, -7)), to: dayEnd(shift(sunday, -1)) };
    case "7d":
      return { from: dayStart(shift(asOf, -6)), to: today };
    case "thisMonth":
      return { from: new Date(y, m, 1).getTime(), to: today };
    case "lastMonth":
      return { from: new Date(y, m - 1, 1).getTime(), to: dayEnd(new Date(y, m, 0)) };
    case "30d":
      return { from: dayStart(shift(asOf, -29)), to: today };
    case "90d":
      return { from: dayStart(shift(asOf, -89)), to: today };
    case "12m":
      return { from: dayStart(new Date(y - 1, m, asOf.getDate() + 1)), to: today };
    case "thisYear":
      return { from: new Date(y, 0, 1).getTime(), to: today };
    case "lastYear":
      return { from: new Date(y - 1, 0, 1).getTime(), to: dayEnd(new Date(y - 1, 11, 31)) };
    default:
      return { from: null, to: null };
  }
}

export const UNRECOGNISED_STAGE = "__unrecognised__";

export interface Filters {
  // Each filter keeps every value picked; an empty list means "All".
  category: string[];
  planType: string[]; // PlanType values; both are picked by default
  supplier: string[];
  stage: string[]; // may include UNRECOGNISED_STAGE
  range: DateRange;
}

// The dashboard opens on this week (Sunday to the data date); Reset returns here.
// FPA test plans for this month unless the manager picks otherwise
export const DEFAULT_PLAN_TYPES: PlanType[] = ["FPA"];
export const DEFAULT_FILTERS: Filters = { category: [], planType: DEFAULT_PLAN_TYPES, supplier: [], stage: [], range: { preset: "thisMonth" } };

export function applyFilters(plans: TestPlan[], f: Filters, asOf: Date, known?: Set<string>): TestPlan[] {
  const { from, to } = resolveRange(f.range, asOf);
  return plans.filter((p) => {
    if (f.category.length && !f.category.includes(p.category)) return false;
    if (f.planType.length < PLAN_TYPES.length && !(p.planType && f.planType.includes(p.planType))) return false;
    if (f.supplier.length && !f.supplier.includes(p.supplier)) return false;
    const stageMatch = (s: string) => (s === UNRECOGNISED_STAGE ? !!p.stage && !!known && !known.has(p.stage) : p.stage === s);
    if (f.stage.length && !f.stage.some(stageMatch)) return false;
    if (from !== null || to !== null) {
      const t = p.submittedAt?.getTime();
      if (t === undefined) return false;
      if (from !== null && t < from) return false;
      if (to !== null && t > to) return false;
    }
    return true;
  });
}

export interface StageOption {
  value: string;
  label: string;
  count: number;
  group: string;
}

// Stage filter choices: recognised sign-off stages grouped by chain, with everything else folded into one entry.
export function stageOptions(plans: TestPlan[], knownStages: Dataset["knownStages"]): StageOption[] {
  const plan = new Set(knownStages.plan);
  const report = new Set(knownStages.report);
  const counts = new Map<string, number>();
  let unrecognised = 0;
  for (const p of plans) {
    if (!p.stage) continue;
    if (plan.has(p.stage) || report.has(p.stage)) counts.set(p.stage, (counts.get(p.stage) ?? 0) + 1);
    else unrecognised++;
  }
  const order = (g: string) => (g === "Test plan sign-off" ? 0 : 1);
  const out: StageOption[] = [...counts.entries()]
    .map(([s, count]) => ({ value: s, label: s, count, group: plan.has(s) ? "Test plan sign-off" : "Result report sign-off" }))
    .sort((a, b) => order(a.group) - order(b.group) || b.count - a.count || a.label.localeCompare(b.label));
  if (unrecognised) out.push({ value: UNRECOGNISED_STAGE, label: "Unrecognised stage label", count: unrecognised, group: "Data quality" });
  return out;
}

// Plan type choices: both types are always offered, with how many plans each holds.
export const planTypeOptions = (plans: TestPlan[]) =>
  PLAN_TYPES.map((t) => ({ value: t, label: t, count: plans.filter((p) => p.planType === t).length }));

export const knownStageSet = (k: Dataset["knownStages"]) => new Set([...k.plan, ...k.report]);

export const options = (plans: TestPlan[], pick: (p: TestPlan) => string | null) =>
  Array.from(new Set(plans.map(pick).filter((x): x is string => !!x))).sort((a, b) => a.localeCompare(b));

// Filter choices with how many plans each one holds.
export function countOptions(plans: TestPlan[], pick: (p: TestPlan) => string | null) {
  const n = new Map<string, number>();
  plans.forEach((p) => {
    const v = pick(p);
    if (v) n.set(v, (n.get(v) ?? 0) + 1);
  });
  return [...n.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([value, count]) => ({ value, label: value, count }));
}

// ── KPIs ────────────────────────────────────────────────────────────────────
export const isWaiting = (p: TestPlan) => p.phase === "Plan Under Approval" || p.phase === "Report Under Approval";
export const isOverdue = (p: TestPlan) => isWaiting(p) && (p.waitingDays ?? 0) > WAIT_TARGET_DAYS;

export interface Kpis {
  planApproval: number;
  testing: number;
  reportApproval: number;
  completed: number;
  rejected: number;
  overdue: number;
  submittedThisWeek: number;
  avgWaitDays: number;
}

export function computeKpis(plans: TestPlan[], asOf: Date): Kpis {
  const count = (ph: Phase) => plans.filter((p) => p.phase === ph).length;
  const waiting = plans.filter(isWaiting).filter((p) => p.waitingDays !== null);
  return {
    planApproval: count("Plan Under Approval"),
    testing: count("Testing"),
    reportApproval: count("Report Under Approval"),
    completed: count("Completed"),
    rejected: count("Rejected"),
    overdue: plans.filter(isOverdue).length,
    submittedThisWeek: plans.filter((p) => p.submittedAt && asOf.getTime() - p.submittedAt.getTime() <= 7 * DAY_MS).length,
    avgWaitDays: waiting.length ? Math.round((waiting.reduce((s, p) => s + (p.waitingDays ?? 0), 0) / waiting.length) * 10) / 10 : 0,
  };
}

// ── Chart & list selectors ──────────────────────────────────────────────────
// `alsoShow` adds categories that have no plans here, as all-zero rows after the others.
export function plansByCategory(plans: TestPlan[], alsoShow: string[] = []) {
  return [...new Set([...options(plans, (p) => p.category), ...alsoShow])].map((category) => {
    const inCat = plans.filter((p) => p.category === category);
    const row: Record<string, string | number> = {
      category,
      short: SHORT[category] ?? category,
      total: inCat.length,
      mp: inCat.filter((p) => p.planType === "MP").length,
      waiting: inCat.filter(isWaiting).length,
      overdue: inCat.filter(isOverdue).length,
    };
    PHASES.forEach((ph) => (row[ph] = inCat.filter((p) => p.phase === ph).length));
    return row as { category: string; short: string; total: number; mp: number; waiting: number; overdue: number } & Record<Phase, number>;
  });
}

export function waitingQueue(plans: TestPlan[]) {
  return plans.filter(isWaiting).sort((a, b) => (b.waitingDays ?? -1) - (a.waitingDays ?? -1));
}

export interface StageLoad {
  stage: string;
  kind: "Plan" | "Report";
  count: number;
  avgDays: number;
  approvers: string[];
}

export function stageLoad(plans: TestPlan[]): StageLoad[] {
  const out = new Map<string, StageLoad & { sum: number }>();
  for (const p of plans.filter(isWaiting)) {
    if (!p.stage) continue;
    const kind = p.phase === "Plan Under Approval" ? "Plan" : "Report";
    const key = `${kind}:${p.stage}`;
    const steps = kind === "Plan" ? p.planSteps : p.report?.steps ?? [];
    const approvers = steps.find((s) => same(s.stage, p.stage))?.approvers ?? [];
    const cur = out.get(key) ?? { stage: p.stage, kind, count: 0, avgDays: 0, sum: 0, approvers: [] };
    cur.count++;
    cur.sum += p.waitingDays ?? 0;
    cur.approvers = Array.from(new Set([...cur.approvers, ...approvers]));
    out.set(key, cur);
  }
  return [...out.values()]
    .map(({ sum, ...s }) => ({ ...s, avgDays: s.count ? Math.round((sum / s.count) * 10) / 10 : 0 }))
    .sort((a, b) => (a.kind === b.kind ? b.count - a.count : a.kind === "Plan" ? -1 : 1));
}

// Sign-off records per stage for the plans in view: approved there, waiting there now, rejected there.
// Stages are listed in chain order (where they usually sit in a plan's sign-off sequence).
export interface StageTally {
  stage: string;
  approved: number;
  pending: number;
  rejected: number;
}

export function stageTally(plans: TestPlan[], chain: "plan" | "report"): StageTally[] {
  const out = new Map<string, StageTally & { pos: number }>();
  for (const p of plans) {
    const steps = chain === "plan" ? p.planSteps : p.report?.steps ?? [];
    steps.forEach((s, i) => {
      if (s.state === "pending") return; // not reached yet
      const key = s.stage.trim().toLowerCase();
      const t = out.get(key) ?? { stage: s.stage.trim(), approved: 0, pending: 0, rejected: 0, pos: i };
      t.pos = Math.min(t.pos, i);
      if (s.state === "approved") t.approved++;
      else if (s.state === "current") t.pending++;
      else t.rejected++;
      out.set(key, t);
    });
  }
  return [...out.values()].sort((a, b) => a.pos - b.pos || a.stage.localeCompare(b.stage)).map(({ stage, approved, pending, rejected }) => ({ stage, approved, pending, rejected }));
}

// The sign-off records behind one cell of the stage table: a chain, optionally one stage (any stage for
// the Total row) and optionally one state (any reached state for a stage name). Matches stageTally.
export interface StepFilter {
  chain: "plan" | "report";
  stage: string | null;
  state: Exclude<StepState, "pending"> | null;
}

export function matchingSteps(p: TestPlan, f: StepFilter): Step[] {
  const steps = f.chain === "plan" ? p.planSteps : p.report?.steps ?? [];
  const key = f.stage?.trim().toLowerCase();
  return steps.filter((s) => s.state !== "pending" && (!key || s.stage.trim().toLowerCase() === key) && (!f.state || s.state === f.state));
}

// Plans in one week of the Weekly Intake chart for one of its lines (same rules as weeklyFlow).
export type FlowLine = "Plans submitted" | "Reports requested" | "Completed" | "Rejected";
export const FLOW_LINES: FlowLine[] = ["Plans submitted", "Reports requested", "Completed", "Rejected"];

export function inFlowWeek(p: TestPlan, line: FlowLine, from: number, to: number) {
  const inWeek = (d: Date | null | undefined) => !!d && d.getTime() > from && d.getTime() <= to;
  if (line === "Plans submitted") return inWeek(p.uploadedAt);
  if (line === "Reports requested") return inWeek(p.report?.requestedAt);
  if (line === "Completed") return p.phase === "Completed" && inWeek(p.report?.waitingSince);
  return p.phase === "Rejected" && inWeek(p.rejection?.at ?? p.submittedAt);
}

// Week-long buckets ending at the range end (or the data date): at least 4, at most 26.
function weekBuckets(plans: TestPlan[], asOf: Date, range?: { from: number | null; to: number | null }) {
  const end = range?.to ?? asOf.getTime();
  const first =
    range?.from ??
    Math.min(end, ...plans.flatMap((p) => [p.uploadedAt, p.report?.requestedAt]).filter((d): d is Date => !!d).map((d) => d.getTime()));
  const weeks = Math.min(26, Math.max(4, Math.ceil((end - first) / (7 * DAY_MS))));
  return Array.from({ length: weeks }, (_, i) => {
    const to = end - (weeks - 1 - i) * 7 * DAY_MS;
    return { from: to - 7 * DAY_MS, to, week: fmtDate(new Date(to - 6 * DAY_MS)) };
  });
}

// Weekly trend: plans submitted, result reports requested, plans completed and plans rejected.
// Completed counts on the report's last sign-off; rejected on the rejection record, or on the
// submission date when the export holds no rejection record.
export function weeklyFlow(plans: TestPlan[], asOf: Date, range?: { from: number | null; to: number | null }) {
  return weekBuckets(plans, asOf, range).map(({ from, to, week }) => ({
    week,
    from,
    to,
    ...(Object.fromEntries(FLOW_LINES.map((line) => [line, plans.filter((p) => inFlowWeek(p, line, from, to)).length])) as Record<FlowLine, number>),
  }));
}

export function fmtDate(d: Date | null | undefined) {
  return d ? d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" }) : "—";
}

export function fmtDateTime(d: Date | null | undefined) {
  return d
    ? d.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
    : "—";
}

export function fmtWait(days: number | null) {
  if (days === null) return "—";
  return days < 1 ? "< 1 d" : `${days} d`;
}

// Tests count as done when they have a completed run or an uploaded result.
export function progressOf(p: TestPlan) {
  const total = p.noOfTests ?? (p.items.length || null);
  const ran = new Set(p.runs.filter((r) => !r.running).map((r) => r.itemId)).size;
  const done = Math.max(p.resultsUploaded, ran);
  const running = new Set(p.runs.filter((r) => r.running).map((r) => r.itemId)).size;
  return { done, running, total, pct: total ? Math.min(100, Math.round((done / total) * 100)) : null };
}

export function fmtHours(h: number) {
  return h < 1 ? `${Math.max(1, Math.round(h * 60))} min` : h < 48 ? `${Math.round(h * 10) / 10} h` : `${Math.round(h / 24)} d`;
}

export function fmtDuration(start: Date | null, end: Date | null) {
  if (!start || !end) return "—";
  return fmtHours((end.getTime() - start.getTime()) / 3600000);
}
