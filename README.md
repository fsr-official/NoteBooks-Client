# NoteBooks Client

The v2.6 static website client, seeded from NoteBooks-Framework commit
`09aa6d669b8da56e9e699a9bda282603971e9978`. The Framework repository remains
the production and rollback target and is not modified by this project.

The Client will serve static assets and use the separately hosted
NoteBooks-Backend API for runtime data. Its API origin is a public build-time
configuration value; do not put credentials or privileged service keys in
this repository or its browser bundle.

This repository is local-only during the current v2.6 work. No Git remote,
Vercel project, production domain, or deployment is configured.

Use pnpm, matching the Framework source. See `AGENTS.md` for the required
Next.js documentation workflow before changing Next.js behavior.
