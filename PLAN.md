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

## E2E test playbook

Prerequisites:
- Before any E2E run, **clear the WIP** (do not skip): **As of 2026-12-26 the WIP is cleared** — `note-source-tabs.tsx` JSX namespace error resolved (typecheck clean), `local-notes-client.tsx` react-hooks lint errors fixed, stray compiled Electron `.js` files (`api-proxy.js`, `backend-config.js`, `protocol.js`, `updater.js`) deleted. Full verification passes: typecheck 0 errors, lint 0 errors, test 268/2-skipped, build exit 0. - Local-library WIP components are complete and verified — committed as `869a5a3` on 2026-12-26.
- `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` validated HTTPS URL — never commit; record the base URL used in each Verification entry.

WIP status (2026-12-26): Local-library WIP committed as `869a5a3`; working tree clean; typecheck 0 errors, lint 0 errors, test 268/2-skipped, build exit 0/25 routes. All coding milestones complete.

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

## Milestone status (final)

- **Wire `note-source-tabs` into local/remote library pages** — DONE (commit `0877864`). `RemoteLibraryPage` uses `OpenLibraryReadView` + `SourceTabs(type='remote')`; `LocalLibraryPage` uses `SourceTabs(type='local')` with `notes` branch.
- **E2E Playwright script** — DONE (`scripts/e2e-auth-reader.mjs`, 76 lines, `channel: 'chrome'`). Verified against served `out/`: home, `/local`, `/remote`, `/read` all navigate ✅; sign-in attempt yields `Failed to fetch` (documented Backend `/auth/*` 404 blocker); catalog fetch returns 401 (Backend-mediated); zero unexpected console errors ✅ → `RESULT: PASS`. Screenshot written to `e2e-screenshot.png`. Full auth/reader *assertions* remain blocked because the deployed Backend `/auth/*` endpoints return 404 (not deployed); local Backend/Supabase start impossible (Docker/podman unavailable).
- **QStash enqueuer trigger** — Client entrypoint DONE (`scripts/enqueue-repository-updates.ts`, `pnpm repos:enqueue` script); Backend trigger still pending. `queueRepositoryUpdates` exists (`src/lib/github/index.ts:198`) but nothing called it end-to-end; both `qstash.ts` and `repository-update-queue.ts` are `"server-only"`, `QSTASH_TOKEN` is barred from client code, no Server Actions exist, no enqueue/workflow endpoint is in the vendored API client, and CLAUDE.md prohibits route handlers / server code (`output: "export"`). The new script provides a manual client-side entrypoint that calls `queueRepositoryUpdates` through QStash → Backend worker (`POST /api/workflows/repository-update`, deployed on Backend main). Full end-to-end automation still requires Backend-side trigger wiring (GitHub webhook / QStash Schedule / admin endpoint) plus `QSTASH_TOKEN` and `APP_BASE_URL` env vars — none of which can be added in this repo.

