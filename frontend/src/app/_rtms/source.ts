// IOsense data source. Table rows keep the getRows3 shape ({devID, data{D0..}, createdAt}),
// so live data and the exported snapshot go through the same adapter in data.ts.
import { ENDPOINTS, ERRC_SUGGESTION_STATUSES, IOSENSE, TABLE_DEVICES, TEST_LOG_DEVICES } from "./iosense.config";
import { getToken, iosenseError } from "./auth";
import { categoryIdMap } from "./errc";

export type TableId = (typeof TABLE_DEVICES)[number]["devID"];

export interface TableRow {
  devID: string;
  data: Record<string, unknown>;
  createdAt?: string;
}

// Test run log (ENDPOINTS.testLogs) from Non_Chamber_Tests or a chamber
export interface TestLogRow {
  _id: string;
  devID?: string; // Non_Chamber_Tests or a chamber (LGPLC_*)
  planId: string;
  itemId: string;
  testName?: string;
  inspector?: string;
  startDateTime?: string;
  endDateTime?: string;
  status?: string;
  sampleQuantityTested?: number | string;
  sampleQuantityDestroyed?: number | string | null;
  plannedDuration?: number | string | null; // hours
  productCategory?: string; // "AC - Air Conditioner", "WashingMachine" …
  categoryId?: string; // IOsense product-category id, the key the ERRC calls take
}

// ERRC record (ENDPOINTS.errc / errcSuggestions), as the server sends it
export interface ErrcRow {
  _id: string;
  categoryId?: string;
  year?: number | string;
  partName?: string;
  partNumber?: string;
  supplierName?: string;
  operation?: string; // eliminate | reduce | raise | create
  testName?: string;
  symptom?: string;
  updation?: string;
  remark?: string;
  description?: string;
  existingQty?: number | string | null;
  source?: string; // direct | suggestion
  status?: string; // suggestions: open | accepted | rejected
  config?: { month?: string; obu?: string; yoy?: number | null; m1?: number | null; trend_up?: boolean; rule_reason?: string };
  actionDetails?: {
    sampleQuantity?: number | string;
    testItem?: string;
    testMethod?: string;
    judgementCriteria?: string;
    frequency?: { type?: string; months?: string[]; everyMonths?: number | string; startMonth?: string };
  };
  appliedTo?: { planId?: string; mpId?: string; itemIds?: string[] }[];
  createdAt?: string;
  updatedAt?: string;
}

export interface ErrcSet {
  fetchedAt: Date;
  categoryIds: string[]; // categories fetched
  actions: ErrcRow[];
  suggestions: ErrcRow[];
  warnings: string[];
}

export interface TableSet {
  asOf: Date;
  source: "snapshot" | "live";
  tables: Record<TableId, TableRow[]>;
  logs: TestLogRow[];
  warnings: string[];
  errc: ErrcSet | null;
}

export class AuthRequiredError extends Error {
  constructor(message = "Sign in to IOsense to load live data") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export function fetchTables(): Promise<TableSet> {
  return IOSENSE.dataSource === "live" ? fetchLive() : fetchSnapshot();
}

async function fetchSnapshot(): Promise<TableSet> {
  const s = (await import("./snapshot.json")).default as unknown as {
    exportedAt: number;
    tables: Partial<Record<TableId, TableRow[]>>;
    logs?: TestLogRow[];
  };
  const tables = {} as Record<TableId, TableRow[]>;
  for (const { devID } of TABLE_DEVICES) {
    if (!Array.isArray(s.tables[devID])) throw new Error(`Snapshot is missing the ${devID} table`);
    tables[devID] = s.tables[devID] as TableRow[];
  }
  // ERRC export, copied separately (see scripts/build-snapshot.mjs)
  const e = (await import("./errc.snapshot.json")).default as unknown as {
    fetchedAt: number;
    categoryIds: string[];
    actions: ErrcRow[];
    suggestions: ErrcRow[];
  };
  const errc: ErrcSet = { ...e, fetchedAt: new Date(e.fetchedAt), warnings: [] };
  return { asOf: new Date(s.exportedAt), source: "snapshot", tables, logs: s.logs ?? [], warnings: [], errc };
}

// ── live ────────────────────────────────────────────────────────────────────
// One IOsense call; returns the whole JSON answer ({success, data, …}).
async function call<J>(path: string, token: string, body?: unknown): Promise<J & { data: unknown }> {
  let res: Response;
  try {
    res = await fetch(`${IOSENSE.apiUrl}${path}`, {
      method: body === undefined ? "GET" : "PUT",
      headers: {
        Accept: "application/json",
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        Authorization: `Bearer ${token}`,
        organisation: IOSENSE.organisation,
        "ngsw-bypass": "true",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error(
      `Could not reach IOsense at ${IOSENSE.apiUrl}. The server is only reachable from inside the LG network, and an https page cannot call an http API.`
    );
  }
  const json = (await res.json().catch(() => null)) as (J & { success?: boolean; data?: unknown }) | null;
  const error = iosenseError(json, `IOsense ${path} returned HTTP ${res.status}`);
  // IOsense answers a bad or expired session with {"success":false,"errors":["Invalid Authorization Bearer! …"]}
  if (res.status === 401 || res.status === 403 || /authori[sz]ation|authentication|log+ing-?in/i.test(error))
    throw new AuthRequiredError(`Your IOsense session has expired or was rejected (${error}). Sign in again.`);
  if (!res.ok || !json || json.success === false || json.data === undefined) throw new Error(error);
  return json as J & { data: unknown };
}

async function put<T>(path: string, body: unknown, token: string): Promise<T> {
  return (await call<{ data: T }>(path, token, body)).data as T;
}

// Fetch page 1 for the total, then the remaining pages a few at a time.
async function allPages<R>(
  fetchPage: (page: number) => Promise<{ total: number; rows: R[] }>,
  pageSize: number
): Promise<R[]> {
  const first = await fetchPage(1);
  const pages = Math.ceil(first.total / pageSize);
  const rest: R[][] = [];
  for (let p = 2; p <= pages; p += 4) {
    const batch = Array.from({ length: Math.min(4, pages - p + 1) }, (_, i) => fetchPage(p + i).then((r) => r.rows));
    rest.push(...(await Promise.all(batch)));
  }
  return [...first.rows, ...rest.flat()];
}

function getTableRows(devID: string, token: string) {
  const limit = IOSENSE.pageSize;
  return allPages(async (page) => {
    const d = await put<{ totalCount: number; rows: TableRow[] }>(
      ENDPOINTS.getRows,
      { devID, limit, page, rawData: true, exactMatch: false },
      token
    );
    return { total: d.totalCount, rows: d.rows ?? [] };
  }, limit);
}

function getTestLogs(devID: string, token: string, asOf: Date) {
  const limit = IOSENSE.pageSize;
  const window = {
    startTime: new Date(asOf.getTime() - IOSENSE.testLogDays * 86400000).toISOString(),
    endTime: asOf.toISOString(),
    devID,
    search: {},
  };
  return allPages(async (page) => {
    const d = await put<{ totalCount: number; data: TestLogRow[] }>(ENDPOINTS.testLogs(page, limit), window, token);
    return { total: d.totalCount, rows: (d.data ?? []).map((r) => ({ ...r, devID: r.devID ?? devID })) };
  }, limit);
}

// ERRC lists page with skip/limit and report totalCount beside data
async function getErrcRows(path: (skip: number, limit: number) => string, token: string): Promise<ErrcRow[]> {
  const limit = 50;
  const rows: ErrcRow[] = [];
  for (let skip = 0; ; skip += limit) {
    const j = await call<{ data: ErrcRow[]; totalCount?: number }>(path(skip, limit), token);
    const page = Array.isArray(j.data) ? (j.data as ErrcRow[]) : [];
    rows.push(...page);
    if (page.length < limit || rows.length >= Number(j.totalCount ?? 0)) return rows;
  }
}

// Actions and suggestions for every known product category. A category that fails is reported, not fatal;
// an expired session still signs out.
async function getErrc(token: string, logs: TestLogRow[]): Promise<ErrcSet> {
  const names = categoryIdMap(logs);
  const ids = Object.keys(names);
  const results = await Promise.allSettled(
    ids.map(async (id) => {
      const [actions, ...byStatus] = await Promise.all([
        getErrcRows((skip, limit) => ENDPOINTS.errc(id, skip, limit), token),
        ...ERRC_SUGGESTION_STATUSES.map((st) => getErrcRows((skip, limit) => ENDPOINTS.errcSuggestions(id, st, skip, limit), token)),
      ]);
      return { actions, suggestions: byStatus.flat() };
    })
  );
  const auth = results.find((r) => r.status === "rejected" && r.reason instanceof AuthRequiredError);
  if (auth?.status === "rejected") throw auth.reason;
  const ok = results.flatMap((r, i) => (r.status === "fulfilled" ? [{ id: ids[i], ...r.value }] : []));
  const warnings = results.flatMap((r, i) =>
    r.status === "rejected" ? [`ERRC for ${names[ids[i]] ?? ids[i]} could not be loaded (${r.reason instanceof Error ? r.reason.message : r.reason}).`] : []
  );
  return {
    fetchedAt: new Date(),
    categoryIds: ok.map((c) => c.id),
    actions: ok.flatMap((c) => c.actions),
    suggestions: ok.flatMap((c) => c.suggestions),
    warnings,
  };
}

async function fetchLive(): Promise<TableSet> {
  const token = getToken();
  if (!token) throw new AuthRequiredError();
  const asOf = new Date();
  const logsLoaded = Promise.allSettled(TEST_LOG_DEVICES.map((d) => getTestLogs(d.devID, token, asOf)));
  // ERRC waits for the run logs, which name the category ids not in CATEGORY_IDS
  const errcLoaded = logsLoaded.then((rs) => getErrc(token, rs.flatMap((r) => (r.status === "fulfilled" ? r.value : []))));
  const [logResults, rows, errc] = await Promise.all([logsLoaded, Promise.all(TABLE_DEVICES.map((d) => getTableRows(d.devID, token))), errcLoaded]);
  // One unreachable chamber should not hide the rest; a rejected session still signs out.
  const auth = logResults.find((r) => r.status === "rejected" && r.reason instanceof AuthRequiredError);
  if (auth?.status === "rejected") throw auth.reason;
  const warnings = logResults.flatMap((r, i) =>
    r.status === "rejected" ? [`Test runs for ${TEST_LOG_DEVICES[i].name} could not be loaded (${r.reason instanceof Error ? r.reason.message : r.reason}).`] : []
  );
  const logs = logResults.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const tables = Object.fromEntries(TABLE_DEVICES.map((d, i) => [d.devID, rows[i]])) as Record<TableId, TableRow[]>;
  return { asOf, source: "live", tables, logs, warnings, errc };
}
