# NoteBooks-Client — Project Summary

**Last updated:** 2026-12-22  
**Current branch:** main (CI green at `1c320c7`)  
**Working tree:** Repaired WIP (Supabase→Backend port completed in-session)

---

## What this is

NoteBooks-Client is a **static export** Next.js 16 application (React 19, TypeScript) — a reader/front-end for the NoteBooks ecosystem. It has **no server code**; all API/auth/rate-limiting/AI concerns are mediated through **NoteBooks-Backend** (sibling repo at `../NoteBooks-Backend`) via a vendored generated client in `src/api/client/v1/`.

- **Output:** `output: "export"` → static `out/` directory
- **API base URL:** `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` (validated HTTPS, e.g. `https://notebooks-backend.vercel.app/api/v1/`)
- **No API routes** — `src/app/api/` contains only `openapi.yaml` + README

---

## Key features (working)

| Area | Implementation |
|------|----------------|
| **Reader** | `/read?owner=...&repo=...&path=...` — markdown + LaTeX (KaTeX), PDF.js, precompiled HTML cache |
| **Chat** | Real-time public rooms via Backend `/api/v1/chat` (polling + SSE) |
| **Auth** | Email/password + GitHub OAuth via Backend `/api/v1/auth/*`; session in localStorage |
| **AI Assistant** | Groq chat (PDF + reader context) via Backend `/api/v1/ai` |
| **Graphing** | NoteBooks-Calculator (Desmos replacement) workspace at `/workspace` |
| **Public indexes** | Cached repository/file trees via Upstash Redis (Backend-mediated) |
| **Admin** | Role-gated routes (`requireAdmin`) backed by Backend session verification |

---

## Tech stack (pinned)

| Package | Version |
|---------|---------|
| Next.js | 16.4.6 (Turbopack) |
| React / React DOM | ^19.3.1 |
| TypeScript | ^5.8.2 |
| pnpm | 12.18.0 (workspace) |
| Node | >= 20.9.0 |

**Frozen CI pins** (bump manually with each sibling move):
- NoteBooks-Local @ `4abac6d57f0f23c74e71b431913b5439e3c51e94` (provides `@notebooks/monolithic-notes-parser`)
- NoteBooks-Calculator @ `207917f3979c4c56b815c4ce3fe15b98a0fb6e04` (workspace pkg `notebooks-graphing-calculator`)

---

## Verification status (2026-12-22)

| Check | Result |
|-------|--------|
| `pnpm typecheck` (`tsc --noEmit`) | ✅ 0 errors |
| `pnpm test` (vitest) | ✅ 268 passed, 2 skipped |
| `pnpm lint` (eslint) | ✅ 0 errors (6 warnings) |
| `pnpm build` (static export) | ✅ exit 0, 72 routes prerendered |
| E2E smoke (Playwright, headless Chrome) | ✅ 0 page errors, 6 console errors (CORS from Backend) |

**Backend status:** Deployed Backend (`notebooks-backend.vercel.app`) predates this frontend — `/auth/*` and `/public-indexes/*` return 404/503. Frontend builds and runs; auth/reader flows are blocked by Backend lag.

---

## Notable files (repaired this session)

| File | Change |
|------|--------|
| `src/lib/public-index-cache.ts` | Restored from HEAD (Upstash Redis client) |
| `src/lib/upstash-public-index-store.ts` | Restored from HEAD |
| `src/lib/supabase/admin.ts` | Restored from HEAD (stub throws on use) |
| `src/lib/turnstile-policy.ts` | Restored from HEAD (test keys, validation) |
| `src/lib/turnstile-verification.ts` | Restored from HEAD (Cloudflare verify) |
| `src/lib/groq-chat.ts` | Restored from HEAD (Supabase RPC + Redis rotation) |
| `src/lib/api-telemetry.ts` | Restored from HEAD (Supabase RPC telemetry) |
| `src/lib/admin-audit.ts` | Restored from HEAD (Supabase insert) |
| `src/lib/public-content-route.ts` | Restored from HEAD (catalog read) |
| `src/lib/authenticated-account.ts` | Rewritten for Backend `/auth/me` + role from `app_metadata` |
| `src/lib/admin-access.ts` | Import `AuthenticatedAccount` type |
| `src/components/account-auth.tsx` | Backend-native auth flow (login/signup/GitHub OAuth) |
| `src/components/auth-callback.tsx` | Backend session bind, no Supabase exchange |
| `src/components/auth-captcha.tsx` | Runtime config from Backend `/auth/captcha` |
| `src/components/chat-room.tsx` | Storage-event sign-in sync |
| `src/components/notebook-workspace.tsx` | Storage-event session check, dropped dead code |
| `src/components/account-setup.tsx` | Backend profile + password set |
| `src/lib/auth-client.ts` | New: Backend-native session helpers |
| `src/lib/auth-captcha.ts` | New: Runtime captcha config fetch |
| `next.config.ts` | Restored `NOTEBOOKS_BUILD_ID` override |
| `.env.example` | Removed Supabase/Turnstile public keys |
| `.github/workflows/repository-reconciliation.yml` | **Deleted** (zombie cron — endpoint never existed in Backend at the time; Backend now serves `POST /api/workflows/repository-update`, merged 2026-12-25 as `2515194`) |
| `src/lib/desmos-api.ts` + test | **Deleted** (dead code, replaced by Calculator) |
| `src/api/client/v1/*.ts` | Dropped `.js` extensions for Turbopack |

---

## Remaining WIP / known drift

- `src/app/account/github/page.tsx` + `src/components/github-repo-picker.tsx` — new GitHub repo picker UI (untracked, needs review)
- Backend contract lag: `/auth/login`, `/auth/signup`, `/auth/captcha`, `/public-indexes/*` are now implemented in the Backend (verified 2026-12-25); client migration to them is still partial
- `src/lib/qstash.ts` — `PUBLIC_WORKER_PATH = "/api/workflows/repository-update"` (Backend endpoint exists since 2026-12-25, but nothing enqueues jobs yet — no webhook/QStash Schedule/admin trigger decided)
- `src/lib/public-content.ts` — restored to HEAD; original WIP backed up at `/tmp/public-content.wip.ts`
- 6 lint warnings (unused vars in generated client + auth-client)