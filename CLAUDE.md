# NoteBooks-Client — agent guide

Static export of the NoteBooks reader. Talks only to `/api/v1` via `src/lib/api-client.ts` (vendored generated client in `src/api/client/v1/`; the untracked canonical spec rewrite sits at `src/api/v1/openapi.json` — see workspace `TODOME.md` #4 before touching it).

- **Do not commit the working tree as-is.** As of 2027-01-02 the only untracked item is `src/api/v1/openapi.json` (contract rewrite, decision pending). Everything else is committed on `main`. The historical Local-library WIP (`src/lib/local-*/`, `src/components/local-notes-client.tsx`) is committed; stray compiled artifacts must never be committed here.
- Do not add route handlers or server code — this is `output: "export"`. `src/app/api/` holds only spec/README files.
- Frozen pins: `pnpm@12.18.0`, node >= 20.9.0, next 16.4.6, react ^19.3.1. CI pins NoteBooks-Local @ `4abac6d` and NoteBooks-Calculator @ `207917f3` — bump manually with each sibling move.
- Never commit `.env.local` / `.env.production` (placeholders only in `.env.example`).
- `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` validated HTTPS URL — never commit; record the base URL used in each Verification entry.
- `apiClient.getPublicFileLinks(group)` (2026-12-25): returns the Backend's per-group file tree decorated with `ref` (commitSha else branch), `rawUrl` (raw.githubusercontent.com) and `blobUrl`, so the Client can fetch files directly from GitHub instead of proxying via `/api/v1/public-content`. Reader paths still go through the proxy; wiring the reader to `rawUrl` + sha-verification is the follow-up (tracked in `PLAN.md`).
- Study notes do not live here. Workspace design: [`../DESIGN.md`](../DESIGN.md). Playbook: [`PLAN.md`](./PLAN.md).
- Branch policy: `main` is production; use task branches. Never push unreviewed WIP.
- Framework is disabled (do not copy from it); the Backend is the only service holding secrets.
