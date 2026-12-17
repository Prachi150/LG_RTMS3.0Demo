// Builds src/app/_rtms/snapshot.json from IOsense exports copied off the SSH-only server:
//   - *.txt  : "Copy as cURL" + response dumps (getRows3, devices/1/20 and LGEC/testLogs calls)
//   - *.csv  : table exports from the IOsense UI (data_entry_<epochMs>.csv)
// Output rows use the getRows3 row shape ({ devID, data: { D0.. }, createdAt }) so the
// dashboard reads snapshot and live data the same way. Auth headers are never copied.
//
// ERRC calls (LGEC/errc and LGEC/errc/suggestions, one category per call) go to errc.snapshot.json next to
// the main snapshot; a dump may hold just the URL line and the response.
//
// Usage: node scripts/build-snapshot.mjs [exportDir=..] [out=src/app/_rtms/snapshot.json]

import fs from "node:fs";
import path from "node:path";

const exportDir = path.resolve(process.argv[2] ?? "..");
const outFile = path.resolve(process.argv[3] ?? "src/app/_rtms/snapshot.json");

const TABLES = [
  "Test_Plan",
  "Test_Plan_Approval",
  "Test_Item",
  "Result_Plan",
  "Result_Plan_Approval",
  "Result_Upload",
];

// Rows of the same table are merged on these columns; API rows win over CSV rows.
const KEY = {
  Test_Plan: ["D0"],
  Test_Plan_Approval: ["D0", "D1", "D4", "D3"],
  Test_Item: ["D0"],
  Result_Plan: ["D0"],
  Result_Plan_Approval: ["D0", "D1", "D4", "D3"],
  Result_Upload: ["D0", "D28"],
};

// CSV exports format these columns for display; convert back to what the API returns.
const IST_DATETIME = { Result_Plan: ["D4"] }; // "dd/mm/yyyy HH:MM:SS" in IST -> epoch ms string
const JSON_COLUMNS = { Test_Plan: ["D19"], Result_Plan: ["D7"] };

const files = fs.readdirSync(exportDir);
const txtFiles = files.filter((f) => f.endsWith(".txt"));
const csvFiles = files.filter((f) => /\.csv$/i.test(f));

function decodeCmdCurl(s) {
  return s.replace(/\^/g, "").replace(/\\"/g, '"');
}

function firstJson(text) {
  const i = text.search(/\n[[{]/);
  if (i < 0) return null;
  const src = text.slice(i + 1);
  // Walk to the end of the first JSON value (responses are followed by other dumps).
  let depth = 0, inStr = false, esc = false;
  for (let j = 0; j < src.length; j++) {
    const c = src[j];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') inStr = true;
    else if (c === "{" || c === "[") depth++;
    else if (c === "}" || c === "]") {
      depth--;
      if (depth === 0) return JSON.parse(src.slice(0, j + 1));
    }
  }
  return null;
}

const columnNames = {}; // table -> { "Column Name": "Dn" }
const apiRows = Object.fromEntries(TABLES.map((t) => [t, []]));
const testLogs = new Map(); // _id -> test run log (Non_Chamber_Tests)
const errc = { fetchedAt: 0, categoryIds: new Set(), actions: new Map(), suggestions: new Map() };

for (const f of txtFiles) {
  const text = fs.readFileSync(path.join(exportDir, f), "utf8");
  for (const chunk of text.split("curl --url").slice(1)) {
    const head = decodeCmdCurl(chunk.slice(0, chunk.indexOf("HTTP/1.1")));
    const url = decodeCmdCurl(chunk.slice(0, chunk.indexOf("\n"))).trim().replace(/^['"]|['"\s\\]+$/g, "");
    let body;
    try {
      body = firstJson(chunk);
    } catch {
      continue;
    }
    if (!body) continue;
    if (head.includes("/devices/1/") && body?.data?.data) {
      for (const dev of body.data.data) {
        if (!TABLES.includes(dev.devID)) continue;
        columnNames[dev.devID] ??= {};
        for (const s of dev.sensors ?? []) {
          if (s.sensorName && s.sensorName !== ".") columnNames[dev.devID][s.sensorName.trim()] = s.sensorId;
        }
      }
    }
    if (/\/LGEC\/errc(\/suggestions)?\?/.test(url) && Array.isArray(body?.data)) {
      const q = new URL(url).searchParams;
      if (q.get("categoryId")) errc.categoryIds.add(q.get("categoryId"));
      const into = url.includes("/errc/suggestions") ? errc.suggestions : errc.actions;
      for (const r of body.data) into.set(r._id, r);
      errc.fetchedAt = Math.max(errc.fetchedAt, fs.statSync(path.join(exportDir, f)).mtimeMs);
    }
    if (head.includes("/LGEC/testLogs/") && Array.isArray(body?.data?.data)) {
      for (const r of body.data.data) testLogs.set(r._id, r);
    }
    const dev = head.match(/"devID":"([^"]+)"/)?.[1];
    if (head.includes("getRows3") && TABLES.includes(dev) && Array.isArray(body?.data?.rows)) {
      for (const r of body.data.rows) apiRows[dev].push({ devID: r.devID, data: r.data, createdAt: r.createdAt });
    }
  }
}

function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [], field = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') inQ = false;
      else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.length > 1 || r[0] !== "");
}

function istToEpoch(s) {
  const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return s;
  const [, d, mo, y, h, mi, se] = m.map(Number);
  return String(Date.UTC(y, mo - 1, d, h, mi, se) - 5.5 * 3600 * 1000);
}

const csvRows = Object.fromEntries(TABLES.map((t) => [t, []]));
let exportedAt = 0;

for (const f of csvFiles) {
  const stamp = Number(f.match(/(\d{12,})/)?.[1]);
  if (stamp) exportedAt = Math.max(exportedAt, stamp);
  const [header, ...body] = parseCsv(fs.readFileSync(path.join(exportDir, f), "utf8"));
  const cols = header.map((h) => h.trim());
  // Pick the table whose named columns match this header exactly.
  const table = TABLES.find((t) => {
    const names = Object.keys(columnNames[t] ?? {});
    return names.length && cols.every((c) => names.includes(c)) && names.filter((n) => cols.includes(n)).length === cols.length;
  });
  if (!table) {
    console.warn(`skip ${f}: header matches no known table`);
    continue;
  }
  for (const r of body) {
    const data = {};
    cols.forEach((c, i) => {
      const key = columnNames[table][c];
      let v = r[i] ?? "";
      if ((IST_DATETIME[table] ?? []).includes(key)) v = istToEpoch(v);
      if ((JSON_COLUMNS[table] ?? []).includes(key) && v.startsWith("{")) {
        try { v = JSON.parse(v); } catch { /* keep text */ }
      }
      data[key] = v;
    });
    csvRows[table].push({ devID: table, data });
  }
  console.log(`${f} -> ${table} (${body.length} rows)`);
}

const tables = {};
for (const t of TABLES) {
  const seen = new Map();
  const key = (r) => KEY[t].map((k) => String(r.data[k] ?? "")).join("|");
  for (const r of apiRows[t]) seen.set(key(r), r);
  for (const r of csvRows[t]) if (!seen.has(key(r))) seen.set(key(r), r);
  tables[t] = [...seen.values()];
  console.log(`${t}: ${apiRows[t].length} api + ${csvRows[t].length} csv -> ${tables[t].length} merged`);
}

if (!exportedAt) {
  exportedAt = Math.max(0, ...Object.values(tables).flat().map((r) => Date.parse(r.createdAt ?? "") || 0));
}

const logs = [...testLogs.values()];
console.log(`test run logs: ${logs.length}`);

fs.writeFileSync(outFile, JSON.stringify({ exportedAt, tables, logs }) + "\n");

if (errc.categoryIds.size) {
  const errcFile = path.join(path.dirname(outFile), "errc.snapshot.json");
  const out = {
    fetchedAt: Math.round(errc.fetchedAt),
    categoryIds: [...errc.categoryIds],
    actions: [...errc.actions.values()],
    suggestions: [...errc.suggestions.values()],
  };
  fs.writeFileSync(errcFile, JSON.stringify(out) + "\n");
  console.log(`ERRC: ${out.actions.length} actions, ${out.suggestions.length} suggestions, ${out.categoryIds.length} categories -> ${path.relative(process.cwd(), errcFile)}`);
}
console.log(`wrote ${path.relative(process.cwd(), outFile)} (exported ${new Date(exportedAt).toISOString()})`);
