# INEEDHELPCLIENT — concerns on this client repo

Prepared while trying to make CI and the reconciliation cron green. Nothing here
is fixed yet; the code fixes that were safe (CI checkout, pnpm build approval,
stale tests, Turbopack `.js` imports) were committed and pushed to `main`,
and CI is currently green on the committed tree.

## 1. The repository reconciliation cron is a zombie — and may not be worth having

`.github/workflows/repository-reconciliation.yml` (daily 03:17 UTC, `workflow_dispatch`)
POSTs to `$APP_BASE_URL/api/cron/repository-reconciliation` with
`Authorization: Bearer $REPOSITORY_RECONCILIATION_SECRET`.

- **That endpoint does not exist.** The only implementation lives in
  archived NoteBooks-Framework
  (`NoteBooks-Framework/src/app/api/cron/repository-reconciliation/route.ts`).
  NoteBooks-Backend — the real backend — has **no** `repository-reconciliation`
  or `reconciliation`-related code at all. This client is a static export
  (`output: "export"`, `api/` contains only `openapi.yaml` and `README.md`),
  so it cannot serve the endpoint either.
- The same applies to the queue target it exists for:
  `src/lib/qstash.ts` posts background work to
  `/api/workflows/repository-update`
  (`PUBLIC_WORKER_PATH = "/api/workflows/repository-update"`), which also does
  not exist in NoteBooks-Backend. So even if the cron itself were green, the
  enqueues it would trigger cannot be processed today.
- Setting `APP_BASE_URL` and `REPOSITORY_RECONCILIATION_SECRET` (done locally)
  does **not** fix this — the call will 404/401 and the workflow will keep
  failing daily. That was the original error and it will not go away until the
  backend implements the route.
- **Why is it here at all?** The Framework-era design used a GitHub Actions
  cron because the app had no scheduler; NoteBooks-Framework is now archived.
  Alternatives to consider (or just defer):
  - Backend-native scheduling (e.g. Vercel Schedules / cron inside NoteBooks-Backend)
    instead of a GitHub Actions `curl`.
  - QStash scheduling (already used in this repo) for the sweep.
  - Removing the workflow until the backend actually serves the endpoint.
  - Deleting the workflow and keeping the QStash-triggered update path only.
- **Recommendation:** don't merge any "make the cron work" change until the
  backend actually implements `/api/cron/repository-reconciliation` and
  `/api/workflows/repository-update`. Until then the daily red run is noise.

## 2. Uncommitted WIP (Supabase→Backend port) is broken and will break CI again

`git status` shows ~30 modified files including `src/lib/public-content.ts`:

- `src/lib/public-content.ts` is syntactically invalid — `tsc` reports 7 errors
  (`TS1128` x3, `TS1138` x2, `TS1390` x2) at lines 79-115. The file has duplicated
  and truncated fragments:
  - `export interface CatalogFile` declared twice (line 13 and line 79),
  - duplicated empty/partial `normalizeCatalogPath`, `mediaContentType`,
    `textContentType`, `getCatalogFile`, `asRecord`, `parseIndex`,
    `readParsedPublicIndex` (lines 88-115),
  - `mediaContentType` defined twice at the bottom; the second one is an infinite
    recursion (`return mediaContentType(path)`).
- It looks like a botched merge/auto-edit. **Do not commit it as-is** — CI
  (lint/typecheck) will fail on push. I deliberately did not rewrite it; it is
  your in-flight port, so the intended final shape is yours to decide.
- Local `npx vitest run` on the working tree: **19 failing tests** across
  `groq-chat`, `turnstile-verification`, `supabase-admin`, `public-content`,
  `public-content-route`, `read-route-data`, `local-font-assets` — all from the
  same incomplete port, not from the committed tree (CI is green).
- `test/local-font-assets.test.ts` also fails ("uses a pinned commit SHA as the
  static export build ID") — likely related to local `next.config.ts` WIP.

## 3. Pin maintenance for CI

`.github/workflows/ci.yml` pins
- `NoteBooks-Local` @ `4abac6d`
- `NoteBooks-Calculator` @ `207917f3`

These must be bumped manually when those repos move, exactly like
`calculator-source.json`'s pinned commit. A silent drift here would give stale
CI.

## 4. Deleted/kept code during CI repair

- Deleted `src/lib/desmos-api.ts` + its test: it was dead code (zero importers)
  and the Desmos API is being replaced by NoteBooks-Calculator.
- CI history: `errors unrelated to my fixes` — `ERR_PNPM_OUTDATED_LOCKFILE`
  (sibling repos missing), `ERR_PNPM_IGNORED_BUILDS` (core-js), then the
  stale-test and Turbopack-import failures.

## 5. Local dev footguns

- Global pnpm config (`~/.config/pnpm/config.yaml`) sets `ignoreScripts: true`,
  which hides `allowBuilds` enforcement locally — CI fails on a fresh
  strict install even though local installs "pass". Worth knowing when debugging.
- `.env.production` exists locally (untracked) with `BASE_URL=...` — fine, but
  do not commit it. `.env.example` contains placeholders only (tracked).
- Local `main` is in sync with `origin/main` (pushed), but the WIP tree is
  ~30 modified files — never `git add -A` or `git stash` without reviewing it
  first.

## Summary: what I need

1. **Decision on the cron** (remove / port to backend / keep disabled) — see §1.
2. **Confirmation on the WIP mess** — repair `src/lib/public-content.ts` now, or
   keep the port going uncommitted.
3. Confirm the intended deployment target for the cron call exists or is planned.
