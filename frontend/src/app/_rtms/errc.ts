// ERRC (Eliminate · Reduce · Raise · Create): changes made to the test plans, one test item on one part each.
// A test is dropped (eliminate), added (create), or run on fewer / more samples or less / more often
// (reduce / raise). Actions come from LGEC/errc; suggestions from LGEC/errc/suggestions are proposed by the
// CDR trend rule and then accepted (they become an action) or rejected.
import { CATEGORY_IDS, ErrcSuggestionStatus, ERRC_SUGGESTION_STATUSES } from "./iosense.config";
import type { ErrcRow, ErrcSet, TestLogRow } from "./source";

export const ERRC_OPS = ["eliminate", "reduce", "raise", "create"] as const;

// ERRC changes belong to the MP (Master Plan) test plans, so they are shown only while the Plan Type
// filter is MP alone (not MP and FPA together).
export const mpOnly = (planType: string[]) => planType.length === 1 && planType[0] === "MP";
export type ErrcOp = (typeof ERRC_OPS)[number];

export const OP_INFO: Record<ErrcOp, { label: string; tip: string }> = {
  eliminate: { label: "Eliminate", tip: "Test dropped from the plan" },
  reduce: { label: "Reduce", tip: "Fewer samples or a lower test frequency" },
  raise: { label: "Raise", tip: "More samples or a higher test frequency" },
  create: { label: "Create", tip: "New test added to the plan" },
};

export const SUGGESTION_INFO: Record<ErrcSuggestionStatus, { label: string; tip: string }> = {
  open: { label: "Open", tip: "Suggested by the CDR rule, waiting for a decision" },
  accepted: { label: "Accepted", tip: "Suggestion accepted; it is now an ERRC action" },
  rejected: { label: "Rejected", tip: "Suggestion turned down" },
};

export interface ErrcEntry {
  id: string;
  category: string; // product line, as on the rest of the dashboard
  year: number | null;
  partName: string;
  partNumber: string;
  supplier: string;
  op: ErrcOp | null;
  opText: string; // the server's word, for an operation this page does not know
  testName: string;
  change: string; // "updation": what changes, in the author's words
  remark: string;
  symptom: string;
  description: string;
  existingQty: number | null; // samples before the change
  sampleQty: number | null; // samples after it
  testMethod: string;
  judgement: string;
  frequency: string; // "" when none is set
  source: "direct" | "suggestion";
  status: ErrcSuggestionStatus | null;
  trend: { month: string; yoy: number | null; m1: number | null; up: boolean | null; reason: string } | null;
  appliedTo: { planId: string; mpId: string; itemIds: string[] }[];
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ErrcData {
  fetchedAt: Date;
  categories: string[]; // product lines the data was fetched for
  actions: ErrcEntry[];
  suggestions: ErrcEntry[];
  warnings: string[];
}

// "AC - Air Conditioner", "WashingMachine", "W/P - Water Purifier" … → the dashboard's product line names.
// Dummy categories ("Testing Category 2") map to null.
const LINES: [RegExp, string][] = [
  [/aircondition/, "Air Conditioner"],
  [/refrigerator/, "Refrigerator"],
  [/washingmachine/, "Washing Machine"],
  [/microwave/, "Microwave"],
  [/waterpurifier/, "Water Purifier"],
  [/ceilingfan/, "Ceiling Fan"],
];
export function productLineOf(label: string | undefined | null): string | null {
  const key = (label ?? "").toLowerCase().replace(/[^a-z]/g, "");
  return LINES.find(([re]) => re.test(key))?.[1] ?? null;
}

// Category id → product line: the configured ids plus any id a test run log carries.
export function categoryIdMap(logs: TestLogRow[]): Record<string, string> {
  const map: Record<string, string> = { ...CATEGORY_IDS };
  for (const l of logs) {
    const line = productLineOf(l.productCategory);
    if (l.categoryId && line && !map[l.categoryId]) map[l.categoryId] = line;
  }
  return map;
}

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const mon = (m: string) => {
  const i = MONTHS.indexOf(m.trim().toLowerCase());
  return i < 0 ? m : MONTHS[i].charAt(0).toUpperCase() + MONTHS[i].slice(1, 3);
};

function frequencyText(f: NonNullable<ErrcRow["actionDetails"]>["frequency"]): string {
  if (!f) return "";
  const every = Number(f.everyMonths);
  if (f.type === "interval" && every > 0) {
    const from = f.startMonth ? `, from ${mon(f.startMonth)}` : "";
    return (every === 1 ? "Monthly" : every === 12 ? "Yearly" : `Every ${every} months`) + from;
  }
  const months = (f.months ?? []).map(String).filter(Boolean);
  if (months.length === 12) return "Every month";
  return months.map(mon).join(", ");
}

const text = (v: unknown) => (v === null || v === undefined ? "" : String(v).replace(/\s+/g, " ").trim());
const count = (v: unknown) => {
  const n = Number(v);
  return v === null || v === undefined || v === "" || !Number.isFinite(n) ? null : n;
};
const date = (v: unknown) => {
  const d = new Date(String(v ?? ""));
  return isNaN(d.getTime()) ? null : d;
};

function toEntry(r: ErrcRow, categories: Record<string, string>): ErrcEntry {
  const op = text(r.operation).toLowerCase();
  const d = r.actionDetails ?? {};
  const c = r.config;
  const status = text(r.status).toLowerCase();
  return {
    id: r._id,
    category: (r.categoryId && categories[r.categoryId]) || productLineOf(c?.obu) || "Other",
    year: count(r.year),
    partName: text(r.partName),
    partNumber: text(r.partNumber),
    supplier: text(r.supplierName),
    op: (ERRC_OPS as readonly string[]).includes(op) ? (op as ErrcOp) : null,
    opText: text(r.operation),
    testName: text(r.testName) || text(d.testItem),
    change: text(r.updation),
    remark: text(r.remark),
    symptom: text(r.symptom),
    description: text(r.description),
    existingQty: count(r.existingQty),
    sampleQty: count(d.sampleQuantity),
    testMethod: text(d.testMethod).replace(/^[.\s]+/, ""),
    judgement: text(d.judgementCriteria),
    frequency: frequencyText(d.frequency),
    source: text(r.source).toLowerCase() === "suggestion" ? "suggestion" : "direct",
    status: (ERRC_SUGGESTION_STATUSES as readonly string[]).includes(status) ? (status as ErrcSuggestionStatus) : null,
    trend: c
      ? { month: text(c.month), yoy: count(c.yoy), m1: count(c.m1), up: typeof c.trend_up === "boolean" ? c.trend_up : null, reason: text(c.rule_reason) }
      : null,
    appliedTo: (r.appliedTo ?? [])
      .map((a) => ({ planId: text(a.planId), mpId: text(a.mpId), itemIds: (a.itemIds ?? []).map(text).filter(Boolean) }))
      .filter((a) => a.planId || a.mpId),
    createdAt: date(r.createdAt),
    updatedAt: date(r.updatedAt),
  };
}

const newestFirst = (a: ErrcEntry, b: ErrcEntry) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);

export function buildErrc(set: ErrcSet | null, logs: TestLogRow[]): ErrcData {
  if (!set) return { fetchedAt: new Date(0), categories: [], actions: [], suggestions: [], warnings: [] };
  const ids = categoryIdMap(logs);
  return {
    fetchedAt: set.fetchedAt,
    categories: [...new Set(set.categoryIds.map((id) => ids[id]).filter(Boolean))],
    actions: set.actions.map((r) => toEntry(r, ids)).sort(newestFirst),
    suggestions: set.suggestions.map((r) => toEntry(r, ids)).sort(newestFirst),
    warnings: set.warnings,
  };
}

// Samples before → after: "2 → 10", "2 → 0" (eliminated), "0 → 3" (new test)
export function samplesText(e: ErrcEntry): string {
  const before = e.op === "create" ? (e.existingQty ?? 0) : e.existingQty;
  const after = e.op === "eliminate" ? 0 : e.sampleQty;
  if (before === null && after === null) return "";
  return `${before ?? "—"} → ${after ?? "—"}`;
}

// CDR year-on-year change as a signed percentage ("+4%")
export function pct(v: number | null): string {
  if (v === null) return "—";
  const p = Math.round(v * 1000) / 10;
  return `${p > 0 ? "+" : ""}${p}%`;
}
