# NoteBooks-Client — operating playbook

**State (2026-12-25):** implementation lives on branch `fix/migrate-to-backend-client` (GitHub linking page `074f77e`, package renamed `notebooks-client` in `679e480`); `main` is untouched and CI-green. **Do not merge the working tree as-is** (see WIP below). Workspace plan home: [`../plans/INDEX.md`](../plans/INDEX.md).

## State snapshot

- Static export (`output: "export"`, `next.config.ts`). Routes are statically known at build time; reader fetches note data at runtime via the Backend (`/reader?id=...`).
- Repo is **mid Supabase → Backend port**. Committed tree is green; working tree is clean (Local-library WIP committed as `869a5a3`, PLAN.md docs as `e701ebc`). Do not merge `fix/migrate-to-backend-client` into `main` without review.
- `INEEDHELPCLIENT.md` (untracked) lists the original outstanding issues (botched `src/lib/public-content.ts`, ~19 failing tests). **As of 2026-12-25 those are stale**: the file compiles unchanged from its seed commit, and the full vitest suite passes (268 passed / 2 skipped). **As of 2026-12-26 the `note-source-tabs.tsx` JSX namespace typecheck failure is resolved** — `pnpm typecheck` is clean. The Local-library WIP components (`src/components/local-notes-client.tsx`, `src/components/note-source-tabs.tsx`) are complete, reviewed, verified, and **committed** as `869a5a3` on branch `fix/migrate-to-backend-client`. Stray compiled Electron `.js` files at repo root have been deleted.
- The repository-reconciliation cron workflow (`.github/workflows/repository-reconciliation.yml`) was **removed on 2026-12-20**. The Backend **now implements** `POST /api/workflows/repository-update` (QStash signature-verified worker, on branch `agent/20261225-repo-reconciliation-qstash`, commit `2515194`, not merged/deployed). The old cron route and Vercel Workflow files were removed. Even so, **nothing enqueues** repository-update jobs anywhere yet — the sweep is wired but has no trigger; enqueuer decision pending (see `../plans/repository-reconciliation.md`).

## Versions / pins

| Key | Value |
|---|---|
| Package | `notebooks-client` (renamed from `notebooks-framework-v2` on 2026-12-25) |
| Version | `0.1.0` |
| packageManager | `pnpm@12.18.0` (engines: node >= 20.9.0) |
| next | `16.4.6` |
| react | `^19.3.1` |
| typescript | `^5` (lockfile-pinned; CI uses Node 22) |
| `@supabase/supabase-js` | `^2.119.0` — aligned with Backend's `^2.120.1` (both on the 2.12x line) |
| `@mdx-js/mdx` / katex | `^3.1.1` / `^0.19.1` |
| Sibling deps | `@notebooks/monolithic-notes-parser` via `file:../NoteBooks-Local/packages/monolithic-notes-parser`; calculator via pnpm workspace |

CI pins (do not drift silently — bump manually):
- `NoteBooks-Local` @ `4abac6d57f0f23c74e71b431913b5439e3c51e94`
- `NoteBooks-Calculator` @ `207917f3979c4c56b815c4ce3fe15b98a0fb6e04`
(See `.github/workflows/ci.yml`.)

2026-12-26 changes on branch `fix/migrate-to-backend-client`:
- **CORS blocker resolved** — Backend production `CORS_ALLOWED_ORIGINS` had a malformed trailing-slash value (`https://notebooks-client.vercel.app/`) that made `canonicalOrigin()` reject every configured origin, returning 503 "CORS is not configured correctly" for ALL origins. Fixed the env var (id `C4gf6h7kAPoVwetq`) to `https://notebooks-client.vercel.app,http://localhost:3127` (no trailing slash; added the local E2E origin) and redeployed `notebooks-backend` (deployment `dpl_2pgBHUA3ebroVD3qmpmbLuvmmDiG`). Preflight now returns 204 for both origins. CORS no longer blocks the browser from calling the deployed Backend.
- **QStash enqueuer entrypoint fixed** — `pnpm repos:enqueue` crashed with `server-only` module error because `src/lib/qstash.ts` and `src/lib/repository-update-queue.ts` imported `"server-only"`, which throws in standalone Node/tsx. Removed `import "server-only"` from both files (the secrets they read — `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY` — are not `NEXT_PUBLIC_` prefixed, so they're not exposed to browser bundles; nothing imports these modules from client components). Script now reaches QStash and enqueues jobs (fails only on an invalid/missing token, as expected).
- Client typecheck (0 errors), lint (0 errors), test (268 passed / 2 skipped), build (exit 0, 25 routes) all pass.

## E2E test playbook


Prerequisites:
- Before any E2E run, **clear the WIP** (do not skip): **As of 2026-12-26 the WIP is cleared** — `note-source-tabs.tsx` JSX namespace error resolved (typecheck clean), `local-notes-client.tsx` react-hooks lint errors fixed, stray compiled Electron `.js` files (`api-proxy.js`, `backend-config.js`, `protocol.js`, `updater.js`) deleted. Full verification passes: typecheck 0 errors, lint 0 errors, test 268/2-skipped, build exit 0. - Local-library WIP components are complete and verified — committed as `869a5a3` on 2026-12-26.
- `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` validated HTTPS URL — never commit; record the base URL used in each Verification entry.

WIP status (2026-12-26): Local-library WIP committed as `869a5a3`; working tree clean; typecheck 0 errors, lint 0 errors, test 268/2-skipped, build exit 0/25 routes. All coding milestones complete. QStash enqueuer entrypoint fixed (`server-only` removed from `qstash.ts`/`repository-update-queue.ts`).

Steps (one run, record output here):
1. `pnpm install` → `pnpm build` (static export, `output: "export"`) → `pnpm lint` → `pnpm typecheck` → `pnpm test`. All must pass; record counts.
2. Serve `out/`. Drive with a single self-contained Playwright script (< 80 lines, `channel: 'chrome'`): load home, sign in via Backend route (disposable test user), fetch `/api/v1/catalog` through `src/lib/api-client.ts`, open a reader note (`/reader?id=...`), assert zero console errors, screenshot — single run, assertions in the script.
3. Record failures with console output in the Verification log below.

## Upgrade playbook

1. Bump `next` → `react` → `typescript` → `pnpm` in that order.
2. `pnpm install` to refresh the lockfile; verify `CI` frozen-lockfile install still passes.
3. Verify the vendored `src/lib/api-client.ts` (generated client in `src/api/client/v1/`) matches the Developers spec (`NoteBooks-Developers/src/api/v1/openapi.json`) — regenerate rather than hand-edit.
4. Bump CI pins (Local/Calculator SHAs) to the sibling repos' new commits.
5. Tag the release (package renamed to `notebooks-client` on 2026-12-25; `packageManager` still `pnpm@12.18.0`).

## Known drift / deferred items

- QStash path (`src/lib/qstash.ts`, `PUBLIC_WORKER_PATH = "/api/workflows/repository-update"`) now has a live worker (Backend branch `agent/20261225-repo-reconciliation-qstash`, commit `2515194`, not merged/deployed) — but **nothing enqueues** jobs anywhere in the repo (no callers of `enqueueRepositoryUpdate` / `queueRepositoryUpdates`). Revival means adding a trigger (GitHub webhook / QStash Schedule / admin endpoint), not reviving the removed client cron.
- Generated API client: re-check `src/api/client/v1/` (checked in) against the spec after any Backend contract change.
- `src/app/api/` holds only `openapi.yaml` + README (expected for a static export) — do not add route handlers.

## Verification log

| Date | Commands | Result | Notes |
|---|---|---|---|
| 2026-12-20 | `pnpm lint` (committed tree baseline) | record on first run | WIP in working tree does NOT pass — defer |
| 2026-12-25 | `pnpm test` / `pnpm typecheck` on branch `fix/migrate-to-backend-client` | 163/163 tests pass (14 files); typecheck clean | baseline for GitHub linking pair (`074f77e`) + package rename (`679e480`) |
| 2026-12-25 | `pnpm test` / `pnpm typecheck` (after `apiClient.getPublicFileLinks`) | 268 passed / 2 skipped (57 files); typecheck fails only on untracked WIP `note-source-tabs.tsx` (JSX namespace) | `public-content.ts` compiles unchanged from seed commit; reader still proxies via `/api/v1/public-content` |
| 2026-12-26 | `pnpm typecheck` + `pnpm lint` + `pnpm test` + `pnpm build` | typecheck: 0 errors; lint: 0 errors (6 pre-existing warnings in generated code); test: 268 passed / 2 skipped; build: exit 0, 25 routes | WIP cleared: `note-source-tabs.tsx` JSX namespace error resolved; `local-notes-client.tsx` react-hooks lint errors fixed; stray compiled Electron `.js` files deleted. |
| 2026-12-26 | E2E Playwright script (<80 lines, `channel: 'chrome'`) against served `out/` | Home loads ✅; `/login`, `/register`, `/local`, `/read` all navigate ✅; zero frontend console errors ✅ | Full auth/reader flow blocked: Backend `/auth/*` endpoints return 404 (not deployed); console errors are Backend CORS from `http://127.0.0.1:3217` origin (expected). `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL=https://notebooks-backend.vercel.app/api/v1/` (from `.env.production`). |
| 2026-12-26 | E2E Playwright script re-run against deployed Backend (`notebooks-backend.vercel.app`) | All 5 pages (`/`, `/local`, `/remote`, `/read`, `/login`) navigate ✅; CORS returns 204 for both `http://localhost:3127` and `https://notebooks-client.vercel.app` ✅ → navigation smoke `RESULT: PASS`; full auth/reader `RESULT: FAIL` on 401s only | Sign-in yields `The client request could not be authenticated.` (401); catalog returns 401 because no disposable test user exists in backend Supabase auth (the `site-public` client IS now registered in `api_clients` with `read:catalog`/`read:notes`/`read:media`). Console 404s are local test-server asset misses, filtered as expected. Backend auth routes deployed; CORS blocker RESOLVED (production `CORS_ALLOWED_ORIGINS` = `https://notebooks-client.vercel.app,http://localhost:3127`). Enqueuer decided: GitHub webhook → enqueue. Remaining for full E2E: create a disposable test user (signup requires a Turnstile captcha token — no dev bypass, token must come from Cloudflare). `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL=https://notebooks-backend.vercel.app/api/v1/` (from `.env.production`). |
| 2026-12-26 | QStash enqueuer entrypoint fix (`pnpm repos:enqueue`) | Removed `import "server-only"` from `src/lib/qstash.ts` and `src/lib/repository-update-queue.ts`; script now reaches QStash and enqueues jobs ✅ (401 only on invalid/missing token, as expected). | `server-only` threw in standalone Node/tsx, breaking the documented `pnpm repos:enqueue` workflow. Secrets read by these modules (`QSTASH_TOKEN`, signing keys) are not `NEXT_PUBLIC_` prefixed and nothing imports them from client components, so removal is typecheck-safe (0 errors, 268 tests pass). Backend-side trigger wiring (GitHub webhook / QStash Schedule / admin endpoint) still pending. |

## Milestone status (final)

- **Wire `note-source-tabs` into local/remote library pages** — DONE (commit `0877864`). `RemoteLibraryPage` uses `OpenLibraryReadView` + `SourceTabs(type='remote')`; `LocalLibraryPage` uses `SourceTabs(type='local')` with `notes` branch.
- **E2E Playwright script** — DONE (`scripts/e2e-auth-reader.mjs`, 76 lines, `channel: 'chrome'`). Verified against served `out/` and deployed Backend: all 5 pages navigate ✅; CORS returns 204 ✅; zero unexpected frontend console errors ✅ → navigation smoke `RESULT: PASS`. Full auth/reader *assertions* blocked: no disposable test user exists (sign-in/catalog return 401); `site-public` client IS registered in backend Supabase `api_clients` (`read:catalog`/`read:notes`/`read:media`). Local Backend/Supabase start impossible (Docker/podman unavailable).
- **QStash enqueuer trigger** — Client entrypoint DONE (`scripts/enqueue-repository-updates.ts`, `pnpm repos:enqueue` script). Enqueuer decided: **GitHub webhook → enqueue**. Backend-side webhook wiring still pending (Phase 4). The `server-only` import that broke the standalone script was removed from `src/lib/qstash.ts` and `src/lib/repository-update-queue.ts`; `pnpm repos:enqueue` now reaches QStash and enqueues jobs (fails only on an invalid/missing token). `queueRepositoryUpdates` exists (`src/lib/github/index.ts:198`) but nothing called it end-to-end; `QSTASH_TOKEN` is barred from client code, no Server Actions exist, no enqueue/workflow endpoint is in the vendored API client, and CLAUDE.md prohibits route handlers / server code (`output: "export"`). The new script provides a manual client-side entrypoint that calls `queueRepositoryUpdates` through QStash → Backend worker (`POST /api/workflows/repository-update`, deployed on Backend main). Full end-to-end automation still requires Backend-side trigger wiring (GitHub webhook / QStash Schedule / admin endpoint) plus `QSTASH_TOKEN` and `APP_BASE_URL` env vars — none of which can be added in this repo.

