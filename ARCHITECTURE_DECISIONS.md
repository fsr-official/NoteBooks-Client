# Architecture Decision Records — NoteBooks-Client

**Conventions:** Each ADR records a significant architectural choice. Status: `accepted` | `superseded` | `deferred`. Date = decision date.

---

## ADR-001: Static Export — No Server Code in Client

**Date:** 2026-12-20 (pre-existing)  
**Status:** accepted

**Decision:** `next.config.ts` uses `output: "export"`. The client is a pure static site served from `out/`. No route handlers, no middleware, no server components with data fetching. `src/app/api/` holds only the OpenAPI spec (`openapi.yaml`) and a README.

**Rationale:**
- Simpler deployment (any static host, Vercel static, CDN)
- Clear separation: all server logic lives in **NoteBooks-Backend**
- Avoids Next.js server runtime complexity, cold starts, edge/runtime confusion

**Consequences:**
- Auth, rate-limiting, AI, catalog sync, admin audit — all via Backend HTTP
- `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` must be a valid HTTPS URL (validated at build)
- No `getServerSideProps`, `getStaticProps` with DB access, or API routes
- CI builds must run `pnpm build` → serve `out/` for E2E

---

## ADR-002: Backend-Mediated Everything (Supabase Port)

**Date:** 2026-12-21 (in-flight, completed in-session 2026-12-22)  
**Status:** accepted

**Decision:** Remove all direct Supabase client usage from the client. The Backend owns the Supabase project; the client talks only to Backend `/api/v1/*`.

**Changes made:**
| Before (Supabase direct) | After (Backend-mediated) |
|--------------------------|--------------------------|
| `@supabase/supabase-js` browser client | `src/lib/api-client.ts` (generated) |
| `createSupabaseAdminClient()` (service role) | Backend admin endpoints (`/api/v1/admin/*`) |
| `TURNSTILE_SECRET_KEY` in client env | Backend verifies Turnstile (`/api/v1/turnstile/verify`) |
| Groq key rotation via Supabase RPC + Redis | Backend owns key slots + rate limits |
| Public index cache via Upstash Redis | Backend serves `/public-indexes/*` (client cache is read-only) |
| QStash worker at `/api/workflows/repository-update` | Backend owns workflow endpoints |

**Migration pattern (applied per-module):**
1. Restore HEAD version of the module (working Supabase code)
2. Replace Supabase calls with `apiClient.*` calls
3. Update types to match Backend response shapes
4. Rewrite tests to mock `fetch` against Backend contract (see `test/mdx-feature-flag.test.ts`)
5. Delete dead Supabase-only modules (`src/lib/desmos-api.ts`, `src/lib/supabase/browser.ts`)

**Exceptions (kept for now):**
- `src/lib/supabase/admin.ts` — stub that throws on use; callers must migrate
- `src/lib/public-content-route.ts` — reads public indexes via `readPublicIndex` (Upstash), not Supabase

---

## ADR-003: Generated API Client (Vendored, Not Regenerated in CI)

**Date:** 2026-12-20 (pre-existing)  
**Status:** accepted

**Decision:** The OpenAPI-generated client in `src/api/client/v1/` is **checked in**. CI does not regenerate it. Regenerate locally when Backend contract changes, using the Developers spec (`../NoteBooks-Developers/src/api/v1/openapi.json`).

**Rationale:**
- Reproducible builds — no codegen step in CI that could drift
- Generated code is reviewable in PR diffs
- Avoids CI dependency on codegen tooling versions

**Process:**
1. Backend changes contract → updates Developers spec
2. Local: regenerate client → commit `src/api/client/v1/` diff
3. Update `src/lib/api-client.ts` wrappers if needed
4. Run `pnpm typecheck && pnpm test && pnpm build`

---

## ADR-004: pnpm Workspace with Frozen Lockfile + Sibling Checkouts

**Date:** 2026-12-20 (pre-existing)  
**Status:** accepted

**Decision:** `pnpm-workspace.yaml` declares workspace packages and `allowBuilds`. CI checks out sibling repos at pinned SHAs to satisfy `file:` and `workspace:` deps.

**Config:**
```yaml
# pnpm-workspace.yaml
packages:
  - .
  - ../NoteBooks-Local/packages/*
  - ../NoteBooks-Calculator
allowBuilds:
  esbuild: true
  core-js: false   # prevents ERR_PNPM_IGNORED_BUILDS in CI
```

**CI (`.github/workflows/ci.yml`):**
```yaml
- uses: actions/checkout@v4
  with: { path: NoteBooks-Client }
- uses: actions/checkout@v4
  with: { repository: fsr-official/NoteBooks-Local, ref: 4abac6d..., path: NoteBooks-Local }
- uses: actions/checkout@v4
  with: { repository: fsr-official/NoteBooks-Calculator, ref: 207917f3..., path: NoteBooks-Calculator }
defaults:
  run:
    working-directory: NoteBooks-Client
```

**Local dev footgun:** Global `~/.config/pnpm/config.yaml` may set `ignoreScripts: true`, which hides `allowBuilds` enforcement. CI runs with `CI=true` and no ignore — test locally with `CI=true pnpm install --frozen-lockfile`.

---

## ADR-005: Turbopack Requires Extensionless Imports

**Date:** 2026-12-21 (discovered during CI repair)  
**Status:** accepted

**Decision:** Generated client imports must be extensionless (`from "./client"` not `from "./client.js"`). Turbopack in Next.js 16 does not resolve `.js` suffixes in TypeScript source.

**Fix applied (commit `1c320c7`):**
- `src/api/client/v1/index.ts`: `import "./types"` / `import "./client"`
- `src/api/client/v1/client.ts`: `import("./types")` (dynamic)

**Rule:** Never add `.js` / `.ts` extensions in `import`/`export` within `src/` or generated client. Use `compilerOptions.moduleResolution: "bundler"` behavior.

---

## ADR-006: Repository Reconciliation Cron — Deleted (Zombie)

**Date:** 2026-12-20 (deleted 2026-12-21, confirmed 2026-12-22)  
**Status:** accepted

**Decision:** Remove `.github/workflows/repository-reconciliation.yml` entirely.

**Why:**
- Cron POSTed to `$APP_BASE_URL/api/cron/repository-reconciliation` — **endpoint never existed in NoteBooks-Backend**
- Only implementation was in archived **NoteBooks-Framework** (archived at `archive/NoteBooks-Framework/` 2027-01-02)
- QStash worker path `/api/workflows/repository-update` also absent from Backend *(outdated — see update below)*
- Daily red CI run was pure noise; no backend to receive it

**Alternative (when Backend ready):**
- Use **Vercel Schedules** (native cron) inside NoteBooks-Backend
- Or QStash schedules from Backend
- Do not resurrect GitHub Actions `curl` cron

**Update 2026-12-25:** The Backend now implements the worker: `POST /api/workflows/repository-update`
(Path B — plain QStash-signature-verified endpoint, merged as `2515194` in NoteBooks-Backend; the
Vercel Workflow/cron route stays deleted). The Client's enqueue helpers
(`src/lib/qstash.ts` → `enqueueRepositoryUpdate`, `src/lib/repository-update-queue.ts`) target this
path but still have **no callers** — how reconciliation is triggered (GitHub webhook vs QStash
Schedule vs admin endpoint) is an open decision; nothing enqueues jobs yet. Enrollment is tracked in
workspace `TODOME.md` (webhook registration under item #1; the `last_synced_commit_sha` write-path gap under item #6 — owner decision pending).

---

## ADR-007: Desmos API → NoteBooks-Calculator (Workspace Package)

**Date:** 2026-12-21  
**Status:** accepted

**Decision:** Delete `src/lib/desmos-api.ts` (Desmos CDN proxy) and its test. Use `notebooks-graphing-calculator` workspace package from NoteBooks-Calculator sibling repo.

**Rationale:**
- Desmos proxy was unmaintained, brittle, zero importers in client
- NoteBooks-Calculator provides first-party graphing with same Desmos-like API
- Workspace dependency (`workspace:^`) ensures lockstep updates

---

## ADR-008: Auth Session — Backend-Native, No Supabase Browser Client

**Date:** 2026-12-22 (this session)  
**Status:** accepted

**Decision:** Client holds **only** a Backend access token (`notebooks:v2:access-token` in localStorage). No Supabase session, no `onAuthStateChange` listeners. Sign-in/sign-out in other tabs detected via `storage` event on the token key.

**New modules:**
- `src/lib/auth-client.ts` — `login()`, `signup()`, `signOut()`, `getStoredAccessToken()`, `refresh()`, `bindAuthenticatedClientSession()`
- `src/lib/auth-captcha.ts` — fetches `/auth/captcha` config at runtime (site key, production flag)

**Migration pattern in components:**
```tsx
// Before
const supabase = getSupabaseBrowserClient();
const { data: { session } } = await supabase.auth.getSession();
await bindAuthenticatedClientSession(session.access_token);

// After
const accessToken = getStoredAccessToken();
await bindAuthenticatedClientSession(accessToken);
```

**Cross-tab sync:**
```tsx
window.addEventListener("storage", (e) => {
  if (e.key === "notebooks:v2:access-token") {
    void checkSession(); // re-bind or clear
  }
});
```

---

## ADR-009: Admin Role from Backend `app_metadata.role`

**Date:** 2026-12-22  
**Status:** accepted

**Decision:** `getAuthenticatedAccount()` (server-side, used by `requireAdmin`) reads `role` from Backend `/auth/me` response `app_metadata.role === "admin"`. No `accounts` table lookup — Backend is the source of truth.

**Why:** The client has no Supabase admin client. Backend session validation returns the bound user; `app_metadata` is set by Backend on login/signup. Fail-closed: missing/non-admin → `role: "user"`.

---

## ADR-010: E2E — Single Self-Contained Playwright Script

**Date:** 2026-12-20 (per PLAN.md)  
**Status:** accepted

**Decision:** No Playwright MCP tools. One Node script (< 80 lines) using system Chrome (`channel: "chrome"`), run against served `out/`.

**Script structure:**
```js
const { chromium } = require("@playwright/test");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ baseURL: "http://127.0.0.1:3217" });
// navigate -> interact -> assert -> dump console errors + screenshot
await browser.close();
```

**Prerequisites (from PLAN.md):**
1. WIP repaired → `pnpm typecheck` ✅, `pnpm test` ✅, `pnpm lint` ✅, `pnpm build` ✅
2. `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` = validated HTTPS URL (record in Verification log)
3. Disposable test user exists in Backend (or signup flow works)

**Last run (2026-12-22):** 0 page errors, 6 console errors (CORS from Backend 404/503). Frontend static export serves correctly.

---

## ADR-011: Pin Maintenance — Manual Bump Only

**Date:** 2026-12-20 (pre-existing)  
**Status:** accepted

**Decision:** CI pins for sibling repos are **manual**. No dependabot, no auto-update.

| Repo | Pin location | Current |
|------|--------------|---------|
| NoteBooks-Local | `.github/workflows/ci.yml` line 18 | `4abac6d57f0f23c74e71b431913b5439e3c51e94` |
| NoteBooks-Calculator | `.github/workflows/ci.yml` line 24 | `207917f3979c4c56b815c4ce3fe15b98a0fb6e04` |

**Process:** When sibling repo lands a change the client needs:
1. Update pin SHA in `ci.yml`
2. Run `pnpm install` (refreshes lockfile)
3. Verify `CI=true pnpm install --frozen-lockfile` passes
4. Commit + push

---

## ADR-012: Environment Variables — Never Commit Secrets

**Date:** 2026-12-20 (pre-existing)  
**Status:** accepted

**Decision:**
- `.env.example` — tracked, placeholders only
- `.env.local` / `.env.production` — **untracked**, contain real values
- `NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL` — validated HTTPS URL at build; record in Verification log, never commit
- `REPOSITORY_RECONCILIATION_SECRET` — was in `.env.production`; cron deleted, secret now unused

**Current `.env.production` keys (untracked):**
```
NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL=https://notebooks-backend.vercel.app/api/v1/
REPOSITORY_RECONCILIATION_SECRET=<unused since cron deletion>
```

---

## ADR-013: Test Mocking — Backend Contract, Not Supabase

**Date:** 2026-12-22  
**Status:** accepted

**Decision:** All new/rewritten tests mock `fetch` against Backend `/api/v1/*` endpoints. No more `@supabase/supabase-js` mocks in client tests.

**Pattern (from `test/mdx-feature-flag.test.ts`):**
```ts
const { fetch } = vi.hoisted(() => ({
  fetch: vi.fn(async (url) => {
    expect(url).toBe("https://api.example.com/public-indexes/repositories");
    expect(req.headers.get("X-Client-ID")).toBe("site-public");
    return new Response(JSON.stringify({ repositories: [...] }), { status: 200 });
  }),
}));
vi.stubGlobal("fetch", fetch);
```

**Stale tests to migrate (remaining):**
- `test/groq-chat.test.ts` — still mocks Supabase RPC
- `test/turnstile-verification.test.ts` — expects test secret keys
- `test/supabase-admin.test.ts` — mocks `createSupabaseAdminClient`

---

## ADR-014: Lint — Zero Errors, Warnings Tolerated

**Date:** 2026-12-22  
**Status:** accepted

**Decision:** `pnpm lint` must exit 0 (no errors). Warnings in generated client (`src/api/client/v1/client.ts`) and auth helpers are accepted — they don't affect correctness.

**Current warnings (6):**
| File | Warning |
|------|---------|
| `src/api/client/v1/client.ts` | `PageInfo`, `RateLimit` types unused; `fetchImpl` assigned not used |
| `src/lib/api-client.ts` | `options` param unused in 3 request wrappers |
| `src/lib/auth-client.ts` | `clearAuthenticatedClientIdentity` imported not used |

**Why not fix:** Generated client warnings are upstream; auth-client unused import is a false positive (used in other files via re-export). Fixing would require patching generated code or adding eslint-disable — not worth the churn.

---

## Superseded / Deferred

| ADR | Superseded by | Reason |
|-----|---------------|--------|
| Supabase direct auth | ADR-002, ADR-008 | Port complete |
| GitHub Actions cron | ADR-006 | Zombie, deleted |
| Desmos proxy | ADR-007 | Replaced by Calculator |
| `.js` extensions in generated client | ADR-005 | Turbopack incompatible |