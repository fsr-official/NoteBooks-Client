# Client enqueue wiring — SUPERSEDED (2027-01)

This document described the 2026-12 client ↔ backend enqueue contract:

- `POST /api/v1/github/repos/[owner]/[repo]/enqueue` (user-scoped enqueue onto QStash shards),
- `GET/POST /api/v1/github/repos/[owner]/[repo]/webhook` (register/inspect the GitHub webhook),
- `POST /api/workflows/repository-update` (QStash worker on the Backend).

**All of these Backend routes and the QStash worker were deleted in the 2027-01 webhook redesign.** The current Backend (`/api/webhooks/github`) verifies a per-repo HMAC secret from `github_webhook_secrets` and returns `202 changed` / `200 unchanged`; it enqueues nothing and rebuilds nothing (open design gap — workspace `TODOME.md` #6).

Consequences for this repo:

- `apiClient.postGithubRepoEnqueue(owner, repo, branch, accessToken)` and the "Reconcile now" buttons / `/admin/enqueue` page call endpoints that no longer exist — currently dead code paths. Keep or remove per the TODOME #6 decision.
- The webhook registration flow now happens in the **Backend admin panel** (`/admin`): register a repo → receive a per-repo `whsec_*` → paste it into the repo's GitHub webhook settings. No client involvement.
- `github-repo-picker.tsx` "Register webhook" button (`getGithubRepoWebhook`/`postGithubRepoWebhook`) calls the removed registration endpoints — also dead until the flow is re-decided.

For the current picture see [`../DESIGN.md`](../DESIGN.md) at the workspace root and [`../NoteBooks-Backend/CLIENT.md`](../NoteBooks-Backend/CLIENT.md) (also obsolete). This file is kept only as a historical pointer and may be deleted.
