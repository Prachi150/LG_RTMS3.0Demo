// ──────────────────────────────────────────────────────────────────────────
// RTMS 3.0 — Test Plan & Result Report Tracking — DEMO DATA
// Deterministic mock dataset (no backend). Mirrors the ChamberLog / approval
// shape described in the project context so it can later be swapped for the
// IOsense SDK without changing the UI layer.
// ──────────────────────────────────────────────────────────────────────────

export const TODAY = new Date("2026-06-24T00:00:00");

export const CATEGORIES = [
  "Display",
  "Audio",
  "Power",
  "Connectivity",
  "MWO",
  "Air Conditioning",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const PURPOSES = ["Reliability", "MP", "Environmental"] as const;
export type Purpose = (typeof PURPOSES)[number];

// Lifecycle phases of a test
export type Phase = "Plan Approval" | "Running" | "Report Approval" | "Completed";

// Approval sign-off stages
export const PLAN_STAGES = ["QA", "QA LAB", "TL LAB"] as const;
export const REPORT_STAGES = ["Final Test", "Final Lab"] as const;
export type ApprovalStage =
  | (typeof PLAN_STAGES)[number]
  | (typeof REPORT_STAGES)[number]
  | null;

export interface ChamberLog {
  id: string;
  category: Category;
  model: string;
  purpose: Purpose;
  inspector: string;
  chamber: string;
  startDate: Date;
  plannedEnd: Date;
  progress: number; // 0..100
  phase: Phase;
  approvalStage: ApprovalStage;
  approvalAgeHrs: number; // how long it has waited at current sign-off
  overrunDays: number; // >0 if running past plannedEnd
}

const MODELS: Record<Category, string[]> = {
  Display: ["OLED55C4PSA", "OLED65G4", "LED43UR75", "QNED75A"],
  Audio: ["SP11RA", "SK10Y", "XBOOM-XL7", "SN10YG"],
  Power: ["INV-3000X", "PM-450", "PWR-MOD-12", "INV-X9"],
  Connectivity: ["WF6-MOD", "BT52-CHIP", "WIFI7-AX", "BLE-9"],
  MWO: ["NeoChef-285", "SolarDom-32", "MJEN286", "MWO-32X"],
  "Air Conditioning": ["DUALCOOL-18", "AC-INV-24", "COMP-V8", "ARTCOOL-12"],
};

const INSPECTORS = [
  "Aneena George",
  "Ayushi Ajmera",
  "Akash Gohil",
  "Rahul Pongde",
  "Vinayak Dhinde",
  "Chirag Wadhwani",
  "Siddharth Jha",
  "Hitesh Choudhary",
];

// tiny seeded PRNG so the dataset is identical on every load
function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rnd = mulberry32(20260624);
const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rnd() * arr.length)];
const dayMs = 86400000;

function buildTests(): ChamberLog[] {
  const out: ChamberLog[] = [];
  // distribution per category roughly mirrors a real lab load
  const counts: Record<Category, number> = {
    Display: 11,
    Audio: 7,
    Power: 8,
    Connectivity: 6,
    MWO: 5,
    "Air Conditioning": 9,
  };

  let n = 0;
  (CATEGORIES as readonly Category[]).forEach((category) => {
    for (let i = 0; i < counts[category]; i++) {
      n++;
      const model = pick(MODELS[category]);
      const purpose = pick(PURPOSES);
      const inspector = pick(INSPECTORS);
      const chamber = `CH-${String(1 + Math.floor(rnd() * 12)).padStart(2, "0")}`;

      // pick a phase with a realistic split
      const r = rnd();
      let phase: Phase;
      if (r < 0.18) phase = "Plan Approval";
      else if (r < 0.62) phase = "Running";
      else if (r < 0.78) phase = "Report Approval";
      else phase = "Completed";

      const durationDays = 7 + Math.floor(rnd() * 35); // 1–6 weeks
      const startOffset = Math.floor(rnd() * 70); // started up to 70 days ago
      const startDate = new Date(TODAY.getTime() - startOffset * dayMs);
      const plannedEnd = new Date(startDate.getTime() + durationDays * dayMs);

      let progress = 0;
      let overrunDays = 0;
      let approvalStage: ApprovalStage = null;
      let approvalAgeHrs = 0;

      if (phase === "Plan Approval") {
        approvalStage = pick(PLAN_STAGES);
        approvalAgeHrs = 4 + Math.floor(rnd() * 90);
        progress = 0;
      } else if (phase === "Running") {
        const elapsed = (TODAY.getTime() - startDate.getTime()) / dayMs;
        progress = Math.min(99, Math.max(3, Math.round((elapsed / durationDays) * 100)));
        if (TODAY > plannedEnd) {
          overrunDays = Math.round((TODAY.getTime() - plannedEnd.getTime()) / dayMs);
          progress = Math.min(99, 80 + Math.floor(rnd() * 19));
        }
      } else if (phase === "Report Approval") {
        progress = 100;
        approvalStage = pick(REPORT_STAGES);
        approvalAgeHrs = 4 + Math.floor(rnd() * 120);
      } else {
        progress = 100;
      }

      out.push({
        id: `RT-${String(1000 + n)}`,
        category,
        model,
        purpose,
        inspector,
        chamber,
        startDate,
        plannedEnd,
        progress,
        phase,
        approvalStage,
        approvalAgeHrs,
        overrunDays,
      });
    }
  });
  return out;
}

export const ALL_TESTS = buildTests();

// ── Filters ────────────────────────────────────────────────────────────────
export interface Filters {
  category: Category | "All";
  model: string | "All";
  purpose: Purpose | "All";
  startedWithin: 0 | 7 | 30 | 90; // 0 = any
}

export const DEFAULT_FILTERS: Filters = {
  category: "All",
  model: "All",
  purpose: "All",
  startedWithin: 0,
};

export function applyFilters(tests: ChamberLog[], f: Filters): ChamberLog[] {
  return tests.filter((t) => {
    if (f.category !== "All" && t.category !== f.category) return false;
    if (f.model !== "All" && t.model !== f.model) return false;
    if (f.purpose !== "All" && t.purpose !== f.purpose) return false;
    if (f.startedWithin) {
      const ageDays = (TODAY.getTime() - t.startDate.getTime()) / dayMs;
      if (ageDays > f.startedWithin) return false;
    }
    return true;
  });
}

export const ALL_MODELS = Array.from(new Set(ALL_TESTS.map((t) => t.model))).sort();

// ── Derived KPIs ─────────────────────────────────────────────────────────────
export interface Kpis {
  running: number;
  plansPending: number;
  reportsPending: number;
  completed: number;
  overrun: number;
  completingThisWeek: number;
  avgUtilization: number; // %
  avgApprovalLeadHrs: number;
}

export function computeKpis(tests: ChamberLog[]): Kpis {
  const running = tests.filter((t) => t.phase === "Running").length;
  const plansPending = tests.filter((t) => t.phase === "Plan Approval").length;
  const reportsPending = tests.filter((t) => t.phase === "Report Approval").length;
  const completed = tests.filter((t) => t.phase === "Completed").length;
  const overrun = tests.filter((t) => t.overrunDays > 0).length;

  const weekEnd = new Date(TODAY.getTime() + 7 * dayMs);
  const completingThisWeek = tests.filter(
    (t) =>
      t.phase === "Running" && t.plannedEnd >= TODAY && t.plannedEnd <= weekEnd
  ).length;

  const runningTests = tests.filter((t) => t.phase === "Running");
  const avgUtilization = runningTests.length
    ? Math.round(
        runningTests.reduce((s, t) => s + t.progress, 0) / runningTests.length
      )
    : 0;

  const pending = tests.filter((t) => t.approvalStage);
  const avgApprovalLeadHrs = pending.length
    ? Math.round(pending.reduce((s, t) => s + t.approvalAgeHrs, 0) / pending.length)
    : 0;

  return {
    running,
    plansPending,
    reportsPending,
    completed,
    overrun,
    completingThisWeek,
    avgUtilization,
    avgApprovalLeadHrs,
  };
}

// ── Chart selectors ──────────────────────────────────────────────────────────
export function testsByCategory(tests: ChamberLog[]) {
  return (CATEGORIES as readonly Category[]).map((c) => {
    const inCat = tests.filter((t) => t.category === c);
    return {
      category: c,
      short: c === "Air Conditioning" ? "Air Con" : c === "Connectivity" ? "Connect" : c,
      Running: inCat.filter((t) => t.phase === "Running").length,
      "Plan Approval": inCat.filter((t) => t.phase === "Plan Approval").length,
      "Report Approval": inCat.filter((t) => t.phase === "Report Approval").length,
      Completed: inCat.filter((t) => t.phase === "Completed").length,
      total: inCat.length,
      overrun: inCat.filter((t) => t.overrunDays > 0).length,
    };
  });
}

export function phaseDistribution(tests: ChamberLog[]) {
  const phases: Phase[] = ["Plan Approval", "Running", "Report Approval", "Completed"];
  return phases.map((p) => ({
    name: p,
    value: tests.filter((t) => t.phase === p).length,
  }));
}

export function topOverruns(tests: ChamberLog[], limit = 8) {
  return tests
    .filter((t) => t.overrunDays > 0)
    .sort((a, b) => b.overrunDays - a.overrunDays)
    .slice(0, limit);
}

export function completingThisWeekList(tests: ChamberLog[]) {
  const weekEnd = new Date(TODAY.getTime() + 7 * dayMs);
  return tests
    .filter((t) => t.phase === "Running" && t.plannedEnd >= TODAY && t.plannedEnd <= weekEnd)
    .sort((a, b) => a.plannedEnd.getTime() - b.plannedEnd.getTime());
}

export function approvalQueue(tests: ChamberLog[]) {
  return tests
    .filter((t) => t.approvalStage)
    .sort((a, b) => b.approvalAgeHrs - a.approvalAgeHrs);
}

export function approvalsByStage(tests: ChamberLog[]) {
  const stages = [...PLAN_STAGES, ...REPORT_STAGES];
  return stages.map((s) => ({
    stage: s,
    count: tests.filter((t) => t.approvalStage === s).length,
    kind: (PLAN_STAGES as readonly string[]).includes(s) ? "Plan" : "Report",
  }));
}

export function inspectorWorkload(tests: ChamberLog[]) {
  return INSPECTORS.map((name) => {
    const mine = tests.filter((t) => t.inspector === name);
    const running = mine.filter((t) => t.phase === "Running").length;
    return {
      inspector: name,
      running,
      pending: mine.filter((t) => t.approvalStage).length,
      overrun: mine.filter((t) => t.overrunDays > 0).length,
      completed: mine.filter((t) => t.phase === "Completed").length,
      total: mine.length,
      utilization: Math.min(100, running * 18 + 10),
    };
  })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.running - a.running);
}

export function chamberUtilization(tests: ChamberLog[]) {
  const map = new Map<string, number>();
  tests
    .filter((t) => t.phase === "Running")
    .forEach((t) => map.set(t.chamber, (map.get(t.chamber) ?? 0) + 1));
  return Array.from(map.entries())
    .map(([chamber, active]) => ({
      chamber,
      active,
      utilization: Math.min(100, active * 32 + 8),
    }))
    .sort((a, b) => b.utilization - a.utilization)
    .slice(0, 8);
}

// Monthly trend (Apr–Jun 2026): planned-start vs completed vs overruns
export function monthlyTrend(tests: ChamberLog[]) {
  const months = [
    { key: "Apr '26", m: 3 },
    { key: "May '26", m: 4 },
    { key: "Jun '26", m: 5 },
  ];
  return months.map(({ key, m }) => {
    const started = tests.filter((t) => t.startDate.getMonth() === m).length;
    const completed = tests.filter(
      (t) => t.phase === "Completed" && t.plannedEnd.getMonth() === m
    ).length;
    const overruns = tests.filter(
      (t) => t.overrunDays > 0 && t.plannedEnd.getMonth() === m
    ).length;
    return { month: key, Started: started, Completed: completed, Overruns: overruns };
  });
}

export function fmtDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

export function daysLeft(d: Date) {
  return Math.round((d.getTime() - TODAY.getTime()) / dayMs);
}
