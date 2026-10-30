// IOsense data source. Table rows keep the getRows3 shape ({devID, data{D0..}, createdAt}),
// so live data and the exported snapshot go through the same adapter in data.ts.
import { DEVICES, ENDPOINTS, IOSENSE, TABLE_DEVICES } from "./iosense.config";
import { getToken, iosenseError } from "./auth";

export type TableId = (typeof TABLE_DEVICES)[number]["devID"];

export interface TableRow {
  devID: string;
  data: Record<string, unknown>;
  createdAt?: string;
}

// Test run log (ENDPOINTS.testLogs, devID Non_Chamber_Tests)
export interface TestLogRow {
  _id: string;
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
}

export interface TableSet {
  asOf: Date;
  source: "snapshot" | "live";
  tables: Record<TableId, TableRow[]>;
  logs: TestLogRow[];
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
  return { asOf: new Date(s.exportedAt), source: "snapshot", tables, logs: s.logs ?? [] };
}

// ── live ────────────────────────────────────────────────────────────────────
async function put<T>(path: string, body: unknown, token: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${IOSENSE.apiUrl}${path}`, {
      method: "PUT",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        organisation: IOSENSE.organisation,
        "ngsw-bypass": "true",
      },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error(
      `Could not reach IOsense at ${IOSENSE.apiUrl}. The server is only reachable from inside the LG network, and an https page cannot call an http API.`
    );
  }
  const json = (await res.json().catch(() => null)) as { success?: boolean; data?: T } | null;
  const error = iosenseError(json, `IOsense ${path} returned HTTP ${res.status}`);
  // IOsense answers a bad or expired session with {"success":false,"errors":["Invalid Authorization Bearer! …"]}
  if (res.status === 401 || res.status === 403 || /authori[sz]ation|authentication|log+ing-?in/i.test(error))
    throw new AuthRequiredError(`Your IOsense session has expired or was rejected (${error}). Sign in again.`);
  if (!res.ok || !json || json.success === false || json.data === undefined) throw new Error(error);
  return json.data;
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

function getTestLogs(token: string, asOf: Date) {
  const limit = IOSENSE.pageSize;
  const window = {
    startTime: new Date(asOf.getTime() - IOSENSE.testLogDays * 86400000).toISOString(),
    endTime: asOf.toISOString(),
    devID: DEVICES.nonChamberTests.devID,
    search: {},
  };
  return allPages(async (page) => {
    const d = await put<{ totalCount: number; data: TestLogRow[] }>(ENDPOINTS.testLogs(page, limit), window, token);
    return { total: d.totalCount, rows: d.data ?? [] };
  }, limit);
}

async function fetchLive(): Promise<TableSet> {
  const token = getToken();
  if (!token) throw new AuthRequiredError();
  const asOf = new Date();
  const [logs, ...rows] = await Promise.all([
    getTestLogs(token, asOf),
    ...TABLE_DEVICES.map((d) => getTableRows(d.devID, token)),
  ]);
  const tables = Object.fromEntries(TABLE_DEVICES.map((d, i) => [d.devID, rows[i]])) as Record<TableId, TableRow[]>;
  return { asOf, source: "live", tables, logs };
}
