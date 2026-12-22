# NoteBooks-Client — operating playbook

**State (2026-12-20):** `main` @ `1c320c7` — CI green on the committed tree. **Do not merge the working tree as-is** (see WIP below). Workspace plan home: [`../plans/INDEX.md`](../plans/INDEX.md).

## State snapshot

- Static export (`output: "export"`, `next.config.ts`). Routes are statically known at build time; reader fetches note data at runtime via the Backend (`/reader?id=...`).
- Repo is **mid Supabase → Backend port**. Committed tree is green; working tree is broken — do not `git add -A` or commit without review.
- `INEEDHELPCLIENT.md` (untracked) lists the outstanding issues: a botched `src/lib/public-content.ts` (7 TS errors, infinite recursion), ~19 failing tests, and a daily cron that hit a non-existent Backend endpoint.
- The repository-reconciliation cron workflow (`.github/workflows/repository-reconciliation.yml`) was **removed on 2026-12-20**. The Backend does not have `/api/cron/repository-reconciliation` or `/api/workflows/repository-update` — if the reconciliation sweep is revived, the Backend must implement it first.

## Versions / pins

| Key | Value |
|---|---|
| Package | `notebooks-framework-v2` (stale name — planned rename to `notebooks-client` at next release) |
| Version | `0.1.0` |
| packageManager | `pnpm@12.18.0` (engines: node >= 20.9.0) |
| next | `16.4.6` |
| react | `^19.3.1` |
| typescript | `^5` (lockfile-pinned; CI uses Node 22) |
| `@supabase/supabase-js` | `^2.119.0` — **mismatched with Backend's `2.100.0`**; reconcile before Supabase work begins |
| `@mdx-js/mdx` / katex | `^3.1.1` / `^0.19.1` |
| Sibling deps | `@notebooks/monolithic-notes-parser` via `file:../NoteBooks-Local/packages/monolithic-notes-parser`; calculator via pnpm workspace |

CI pins (do not drift silently — bump manually):
- `NoteBooks-Local` @ `4abac6d57f0f23c74e71b431913b5439e3c51e94`
- `NoteBooks-Calculator` @ `207917f3979c4c56b815c4ce3fe15b98a0fb6e04`
(See `.github/workflows/ci.yml`.)

## E2E test playbook

Prerequisites:
- Before any E2E run, **repair the WIP** (do not skip): `src/lib/public-content.ts` must compile; the failing vitest suite must pass; `src/app/account/github/page.tsx`, `src/components/github-repo-picker.tsx` must be reviewed and committed or discarded. Track owner + target date in this section.
- `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` validated HTTPS URL — never commit; record the base URL used in each Verification entry.

Steps (one run, record output here):
1. `pnpm install` → `pnpm build` (static export, `output: "export"`) → `pnpm lint` → `pnpm typecheck` → `pnpm test`. All must pass; record counts.
2. Serve `out/`. Drive with a single self-contained Playwright script (< 80 lines, `channel: 'chrome'`): load home, sign in via Backend route (disposable test user), fetch `/api/v1/catalog` through `src/lib/api-client.ts`, open a reader note (`/reader?id=...`), assert zero console errors, screenshot — single run, assertions in the script.
3. Record failures with console output in the Verification log below.

## Upgrade playbook

1. Bump `next` → `react` → `typescript` → `pnpm` in that order.
2. `pnpm install` to refresh the lockfile; verify `CI` frozen-lockfile install still passes.
3. Verify the vendored `src/lib/api-client.ts` (generated client in `src/api/client/v1/`) matches the Developers spec (`NoteBooks-Developers/src/api/v1/openapi.json`) — regenerate rather than hand-edit.
4. Bump CI pins (Local/Calculator SHAs) to the sibling repos' new commits.
5. Update the `packageManager` field and the `notebooks-framework-v2` package name at the next release; tag the release.

## Known drift / deferred items

- QStash path (`src/lib/qstash.ts`, `PUBLIC_WORKER_PATH = "/api/workflows/repository-update"`) is dead without the cron/Backend endpoint — defer to Backend implementation, do not revive locally.
- Generated API client: re-check `src/api/client/v1/` (checked in) against the spec after any Backend contract change.
- `src/app/api/` holds only `openapi.yaml` + README (expected for a static export) — do not add route handlers.

## Verification log

| Date | Commands | Result | Notes |
|---|---|---|---|
| 2026-12-20 | `pnpm lint` (committed tree baseline) | record on first run | WIP in working tree does NOT pass — defer |
| | | | |
