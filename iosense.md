# IOsense API usage — RTMS 3.0 dashboard

Server: `http://10.102.120.46:3002` (LG on-prem, reachable only inside the LG network / over SSH).
All calls send `Authorization: Bearer <token>` and `organisation: http://10.102.120.46`.

## Current data path (snapshot)

The build server cannot reach the IOsense server, so the dashboard reads an exported snapshot:

1. Export from the IOsense UI / browser devtools into the repo root:
   - `*.txt` — "Copy as cURL" + response dumps of the calls below (these contain a live token; they are git-ignored)
   - `data_entry_<epochMs>.csv` — table exports
2. `cd frontend && node scripts/build-snapshot.mjs ..` → writes `frontend/src/app/_rtms/snapshot.json`
   (rows in `getRows3` shape, CSV dates converted back to API form, no auth data copied).
3. `npm run build`.

## Live mode (deploying inside the LG network)

All device IDs, sensor IDs and endpoints are hardcoded in one place: `frontend/src/app/_rtms/iosense.config.ts`. Check them against the IOsense device screens (Edit Device → Sensors Config) if anything moves.

The code reaches the LG network through GitHub: push from the dev workspace, `git pull` on the LG machine (`lg@lg-Default-string`), build there, serve `./out`. Full steps and caveats are in `IOSENSE_INTEGRATION_GUIDE.md`, section 7. On the LG machine:

1. First time only: clone the repo, then `cp frontend/.env.example frontend/.env.production.local` and keep `NEXT_PUBLIC_RTMS_DATA_SOURCE=live`. Set `NEXT_PUBLIC_IOSENSE_API_URL` if the server address differs. The file is git-ignored, so it survives every pull.
2. Every update: `git pull`, then `npm run build` at the repo root. The static site lands in `./out`. A pull without a rebuild changes nothing users see.
3. Host `./out` anywhere inside the LG network that users can open over **http**. The API is plain http, so browsers block it from an https page. The browser calls the API directly; the server already allows this (`Access-Control-Allow-Origin: *`).
4. **Sign-in uses an IOsense SSO token** (IOsense → Profile → Generate Token → Sso Token Copy). The dashboard exchanges it with `GET /api/retrieve-sso-token/{ssoToken}` (header `organisation`), which returns `{success, token: "Bearer eyJ…", organisation, userId}`. That session token is kept in the tab's sessionStorage only and is never written into the build. Verified on the LG server on 30 Oct 2026; the SSO token does not work directly as `Authorization: Bearer` or `authToken`.
   - A link can carry the token in the standard IOsense format: `http://<host>/?token=<ssoToken>`. The dashboard exchanges it once and removes it from the address bar after use. As a query parameter it is visible to the web server that hosts the dashboard (access logs). The token acts as that IOsense user, so don't share such links.
   - **Reload** refetches the data. **Sign out** clears the session. A rejected or expired session (IOsense replies `{"success":false,"errors":["Invalid Authorization Bearer! …"]}`) returns to sign-in.

On load it reads (all `PUT`, read-only):
- each of the six tables through `getRows3`, 200 rows per page, fetching the remaining pages 4 at a time;
- test run logs for the last `NEXT_PUBLIC_RTMS_TESTLOG_DAYS` days through `LGEC/testLogs`, once for Non_Chamber_Tests and once per chamber (13 devices).

**Verified** first against a local stand-in server that replays the recorded responses through the same contracts (paging, 401 handling, CORS preflight), then on the LG network (30 Oct 2026). The build pulled and served on the LG machine loaded live data after SSO sign-in.

## Calls used

| Function | Method / path | Body | Used for |
|---|---|---|---|
| getRows3 | `PUT /api/account/table/getRows3` | `{"devID":"<table>","limit":25,"page":1,"rawData":true,"exactMatch":false}` → `data.totalCount`, `data.rows[] {devID, data{D0..}, createdAt}` | All six tables below |
| devices search | `PUT /api/account/devices/1/20` | `{"search":{"all":["test"]},"filter":[],"order":"default","sort":"AtoZ"}` | Table column names (`sensors[].sensorId → sensorName`); used by the snapshot builder only |
| retrieve-sso-token | `GET /api/retrieve-sso-token/{ssoToken}` | — | Sign-in: trades an SSO token for a session token |
| testLogs | `PUT /api/account/LGEC/testLogs/{page}/{limit}` | `{"startTime":"<ISO>","endTime":"<ISO>","devID":"Non_Chamber_Tests","search":{}}` → `data.totalCount`, `data.data[] {planId, itemId, testName, inspector, startDateTime, endDateTime, status, sampleQuantityTested}` | Test runs per plan / test item (Testing stage) |
| runTimeDownTime | `PUT /api/account/LGEC/runTimeDownTime` | same window body | Not used (returned 0/0) |
| updateTestLogs | `PUT /api/account/LGEC/updateTestLogs` | — | **Write call — never used by the dashboard** |
| devices list | `GET /api/account/devices?projection=devID,devName&getCompressData=false` | — | Not used (chamber device list) |
| errc | `GET /api/account/LGEC/errc?categoryId={id}&skip={n}&limit=50` | — → `data[]`, `totalCount` | ERRC actions (shown when Plan Type is MP alone): eliminate / reduce / raise / create actions, one product category per call |
| errc suggestions | `GET /api/account/LGEC/errc/suggestions?categoryId={id}&status={open\|accepted\|rejected}&skip={n}&limit=50` | — → `data[]`, `totalCount` | ERRC actions: CDR-rule suggestions, one call per status |
| userEntity fetch | `GET /api/account/userEntity/fetch` | — | Not used (app routes/menu) |

## ERRC (LGEC/errc)

One record per change to a test plan's test item. Fields used: `operation` (eliminate / reduce / raise / create), `partName`, `partNumber`, `supplierName`, `testName`, `updation` (the change in words), `existingQty` → `actionDetails.sampleQuantity` (samples before → after), `actionDetails.frequency` (`{type: "custom", months[]}` or `{type: "interval", everyMonths, startMonth}`), `actionDetails.testMethod`, `actionDetails.judgementCriteria`, `symptom`, `remark`, `description`, `config` (CDR trend: `month`, `yoy`, `m1`, `trend_up`, `rule_reason`), `source` (direct / suggestion), `status` (suggestions), `appliedTo[] {planId, mpId, itemIds[]}`, `createdAt`, `updatedAt`.

The calls take a product-category id (`CATEGORY_IDS` in `iosense.config.ts`):

| Category | categoryId |
|---|---|
| Air Conditioner (AC - Air Conditioner) | `2db5f316-30e8-4fcb-9259-adcdba03cf65` |
| Refrigerator (REF - Refrigerator) | `d8ac8fae-9afc-40e4-a33a-7674a2df0b61` |
| Washing Machine (WashingMachine) | `ae96a52b-2452-4c1d-913b-1c24ca162adf` |
| Microwave (MWO - Microwave) | `cd57d1a7-b86a-459f-a184-1138ca75c344` |
| Water Purifier (W/P - Water Purifier) | `f451c173-3f02-46c9-ba01-f8e978fcfeb3` |
| Ceiling Fan (C/F - Ceiling Fan) | `bedfe577-fa22-4e33-839a-32f48678f6ee` |

From the server's category list (17 Dec 2026). Not queried: "Others" (`cba67dd0-de40-468f-8261-cf6399cc3b5f`) and the Faclon test categories "Testing Category" (`91e1b9da-774d-4bfa-b30f-3eb228d4cb9e`), "Testing Category 2" (`73b71ec6-f6b9-42e9-8094-e03d666804a7`) and "Testing Category 3" (`5fcd472c-c5ba-4eef-9fa0-c0ebf911893f`). Live mode also queries any other id seen on a test run log.

Snapshot: save the calls (URL line + response, no headers needed) in a git-ignored `*.txt` in the repo root; `scripts/build-snapshot.mjs` writes `frontend/src/app/_rtms/errc.snapshot.json`. The 17 Dec 2026 export (`errc.txt`) holds Washing Machine only: 5 actions, 1 accepted suggestion, no open or rejected ones.

## Tables and columns read by the dashboard

Checked against each device's Sensors Config screen on the LG server for all six tables (30 Oct 2026). The authoritative map is `frontend/src/app/_rtms/iosense.config.ts`.

| devID | Total rows on server (29 Oct 2026) | Columns used |
|---|---|---|
| `Test_Plan` | 845 | D0 Test Plan ID, D1 File Link, D2 Name, D4 Part Name, D5 Part Number, D6 Supplier, D7 Uploaded Date (epoch ms), D8 Uploaded By, D10 Change Point, D11 No. of Test, D12 No. of Sample, D13 Status, D14 Current Stage Label, D19 Stages JSON (ordered stage → approvers), D21 Requester |
| `Test_Plan_Approval` | — | D0 Test Plan ID, D1 Stage Label, D2 Remarks, D3 Approval Status, D4 Approver Email, `createdAt` |
| `Test_Item` | 4432 | D0 Test Item ID, D1 Test Plan ID, D4 Name, D5 Method, D6 Standard, D7 Sample Quantity |
| `Result_Plan` | 363 | D0 Result ID, D1 Test Plan ID, D2 Report Link, D3 Requested By, D4 Requested Time (epoch ms), D5 Status, D6 Current Stage Label, D7 Approvers JSON, D8 Requester Email, D10–D13 part/supplier/plan name |
| `Result_Plan_Approval` | — | D0 Result ID, D1 Stage Label, D2 Remarks, D3 Approval Status, D4 Approver Email, `createdAt` |
| `Result_Upload` | — | D0 Test Item ID, D1 Test Plan ID, D2 Test Item Name, D3 Test Method, D4 Standard, D5 Sample Quantity, Image/Remarks 1–10 (D6/D7, D8/D9 … D18/D19, D20/D21 … D24/D25; F1–F5 sit between D19 and D20), D26 Overall Remarks, D27 Submission Time, D28 Submission ID, D29 Submitted By, D30 Complex data |

## Snapshot coverage (30 Oct 2026 export)

The Test_Item (200) and Result_Plan (200) exports are bigger than the approval exports (50 rows each), so 152 open result reports have no approval records (170 before the testing categories were dropped). They show at their last labelled stage, which overstates the wait. The dashboard shows a notice about this. Exporting Result_Plan_Approval and Test_Plan_Approval in full fixes it. The CSV export of Result_Plan also leaves out the "Approvers JSON" column (D7). Getting rows from `getRows3` instead keeps it.

Test categories hold dummy data and are left out of the dashboard entirely: any category code containing `TEST` has its plans, result reports and test runs dropped when the dataset is built (`isHiddenPlan` in `data.ts`). Seen so far: `TESTINGCATEGORY`, `TESTINGCATEGORY2`, `TESTINGCATEGORY3` in the export, and "Categorytest" and "Testing20…" in live IOsense on 17 Nov 2026 (the live codes were not read directly; they are inferred from the names the dashboard showed). No product code contains `TEST`. Before 17 Nov 2026 they were counted (IOsense on 30 Oct 2026: Testing Category 160, Testing Category 2 74, Testing Category 3 6).

Ceiling Fan is an LG product line with no plans in the 30 Oct 2026 export, so its plan ID code has not been seen yet. Any code ending in `CEILINGFAN` (e.g. `LG_REL_CFCEILINGFAN_12`) is read as "Ceiling Fan" and shortened to `CF-12`. Until its plans arrive it still shows as an empty category: in the category filter (0 plans), as a zero tile in Category Overview and a zero slot in Plans by Category. Confirm the real code against the first Ceiling Fan plan in IOsense.

The dashboard opens on **This Week** (Sunday to the data date: the export date for the snapshot, today for live). Every category keeps its tile and chart slot whatever the date range, showing zeros when none of its plans fall in it; supplier and stage filters drop the categories with nothing matching. Opening a category carries the overview's date range and suppliers into its page.

Category cards show how many of their plans are MP plans (`LG_MP_…`), e.g. "147 plans · 29 MP", in case IOsense lists MP plans separately from REL ones.

## Test chambers (test runs)

Chamber tests are logged on the chamber's own device, not on Non_Chamber_Tests. The dashboard reads each chamber's run log with the same `LGEC/testLogs` call (body `devID` = the chamber), all in parallel. The list is `CHAMBERS` in `iosense.config.ts`, taken from the devices list on 30 Oct 2026:

| devID | Name | devID | Name |
|---|---|---|---|
| LGPLC_J1 | Chamber 1 | LGPLC_L1 | Chamber 11 |
| LGPLC_K1 | Chamber 4 | LGPLC_A1 | Chamber 12 |
| LGPLC_H1 | Chamber 5 | LGPLC_G1 | Chamber B |
| LGPLC_E1 | Chamber 7 | LGPLC_D1 | Chamber C |
| LGPLC_N1 | Chamber 8 | LGPLC_B1 | Chamber D |
| LGPLC_M1 | Chamber 9 | LGPLC_C1 | Chamber F |

Left out: the `LGPLC_*_clone` devices and `Dummy_Chamber_*`. Add a chamber by adding one line to `CHAMBERS`.

- **A run's stored `status` is not kept up to date.** WP-717's Burst Test is still "Not Started" on its log record, although it ran 08 Oct 09:54–16:27 and its results are uploaded. IOsense's own plan page shows it Completed. The dashboard reads runs the same way (`runStatus` in `data.ts`):
  1. results uploaded for the test item → Completed;
  2. stored Completed / aborted / cancelled → as stored;
  3. stored "In Progress" → In Progress, flagged "past planned end" once beyond `endDateTime`, which is the planned end while running. More than 24 h past it (`STALE_AFTER_HOURS`), the run is shown as **Not closed**: nobody ended it in IOsense. On the LG server (31 Oct 2026), 71 of 75 "In Progress" chamber runs had planned ends months back and no plan linked;
  4. stored "Not Started" or blank → by its times: before the start = Not Started; inside the window = In Progress; after the end = Completed.

  When the shown status differs from the stored one, the plan detail says so in a tooltip.
- If one chamber's log fails to load, the dashboard shows a warning and still loads the rest. A rejected session still signs out.
- Runs are shown only inside a plan's detail (its tests and their runs). The dashboard is about test plans and result reports, so it has no separate "tests running now" view.

## Non_Chamber_Tests (test runs)

A machine device (type "Environmental Chamber Test Machine", deviceformat "Format 2", limits: temperature 35–55, humidity 35–60), not a custom table. The dashboard reads its run history through `LGEC/testLogs`, which returns named fields. Each field maps to a device sensor:

| testLogs field | Sensor | testLogs field | Sensor |
|---|---|---|---|
| productCategory | D21 Product | sampleQuantityDestroyed | D29 |
| testType | D22 TestType | startDateTime | D30 |
| partName | D23 PartName | endDateTime | D31 |
| supplierName | D24 SupplierName | plannedDuration | D32 Planned Duration (hours) |
| partNumber | D25 PartNumber | status | D33 Status |
| rndTesting | D26 RndTesting | inspector | D34 Inspector |
| testName | D27 TestName | planId / itemId | link to Test_Plan D0 / Test_Item D0 |
| sampleQuantityTested | D28 | | |

**Not used (machine channels):** D0–D3 set/actual temperature and humidity, D8/D9/D11 limits, D13 Mode, D14/D15 alarms, D19/D20 downtime/runtime, D35 MachinewithoutLog, D36–D40 Extra. Showing these live would need the device-data endpoint, which we have no curl for.

A run is flagged "over plan" when its duration exceeds Planned Duration. In the current export, Planned Duration is filled only on test-category runs.

## Interpretation rules (confirm with the platform team)

- **Current stage label lags one step.** "Under Approval : X" keeps naming stage X after X has approved. The dashboard treats a stage with an `APPROVED` record as done and moves on to the next stage in the Stages/Approvers JSON. When none remain, the plan is in Testing, or the result report is Completed.
- **Which plans count.** Live: every Test_Plan row, and nothing else. A Result_Plan row whose plan has no Test_Plan row points at a plan that no longer exists (most likely deleted in IOsense). Those reports are not counted; a notice lists how many, per category. Snapshot: the Test_Plan export is partial, so such a report stands in for its plan (the plan detail says so).
- **Lifecycle phase** comes from the status text (`Test Plan Rejected`, `Test Plan Under Approval`, `Result Report Under Approval`). A plan with a Result_Plan row is in Report Approval or Completed, even when its Test_Plan row is missing from the export.
- **Waiting time** is measured from the last approval (`createdAt`) or, if there isn't one, from upload/request time. CSV exports carry no `createdAt`, so the wait is overstated for rows that only came from CSV.
- **Wait target** is 7 days (`WAIT_TARGET_DAYS` in `data.ts`). It's a placeholder until the lab sets one.
