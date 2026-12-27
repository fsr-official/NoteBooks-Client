# NoteBooks-Client — plan & end-to-end playbook

**Repo:** `fsr-official/NoteBooks-Client` (submodule/gitlink of the workspace root)
**Branch:** `fix/migrate-to-backend-client`
**HEAD:** `2c2c407 fix(client): remove server-only import blocking QStash enqueuer entrypoint`
**Ahead of origin/main:** 12 unpushed commits (branch policy: never push unreviewed WIP)
**Working tree:** clean except untracked `CLIENT.md`
**Remote:** origin `git@github-fsr:fsr-official/fsr-official/NoteBooks-Client.git`

## Purpose

Browser reader, static export (`output: "export"`). Talks only to `NoteBooks-Backend` `/api/v1` via the vendored generated client `src/lib/api-client.ts`. No direct Supabase dependency. Desktop/mobile shell is `NoteBooks-App`, not this repo.

## Aligned versions matrix (recorded 2026-12-26)

| Field | Value |
|---|---|
| package / version | `notebooks-client@0.1.0` (renamed from the stale `notebooks-framework-v2`; rename already applied) |
| packageManager | `pnpm@12.18.0` |
| node (engines) | `>=20.9.0` |
| next / react | `16.4.6` / `^19.3.1` |
| typescript | `^5` |
| build | static export, `next.config.js` `output: "export"` |
| lockfile | `pnpm-lock.yaml` |
| generated client | `src/lib/api-client.ts` (28.4 KB) generated from the NoteBooks-Developers OpenAPI spec — verify against `NoteBooks-Developers/app/api/openapi.yaml` on each contract change |
| CI sibling pins | `NoteBooks-Local@4abac6d`, `NoteBooks-Calculator@207917f3` — bump on each sibling repo move |

## State snapshot

- Committed tree: CI-green.
- Working-tree WIP (Supabase → Backend port): previously reported as a botched port with `src/lib/public-content.ts` syntactically invalid and 19 failing tests. Last recorded run (commit `869a5a3`, 2026-12-26): typecheck passes, vitest 268 passed / 2 skipped, build green. Re-verify before merging — do not trust memory.
- WIP must not be merged until `public-content.ts` compiles and the full vitest suite passes. This WIP is **left untouched in this pass** (only planned here).
- Client-side enqueue wiring complete: `postGithubRepoEnqueue` in `src/lib/api-client.ts` (commit `96b1b87`), "Reconcile now" button in `src/components/github-repo-picker.tsx`, admin enqueue page (`src/app/admin/enqueue/page.tsx`). Phase 4 client items complete in the working tree: webhook registration UI (`getGithubRepoWebhook`/`postGithubRepoWebhook` + register button), navigation link to `/admin/enqueue` from account settings, and client-side admin protection on `/admin/enqueue`. Full suite: typecheck clean, lint 0 errors, vitest 294 passed / 2 skipped, build green with 26 routes incl. `/admin/enqueue`.
- Client E2E Playwright navigation smoke: last recorded PASS (all 5 pages, no unexpected console errors).
- Full auth/reader E2E flow: **BLOCKED** on Supabase Auth captcha — `/api/v1/auth/login` returns 401 without a `captcha_token`, signup requires a Turnstile token with no dev bypass, no disposable test user exists. Infrastructure/config decision required (see `TODOME.md` item 2 at workspace root).
- Cron: `.github/workflows/repository-reconciliation.yml` removed (Backend never implemented `/api/cron/repository-reconciliation`; it was a Framework-only leftover). Only `ci.yml` remains.
- Untracked `CLIENT.md` in the working tree — decide whether to keep/remove; not part of this pass.

## End-to-end testing playbook

Precondition: WIP port repaired (typecheck + vitest green) — do not merge until then.

1. `pnpm install` → `pnpm build` (static export) → `pnpm typecheck` → `pnpm test`.
2. With Backend running (local or staging): serve `out/`, drive with a self-contained Playwright script (< 80 lines, `channel: 'chrome'`): load home, sign in via Backend route (disposable test user), fetch `/api/v1/catalog` through `src/lib/api-client.ts`, render a note (`/reader?id=...`), assert zero console errors, screenshot — single run, assertions in the script.
3. Env matrix: `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` must be a validated HTTPS URL — never commit; record in this PLAN.md.
4. Lint (`pnpm lint`), typecheck, vitest suite.
5. Sign-off: record results in the Verification section below.

## Upgrade playbook

Bump sequence: `next` → `react` → `typescript` → `pnpm`.
1. `pnpm install` (refresh lockfile), verify frozen lockfile in CI.
2. Regenerate / verify the generated OpenAPI client from the NoteBooks-Developers spec.
3. Bump CI sibling pins (`NoteBooks-Local`, `NoteBooks-Calculator`), bump `packageManager` field, tag release.

## Deferred items

- Repair of `src/lib/public-content.ts` — explicitly deferred to a future execution phase; only planned here.
- Full auth/reader E2E — blocked on Supabase captcha/test-user decision.
- Untracked `CLIENT.md` — keep or remove, owner's call.

## Verification

| Check | Command | Result |
|---|---|---|
| typecheck | `cd NoteBooks-Client && pnpm typecheck` | passes (verified 2026-12-27) |
| tests | `cd NoteBooks-Client && pnpm test` | 294 passed / 2 skipped (verified 2026-12-27) |
| build | `cd NoteBooks-Client && pnpm build` | green, 26 routes incl. /admin/enqueue (verified 2026-12-27) |
| lint | `cd NoteBooks-Client && pnpm lint` | passes, 0 errors (6 pre-existing warnings in generated code; verified 2026-12-27) |
| E2E smoke | self-contained Playwright script, `channel: 'chrome'` | PASS (last recorded; re-verify against running Backend) |
