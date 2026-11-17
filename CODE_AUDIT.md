# RTMS Dashboard: code audit

| | |
|---|---|
| **Date** | 6 November 2026 |
| **Code audited** | `main` at commit `f32d447`, plus the uncommitted header text change |
| **Scope** | `frontend/` (the deployed Next.js dashboard), the root build script, the repository itself, and `rtms-demo/` at a glance |
| **Not covered** | The live IOsense API and the LG server. Neither is reachable from the development workspace, so live behaviour was tested with intercepted responses only |

## 1. Verdict

The application code is clean, typed and well documented. The risks are around it: data exposure, the release process, and the absence of tests.

**Five High findings should be fixed before the dashboard is rolled out further.** There are no Critical findings. Nothing found puts IOsense data at risk of being changed, because the dashboard only reads.

| Severity | Count | Meaning |
|---|---|---|
| High | 5 | Wrong data shown, data exposed, or a failure that has already happened. Fix before wider rollout. |
| Medium | 11 | Real risk or a misleading figure. Fix in the next iteration. |
| Low | 11 | Polish, maintainability, hygiene. |

**Fix these first, in this order:**

1. [H1](#h1) Stop the live build from publishing the data snapshot without sign-in.
2. [H4](#h4) Make a build fail loudly when the data source is not set, so a snapshot build cannot go live by accident again.
3. [H5](#h5) Fix the test progress count, which treats not-started, aborted and never-closed runs as done.
4. [H2](#h2) Repair the root `.gitignore` before someone commits a `.env` file.
5. [H3](#h3) Add tests for the data model and run them, with lint, on every push.

## 2. All findings

The "Decision" column is empty on purpose. Fill it in during review: Fix, Accept, or Won't fix.

| ID | Severity | Area | Finding | Decision |
|---|---|---|---|---|
| [H1](#h1) | High | Security | A live build still ships the full data snapshot, readable without sign-in | |
| [H2](#h2) | High | Repository | Most of the root `.gitignore` does not work; a root `.env` would be committed | |
| [H3](#h3) | High | Quality | No automated tests, no CI, and lint currently fails | |
| [H4](#h4) | High | Release | A build silently falls back to snapshot data when the env file is missing | |
| [H5](#h5) | High | Correctness | Test progress counts not-started, aborted and never-closed runs as done | |
| [M1](#m1) | Medium | Correctness | 22 of 49 plans show a lifecycle phase that is inferred, under a rule not yet confirmed | |
| [M2](#m2) | Medium | Correctness | "Completed" list shows the report request date under the label "report signed off" | |
| [M3](#m3) | Medium | Correctness | "Submitted This Week" means two different things on the same screen | |
| [M4](#m4) | Medium | Dependencies | Next.js 16.2.9 has 20 open advisories, one rated critical | |
| [M5](#m5) | Medium | Reliability | Live loading has no timeout, no retry, and can truncate data without warning | |
| [M6](#m6) | Medium | Reliability | Incoming rows are not validated and there is no error boundary | |
| [M7](#m7) | Medium | Security | Tokens travel and rest in clear text | |
| [M8](#m8) | Medium | Hosting | The static server sends no compression, caching or security headers | |
| [M9](#m9) | Medium | Release | The required Node version is not declared anywhere | |
| [M10](#m10) | Medium | Release | The build script deletes the folder being served and uses `npm install --force` | |
| [M11](#m11) | Medium | Security | Credentials are stored on disk in the development workspace | |
| [L1](#l1) | Low | Accessibility | Focus escapes the plan drawer, low contrast text, charts without text alternative | |
| [L2](#l2) | Low | Maintainability | Dead code, template leftovers, an unused prototype and default READMEs | |
| [L3](#l3) | Low | Maintainability | Duplicated lookup tables and handlers; an 800-line data module | |
| [L4](#l4) | Low | Correctness | Status text is interpreted with loose pattern matching | |
| [L5](#l5) | Low | Correctness | Weekly Intake chart is capped at 26 weeks without saying so | |
| [L6](#l6) | Low | UX | Category drill-down drops the date and stage filters | |
| [L7](#l7) | Low | Security | Result photo links are not checked for a safe scheme | |
| [L8](#l8) | Low | Maintainability | Business rules and device lists are hard-coded | |
| [L9](#l9) | Low | Privacy | The committed snapshot holds 20 real email addresses | |
| [L10](#l10) | Low | Process | Direct pushes to `main`, no review, unclear commit messages | |
| [L11](#l11) | Low | Correctness | Minor edge cases | |

## 3. High findings

<a id="h1"></a>
### H1. A live build still ships the full data snapshot, readable without sign-in

**What happens.** The snapshot is loaded with a dynamic import in [source.ts:50](frontend/src/app/_rtms/source.ts#L50). The bundler includes that file in every build, whatever the data source setting is. A build made in live mode was checked: it contains a 362,352 byte script file holding the whole 30 October export.

**Why it matters.** Anyone who can reach the dashboard address can download that file directly. No SSO token is needed. It contains 225 test plans with part and supplier names, 17 `lge.com` email addresses and 11 approver names. The static server also answers with `Access-Control-Allow-Origin: *`, so a page on any other site can read it from a browser inside the LG network.

Separately, a build in snapshot mode has no sign-in at all. The LG server was serving exactly such a build on 6 November.

**Fix.**
- Keep the snapshot out of live builds. Point the import at an empty stub when the data source is `live`, using a resolve alias in [next.config.ts](frontend/next.config.ts).
- Add a build check that fails if `@lge.com` or `exportedAt` appears anywhere in `out/` for a live build.
- Treat snapshot mode as a development and demo mode only. Do not deploy it on a shared address.

<a id="h2"></a>
### H2. Most of the root `.gitignore` does not work

**What happens.** Lines 2 to 100 of the root [.gitignore](.gitignore) are indented by four spaces. Git reads the spaces as part of the pattern, so those rules match nothing. Only the unindented rules from line 104 down work.

**Evidence.**
- `git check-ignore` reports `.env`, `.env.local` and `rtms-demo/.env` as **not ignored**.
- `rtms-demo/node_modules` is committed: 9,921 of the 9,987 tracked files. The packed repository is 22.8 MiB.

**Why it matters.** [CLAUDE.md](CLAUDE.md) tells developers to keep the username and password in `.env`. A `.env` created at the repository root would be picked up by `git add .` and pushed. The raw export dumps are safe only because their rule happens to sit in the working part of the file.

**Fix.** Remove the indentation, then run `git rm -r --cached rtms-demo/node_modules` and commit. Confirm with `git check-ignore -v .env`.

<a id="h3"></a>
### H3. No automated tests, no CI, and lint currently fails

**What happens.** The repository has no test files, no `test` script and no CI configuration. `eslint` exits with one error, at [StatusPanel.tsx:61](frontend/src/app/_rtms/StatusPanel.tsx#L61). Nothing stops a failing lint from being pushed, and the production build does not run lint.

**Why it matters.** [data.ts](frontend/src/app/_rtms/data.ts) is 801 lines of business rules: lifecycle phases, stage resolution, wait times, KPIs and date ranges. Every number on the dashboard comes from it. Findings H5, M2 and M3 are all in that logic, and each would have been caught by a small unit test. The project's own [CLAUDE.md](CLAUDE.md) requires a passing Playwright test before work is called done.

**Fix.**
- Unit tests for `buildDataset`, `runStatus`, `resolveRange`, `progressOf` and `computeKpis`, using the committed snapshot and a few hand-built rows as fixtures.
- One Playwright smoke test: the dashboard loads, a token link signs in, an expired session returns to sign-in. A 13-check script for the token link was written during this audit and can be committed as the starting point.
- A GitHub Actions workflow that runs lint, type check, tests and build on every push.
- Fix the lint error by deriving the panel mode during render instead of setting state inside an effect.

<a id="h4"></a>
### H4. A build silently falls back to snapshot data when the env file is missing

**What happens.** [iosense.config.ts:9](frontend/src/app/_rtms/iosense.config.ts#L9) treats anything other than the exact value `live` as snapshot mode, including the setting being absent. The env file is git-ignored, so a fresh clone never has it. The build succeeds either way and prints nothing about the mode.

**Why it matters.** This already happened. On 6 November the LG server was rebuilt from a fresh clone and served 30 October data. The only signs were a small "Snapshot · 30 Oct" chip and an "Export is incomplete" banner, and it took several rounds to diagnose. A stale dashboard that looks live is worse than one that is down.

**Fix.**
- In [next.config.ts](frontend/next.config.ts), fail a production build unless `NEXT_PUBLIC_RTMS_DATA_SOURCE` is explicitly `live` or `snapshot`. Print the chosen mode.
- In snapshot mode, replace the small chip with a full-width notice such as "Demo data from 30 Oct. Not live."

<a id="h5"></a>
### H5. Test progress counts not-started, aborted and never-closed runs as done

**What happens.** [data.ts:788](frontend/src/app/_rtms/data.ts#L788) counts a test as done when it has any run that is not currently running. That includes runs with status "Not Started", "Aborted" and "Not closed". The comment above the function says only completed runs and uploaded results should count. The item label in [PlanDetail.tsx:220](frontend/src/app/_rtms/PlanDetail.tsx#L220) has the same flaw: any run at all shows "Tested".

**Evidence.** Two hand-built cases run through the real data model:

| Case | Actually completed | Dashboard shows |
|---|---|---|
| 3 tests: one not started, one aborted, one running | 0 | 2/3 tests done, 67% |
| 2 tests: one chamber run still open 3 days past its planned end | 0 | 1/2 tests done, 50% |

The 30 October snapshot does not trigger it, because all 100 logged runs there are Completed. Live data will: [iosense.md](iosense.md) records that 71 of 75 in-progress chamber runs on the LG server were past their planned end. The live effect is inferred from that figure, not measured.

**Fix.** Count only runs whose shown status is Completed, plus uploaded results. Show "Not closed" and "Aborted" items under their own label.

## 4. Medium findings

<a id="m1"></a>
### M1. 22 of 49 plans show a lifecycle phase that is inferred

IOsense keeps naming the last stage that acted, even after it approved. The dashboard therefore steps past approved stages and infers the phase. Of the 49 plans that have a Test_Plan row in the snapshot, 22 are shown in a phase that contradicts their status text. For example, 11 plans whose status reads "Test Plan Under Approval : R&D TL" are shown as Testing. Across those plans, 85 sign-off steps are displayed as "Approved" with no approval record behind them, against 37 that have one.

The rule is reasonable and is written down in [iosense.md](iosense.md), under the heading "Interpretation rules (confirm with the platform team)". It has not been confirmed.

**Fix.** Get the rule confirmed by the IOsense platform team. Until then, label inferred steps as "Approved (inferred)" so readers can tell them from recorded approvals.

<a id="m2"></a>
### M2. "Completed" list shows the wrong date

[StatusPanel.tsx:104-105](frontend/src/app/_rtms/StatusPanel.tsx#L104-L105) prints the date the result report was **requested** and labels it "report signed off". All 12 completed plans have real approval dates on record. Use the latest approval date.

<a id="m3"></a>
### M3. "Submitted This Week" means two different things

The KPI card ([KpiCards.tsx:86](frontend/src/app/_rtms/KpiCards.tsx#L86), computed at [data.ts:692](frontend/src/app/_rtms/data.ts#L692)) counts the last 7 days and shows **33**. The date filter preset "This Week (Sun - Today)" counts the calendar week and shows **22** for the same data. Rename the card to "Submitted, last 7 days" or compute it on the calendar week.

<a id="m4"></a>
### M4. Next.js 16.2.9 has 20 open advisories

`npm audit` reports 6 vulnerable production packages: 1 critical, 4 high, 1 moderate. With development packages the total is 19. All are fixed by moving to Next.js 16.4.5.

Real exposure is lower than the rating suggests. Most advisories concern middleware, server actions and image optimisation, and a static export runs none of them. The PostCSS and source-map advisories do apply at build time. Upgrade within the 16.x line and re-run the audit.

<a id="m5"></a>
### M5. Live loading can hang or lose rows without warning

All in [source.ts](frontend/src/app/_rtms/source.ts):

- **Silent truncation.** `allPages` ([line 93](frontend/src/app/_rtms/source.ts#L93)) trusts the `totalCount` field. If the field is missing or renamed, only the first 200 rows load and nothing is reported. Compare the number of rows received with the total and raise a warning when they differ.
- **No timeout.** A request that never answers leaves the loading spinner up forever. Add an `AbortController` with a time limit.
- **No retry.** One failed table request fails the whole load.
- **Burst of requests.** A load starts 19 requests at once, 6 tables and 13 run logs, then up to 4 pages in parallel for each. Every reload downloads everything again. This will slow down as the tables grow.

<a id="m6"></a>
### M6. Incoming rows are not validated and there is no error boundary

Run dates are built with `new Date(...)` without a validity check ([data.ts:285-286](frontend/src/app/_rtms/data.ts#L285-L286)), so a malformed value becomes "Invalid Date" on screen. A non-numeric `NEXT_PUBLIC_RTMS_TESTLOG_DAYS` ([iosense.config.ts:11](frontend/src/app/_rtms/iosense.config.ts#L11)) makes every live load throw "Invalid time value". The app has no `error.tsx`, so any exception during rendering replaces the whole dashboard with the framework's generic error page.

**Fix.** Validate dates the way `created()` already does, validate the env number, and add an error boundary with a reload button.

<a id="m7"></a>
### M7. Tokens travel and rest in clear text

- The IOsense API is plain `http`, so the session token crosses the LG network unencrypted on every call. This is a platform constraint, not a dashboard bug.
- The SSO token arrives in the page address as `?token=`. The dashboard removes it from the address bar, but the web server that hosts the dashboard has already seen it and may log it. This format was chosen on 5 November to match the IOsense convention.
- The session token is kept in `sessionStorage` ([auth.ts:4-20](frontend/src/app/_rtms/auth.ts#L4-L20)), where any script on the page can read it. No content security policy limits which scripts may run.
- The token field on the sign-in page is a visible text input.

**Fix.** Keep web server access logs private or strip the query string from them. Add a content security policy at the web server (see M8). Change the input to `type="password"`. Raise https for the API with the platform team.

<a id="m8"></a>
### M8. The static server sends no compression, caching or security headers

Measured on `pm2 serve`, the same tool used on the LG server:

| Check | Result |
|---|---|
| JavaScript downloaded on first load | 1,391,735 bytes in 8 files |
| Compression | none |
| `Cache-Control` | none |
| `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` | none |
| `Access-Control-Allow-Origin` | `*` |

Of that download, 362 KB is the snapshot from H1.

**Fix.** Serve `out/` from nginx with gzip or brotli, long-lived caching for `/_next/static/`, no caching for `index.html`, and the four security headers. If IOsense embeds the dashboard in a frame, allow only the IOsense origin with `frame-ancestors`. Drop the CORS wildcard.

<a id="m9"></a>
### M9. The required Node version is not declared

Next.js 16 refuses to run below Node 20.9. Neither `package.json` has an `engines` field and there is no `.nvmrc`. On 6 November the LG server had Node 18 and Node 20 had to be installed by hand.

A tested alternative exists in a local git stash named "Node 18 support": Next.js 15.5.29, Tailwind 4.1.18 and typescript-eslint 8.55.0. It builds on Node 18.18, 20 and 22 and renders identically. Decide which Node version is the target, then declare it.

<a id="m10"></a>
### M10. The build script is unsafe for a server that is serving the result

The root build command ([package.json:7](package.json#L7)) does three risky things:

- `npm install --force` ignores dependency conflicts and may change the lockfile. Use `npm ci`.
- `rm -rf out` runs before the copy, so the site is missing for a moment on every build.
- A server started from inside `out` keeps pointing at the deleted folder and must be restarted. The deployment guide says a browser reload is enough, which is only true for nginx.

**Fix.** Build into a new folder and swap it into place with a rename. Correct the guide.

<a id="m11"></a>
### M11. Credentials are stored on disk in the development workspace

- Seven raw export files sit in the repository root, from `Test_Plan.txt` to `testItem.txt`. Together they contain 42 lines carrying IOsense authorisation headers. Git ignores them correctly and they were never committed, but they are readable by anyone with access to this shared server.
- The git remote address in this workspace contains an access credential. [IOSENSE_INTEGRATION_GUIDE.md](IOSENSE_INTEGRATION_GUIDE.md) itself says never to do this.

**Fix.** Sign out the IOsense sessions those dumps came from, then delete the dumps or strip their headers. Move git authentication to a credential helper or a deploy key and rotate the exposed credential.

## 5. Low findings

<a id="l1"></a>
**L1. Accessibility.** axe-core 4.10.2 was run on six screens.
- With the plan drawer open, 37 of 40 Tab presses moved focus to the page behind it. The dialog needs a focus trap ([PlanDetail.tsx:122](frontend/src/app/_rtms/PlanDetail.tsx#L122)).
- Some grey text fails the 4.5:1 contrast minimum on every screen, including the sign-in page. It affects 1 to 4 elements per screen.
- Headings jump from level 1 to level 3.
- Seven chart graphics have no text alternative.
- The filter list has no accessible name and cannot be scrolled by keyboard ([controls.tsx:106](frontend/src/app/_rtms/controls.tsx#L106)).
- Clickable table rows react to Enter but not Space.

<a id="l2"></a>
**L2. Dead code and leftovers.**
- `fmtWait` ([data.ts:780](frontend/src/app/_rtms/data.ts#L780)) and `Toggle` ([controls.tsx:140](frontend/src/app/_rtms/controls.tsx#L140)) are never used.
- The comment at [RtmsApp.tsx:71](frontend/src/app/_rtms/RtmsApp.tsx#L71) describes a switch that no longer exists.
- Five template images in `frontend/public/` are referenced nowhere.
- `rtms-demo/` is an earlier prototype that runs on mock data. It is not built or deployed. Remove it or move it out of the repository.
- [frontend/README.md](frontend/README.md) is the unedited `create-next-app` text, and the root [README.md](README.md) is generator boilerplate. The folder layout required by [CLAUDE.md](CLAUDE.md) (`components/`, `services/`, `auth/`, `tests/`) does not match the code, which lives in one `_rtms/` folder.

<a id="l3"></a>
**L3. Duplication and structure.** Category codes are kept in three separate tables ([data.ts:163](frontend/src/app/_rtms/data.ts#L163), [data.ts:173](frontend/src/app/_rtms/data.ts#L173), [ui.tsx:175](frontend/src/app/_rtms/ui.tsx#L175)). The KPI focus map and its handlers are copied between [RtmsApp.tsx:18](frontend/src/app/_rtms/RtmsApp.tsx#L18) and [CategoryDashboard.tsx:28](frontend/src/app/_rtms/CategoryDashboard.tsx#L28). `data.ts` mixes the IOsense adapter, filters, KPIs and formatters in 801 lines and would be easier to test if split.

<a id="l4"></a>
**L4. Status text is matched loosely.** Phases and run states are decided by pattern matching on free text ([data.ts:257](frontend/src/app/_rtms/data.ts#L257) and lines 369 to 421). A label such as "Incomplete" would match "complete". An unknown label falls through to Plan Approval without any notice. Use an explicit table of known labels and count the unrecognised ones on screen, as is already done for stage names.

<a id="l5"></a>
**L5. Weekly Intake is capped at 26 weeks** ([data.ts:757](frontend/src/app/_rtms/data.ts#L757)). Older weeks are dropped without a note. The current data spans 14 weeks, so this is not visible yet.

<a id="l6"></a>
**L6. Category drill-down drops filters.** Opening a category keeps the supplier filter but resets the date range and stage ([CategoryDashboard.tsx:57-59](frontend/src/app/_rtms/CategoryDashboard.tsx#L57-L59)). The totals on the category page can differ from the card that was clicked.

<a id="l7"></a>
**L7. Result photo links are not checked.** Plan and report file links pass through a scheme check. Result photo links are used as they come ([PlanDetail.tsx:198](frontend/src/app/_rtms/PlanDetail.tsx#L198)). All 303 links in the snapshot are `http`. Apply the same check to photos.

<a id="l8"></a>
**L8. Hard-coded business rules.** The 7-day sign-off target ([data.ts:17](frontend/src/app/_rtms/data.ts#L17)) is marked in the code as a placeholder until the lab sets one. It drives the "Waiting > 7 Days" card and the Sign-off Health gauge. The 24-hour "Not closed" limit, the category list and the 12 chamber devices are also in code. A new chamber or category needs a code change and a rebuild.

<a id="l9"></a>
**L9. Personal data in the repository.** [snapshot.json](frontend/src/app/_rtms/snapshot.json) is committed with 20 real email addresses, 17 of them `lge.com`, and 11 approver names. The repository is private. Consider replacing names and addresses with placeholders in the demo snapshot.

<a id="l10"></a>
**L10. Git workflow.** All work is pushed straight to `main`, the only branch. There is no review step. Early commit messages such as "finalplease", "uifu" and "Testplan" say nothing about the change. Later ones follow a clear convention and should be the standard.

<a id="l11"></a>
**L11. Minor edge cases.**
- Twelve plans have more than one result report row. The newest report is used for status ([data.ts:387-388](frontend/src/app/_rtms/data.ts#L387-L388)), but fallback fields come from whichever row is last in the table ([data.ts:393-394](frontend/src/app/_rtms/data.ts#L393-L394)).
- After a reload, an open plan drawer keeps showing the plan from the previous load. It also stays open over the sign-in page if the session has expired.
- All day boundaries use the viewer's browser time zone. That is correct for viewers in India and may shift counts by a day elsewhere.

## 6. What is in good shape

- **Read-only by design.** The code makes network calls in exactly two places, both reads. The one IOsense endpoint that writes is named in the config file as never to be called.
- **No secrets in git.** All 19 commits and 66 tracked paths were scanned for tokens, keys and passwords. None were found. The env template holds no secrets, and no token is baked into a build.
- **Type safety.** `tsc` passes with zero errors in strict mode. The source has no `any`, no `ts-ignore`, no `eslint-disable`, no leftover `console.log` and no TODO markers.
- **Safe rendering.** No `dangerouslySetInnerHTML` and no `eval`. External links open with `rel="noopener noreferrer"`.
- **Session handling.** An expired or rejected session returns to sign-in and clears the stored token. The token link passes all 13 checks: accepted token, rejected token, old link format and no token.
- **Partial failure.** One unreachable chamber shows a warning and the rest still loads.
- **One place for field mapping.** Every device and sensor id lives in [iosense.config.ts](frontend/src/app/_rtms/iosense.config.ts). No component refers to a raw column id.
- **Honest about data gaps.** Missing approval history, orphan reports and runs whose shown status differs from the stored one are all flagged on screen.
- **Reproducible build.** A fresh clone of `main` builds cleanly with the documented commands on Node 20.
- **Layout.** No horizontal overflow at phone width. No console errors on any screen. Between 33 and 46 accessibility rules pass per screen.
- **Small footprint.** Five runtime dependencies.
- **Documentation.** [iosense.md](iosense.md) and [IOSENSE_INTEGRATION_GUIDE.md](IOSENSE_INTEGRATION_GUIDE.md) record the API calls, field mappings and interpretation rules with the evidence behind each.

## 7. How this was checked

| Check | Tool | Result |
|---|---|---|
| Manual review | Every source file read in full, about 4,000 lines | Findings above |
| Type check | `tsc --noEmit` | 0 errors |
| Lint | `eslint` | 1 error |
| Dependencies | `npm audit` | 6 production, 19 in total |
| Secrets | Pattern scan of every tracked file in every commit | 0 hits |
| Data model | `data.ts` run against the committed snapshot, 225 plans and 100 runs, plus hand-built cases | H5, M1, M2, M3, L5, L11 |
| Build | Fresh clone, documented commands, Node 20.19.6, snapshot and live modes | Pass |
| Runtime | Playwright against the running build: network, timings, headers, token link | M8, H1 |
| Accessibility | axe-core 4.10.2 on 6 screens, plus a keyboard focus test | L1 |
| Layout | 1440 px and 375 px viewports | Pass |

One suspected problem was tested and dismissed: the token link also signs in correctly under the development server, where React runs effects twice.
