# NoteBooks-Client — agent guide

Static export of the NoteBooks reader. Talks only to `/api/v1` via `src/lib/api-client.ts` (vendored generated client in `src/api/client/v1/`).

- **Do not commit the working tree as-is** (2026-12-21): the Local-library WIP (`src/lib/local-*/`, `src/components/local-notes-client.tsx`, etc.) and the stray compiled Electron `.js` files at repo root are NOT to be committed here. Current state (2026-12-25): full vitest suite passes (268 passed / 2 skipped); `pnpm typecheck` fails only on the untracked WIP file `src/components/note-source-tabs.tsx` (JSX namespace). `src/lib/public-content.ts` compiles and is unchanged from its seed commit. See `INEEDHELPCLIENT.md` and `PLAN.md`. GitHub-linking WIP was committed separately on branch `fix/migrate-to-backend-client` (`074f77e`, package renamed `notebooks-client` in `679e480`) — the Local-library WIP (`src/lib/local-*/`, `src/components/local-notes-client.tsx`, etc.) and the stray compiled Electron `.js` files at repo root are NOT to be committed here.
- Do not add route handlers or server code — this is `output: "export"`. `src/app/api/` holds only `openapi.yaml` + README.
- Frozen pins: `pnpm@12.18.0`, node >= 20.9.0, next 16.4.6, react ^19.3.1. CI pins NoteBooks-Local @ `4abac6d` and NoteBooks-Calculator @ `207917f3` — bump manually with each sibling move.
- Never commit `.env.local` / `.env.production` (placeholders only in `.env.example`).
- `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` validated HTTPS URL — never commit; record the base URL used in each Verification entry.
- `apiClient.getPublicFileLinks(group)` (2026-12-25): returns the Backend's per-group file tree decorated with `ref` (commitSha else branch), `rawUrl` (raw.githubusercontent.com) and `blobUrl`, so the Client can fetch files directly from GitHub instead of proxying via `/api/v1/public-content`. Reader paths still go through the proxy; wiring the reader to `rawUrl` + sha-verification is the follow-up (tracked in `PLAN.md`).
- Study notes do not live here. Workspace plan home: [`../plans/INDEX.md`](../plans/INDEX.md). Playbook: [`PLAN.md`](./PLAN.md).
- Branch policy: `main` is production; use task branches. Never push unreviewed WIP.
