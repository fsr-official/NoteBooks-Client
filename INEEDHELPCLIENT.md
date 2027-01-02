# INEEDHELPCLIENT — concerns on this client repo (RESOLVED)

Prepared while trying to make CI and the reconciliation cron green. **Every
item below is resolved as of 2026-12-27** — kept only as a historical record.

## 1. The repository reconciliation cron is a zombie — RESOLVED

The zombie workflow `.github/workflows/repository-reconciliation.yml` was
**deleted** (2026-12-26 commit). It POSTed to
`/api/cron/repository-reconciliation`, which the Backend never implemented.
Only `.github/workflows/ci.yml` remains.

The follow-on design (GitHub webhook → per-repo HMAC secret →
`/api/webhooks/github` on the Backend) is implemented — see workspace
`DESIGN.md`. Note the current webhook only acknowledges the push; it does
not rebuild anything (workspace `TODOME.md` #6).

## 2. Uncommitted WIP (Supabase→Backend port) is broken and will break CI again — RESOLVED

`src/lib/public-content.ts` was repaired (or re-seeded); the committed tree
compiles and the suite passes (268 passed / 2 skipped, verified 2026-12-26,
later 294 passed / 2 skipped per `PLAN.md`). CI is green.

## 3. Pin maintenance for CI — STILL TRUE

`.github/workflows/ci.yml` pins
- `NoteBooks-Local` @ `4abac6d`
- `NoteBooks-Calculator` @ `207917f3`

These must be bumped manually when those repos move, exactly like
`calculator-source.json`'s pinned commit. A silent drift here would give stale
CI.

## 4. Deleted/kept code during CI repair — historical

- Deleted `src/lib/desmos-api.ts` + its test: it was dead code (zero importers).

## 5. Local dev footguns — STILL TRUE

- Global pnpm config (`~/.config/pnpm/config.yaml`) sets `ignoreScripts: true`,
  which hides `allowBuilds` enforcement locally — CI fails on a fresh
  strict install even though local installs "pass". Worth knowing when debugging.
- `.env.production` exists locally (untracked) — never commit it.
  `.env.example` contains placeholders only (tracked).
- Never `git add -A` or `git stash` without reviewing — the only known
  untracked file today is `src/api/v1/openapi.json` (contract rewrite, decision
  pending — workspace `TODOME.md` #4).
