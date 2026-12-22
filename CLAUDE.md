# NoteBooks-Client — agent guide

Static export of the NoteBooks reader. Talks only to `/api/v1` via `src/lib/api-client.ts` (vendored generated client in `src/api/client/v1/`).

- **Do not commit the working tree as-is** (2026-12-21): the Supabase→Backend port is mid-flight and `src/lib/public-content.ts` is syntactically invalid (7 TS errors); ~19 tests fail. Track the repair as a separate task; see `INEEDHELPCLIENT.md` and `PLAN.md`.
- Do not add route handlers or server code — this is `output: "export"`. `src/app/api/` holds only `openapi.yaml` + README.
- Frozen pins: `pnpm@12.18.0`, node >= 20.9.0, next 16.4.6, react ^19.3.1. CI pins NoteBooks-Local @ `4abac6d` and NoteBooks-Calculator @ `207917f3` — bump manually with each sibling move.
- Never commit `.env.local` / `.env.production` (placeholders only in `.env.example`).
- `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` validated HTTPS URL — never commit; record the base URL used in each Verification entry.
- Study notes do not live here. Workspace plan home: [`../plans/INDEX.md`](../plans/INDEX.md). Playbook: [`PLAN.md`](./PLAN.md).
- Branch policy: `main` is production; use task branches. Never push unreviewed WIP.
