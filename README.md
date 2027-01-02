# NoteBooks Client

The v2.x static website client. Built as a fully static export
(`output: "export"`); all runtime data comes from the separately hosted
NoteBooks-Backend API, whose origin is a public build-time configuration
value. Do not put credentials or privileged service keys in this repository
or its browser bundle.

`NoteBooks-Framework` is disabled (2027-01) and is not a rollback target —
the Backend and this repository are the production path. (This client was
seeded from a Framework commit, but nothing here should depend on it.)

Hosted as a static export; talks to `https://notebooks-backend.vercel.app`.
The GitHub remote is `fsr-official/NoteBooks-Client`; `main` is production,
so use task branches and never push unreviewed WIP.

Use pnpm, matching the rest of the workspace. See `AGENTS.md` for the
required Next.js documentation workflow before changing Next.js behavior,
`CLAUDE.md` for the agent guide, and `PLAN.md` for the E2E playbook.
