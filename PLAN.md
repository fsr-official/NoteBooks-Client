# NoteBooks-Client — plan & end-to-end playbook

**Repo:** `fsr-official/NoteBooks-Client` (standalone Git repo at `NoteBooks-Client/` in the workspace)
**Branch:** `main` — pushed, clean of tracked modifications (only untracked `src/api/v1/openapi.json`, decision pending)
**Purpose:** browser reader, static export (`output: "export"`). Talks only to NoteBooks-Backend `/api/v1` via `src/lib/api-client.ts`. No direct Supabase dependency. Desktop/mobile shell is `NoteBooks-App`, not this repo.

## Aligned versions matrix (recorded 2026-12-26)

| Field | Value |
|---|---|
| package / version | `notebooks-client@0.1.0` |
| packageManager | `pnpm@12.18.0` |
| node (engines) | `>=20.9.0` |
| next / react | `16.4.6` / `^19.3.1` |
| typescript | `^5` |
| build | static export, `next.config.ts` `output: "export"` |
| lockfile | `pnpm-lock.yaml` |
| generated client | `src/lib/api-client.ts` generated from the NoteBooks-Developers OpenAPI spec — which spec (tracked vs rewrite) is undecided; see workspace `TODOME.md` #4 |
| CI sibling pins | `NoteBooks-Local@4abac6d`, `NoteBooks-Calculator@207917f3` — bump on each sibling repo move |

## State snapshot

- Committed tree: CI-green. Phase 4 client items are complete on `main`: webhook registration UI (`getGithubRepoWebhook`/`postGithubRepoWebhook` + register button in `github-repo-picker.tsx`), navigation link to `/admin/enqueue`, admin protection on `/admin/enqueue`, post-enqueue wiring (`apiClient.postGithubRepoEnqueue`).
- The Backend webhook redesign (per-repo `github_webhook_secrets`) does not require any client changes; the client enqueue helpers now call endpoints that no longer exist — **the enqueue contract is obsolete**; the "Reconcile now" buttons / admin enqueue page are dead ends until the Backend re-adds an enqueue path (see workspace `TODOME.md` #6).
- Full auth/reader E2E flow: **BLOCKED** on Supabase Auth captcha — `/api/v1/auth/login` returns 401 without a `captcha_token`; no disposable test user exists. Infrastructure/config decision required (workspace `TODOME.md` #2).
- Untracked `src/api/v1/openapi.json` (contract rewrite) — owner decision (workspace `TODOME.md` #4). Do not re-copy one spec over the other until decided.

## End-to-end testing playbook

Precondition: committed tree green (`pnpm install` → `pnpm build` → `pnpm typecheck` → `pnpm test`).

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

- Full auth/reader E2E — blocked on Supabase captcha/test-user decision (workspace `TODOME.md` #2).
- OpenAPI canonical vs rewrite decision (workspace `TODOME.md` #4).
- Reader direct-to-GitHub wiring via `getPublicFileLinks(group)` (`rawUrl` + sha-verification) — follow-up, untouched.
- Whether to keep `/admin/enqueue` UI given the obsolete enqueue contract — owner call (TODOME #6 dependent).

## Verification

| Check | Command | Result |
|---|---|---|
| typecheck | `cd NoteBooks-Client && pnpm typecheck` | passes (verified 2026-12-27) |
| tests | `cd NoteBooks-Client && pnpm test` | 294 passed / 2 skipped (verified 2026-12-27) |
| build | `cd NoteBooks-Client && pnpm build` | green, 26 routes incl. /admin/enqueue (verified 2026-12-27) |
| lint | `cd NoteBooks-Client && pnpm lint` | passes, 0 errors (6 pre-existing warnings in generated code; verified 2026-12-27) |
| E2E smoke | self-contained Playwright script, `channel: 'chrome'` | PASS (last recorded; re-verify against running Backend) |
