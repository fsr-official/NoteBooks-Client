// Copyright NoteBooks. All rights reserved.
// Generated-style TypeScript client for the NoteBooks Backend /api/v1 contract.
//
// Canonical contract: ../v1/openapi.json (OpenAPI 3.1.0, contract version 1).
// Every method below matches one of the 40 operations in that document:
// method, path, query/path parameters, request body, response type, and auth.
//
// Usage:
//
//   import { createNotebooksClient } from "@/api/client/v1";
//
//   const client = createNotebooksClient({
//     baseUrl: "https://api.notebooks.example.com/api/v1",
//     headers: { "X-Client-ID": clientId },
//   });
//
// All methods throw NotebooksApiError on non-2xx responses. The error carries
// the contract's error envelope ({ error: { code, message, requestId, details? } })
// plus status, statusText, headers, url, and the raw parsed body.

import type {
  APIError,
  AIChatRequest,
  AIChatResponse,
  AIUsageSummary,
  AuditEventPage,
  AuthRateLimitAllowed,
  AuthRateLimitRequest,
  ClientControls,
  ClientKeyMetadata,
  ClientPage,
  ClientRegistryEntry,
  CreateClientRequest,
  CatalogPage,
  ChapterBundleDocument,
  DesmosScriptDocument,
  EditClientRequest,
  EmailChangeVerificationResponse,
  ErrorEventPage,
  FeatureFlags,
  Health,
  KeyRevocation,
  Me,
  NoteDocument,
  BundleDocument,
  PageInfo,
  ProfilePatchRequest,
  ProfileResponse,
  PublicMdxRenderResponse,
  PublicRepositoryIndex,
  PublicTreeIndex,
  RateLimit,
  RotateClientKeyRequest,
  SemVer,
  SessionRequest,
  SessionResponse,
  UsagePage,
  VersionInfo,
  ChatMessageCreatedResponse,
  ChatMessagesResponse,
  ChatMessageRequest,
  UserProgress,
  UserSettings,
  ApiResponse,
} from "./types.js";

export interface NotebooksClientOptions {
  /** Base URL of the /api/v1 service, e.g. "https://api.notebooks.example.com/api/v1". */
  baseUrl: string;
  /** Default headers sent on every request (e.g. { "X-Client-ID": clientId }). */
  headers?: Record<string, string>;
  /** Fetch implementation. Defaults to the global `fetch`. */
  fetch?: typeof fetch;
}

export class NotebooksApiError extends Error {
  readonly name = "NotebooksApiError";
  readonly status: number;
  readonly statusText: string;
  readonly headers: Headers;
  readonly url: string;
  /** The contract error envelope, or a synthesized one when the body is not JSON. */
  readonly error: APIError;
  /** Raw parsed body when available, otherwise null. */
  readonly body: unknown;

  constructor(response: Response, error: APIError, body: unknown) {
    super(`${error.code}: ${error.message} (request ${error.requestId})`);
    this.status = response.status;
    this.statusText = response.statusText;
    this.headers = response.headers;
    this.url = response.url;
    this.error = error;
    this.body = body;
  }
}

function defaultError(status: number): APIError {
  return {
    code: status >= 500 ? "INTERNAL_ERROR" : status >= 400 ? "BAD_REQUEST" : "BAD_REQUEST",
    message: status >= 500 ? "upstream error" : "request failed",
    requestId: "",
  };
}

function parseEnvelope(body: unknown): APIError | null {
  if (body && typeof body === "object" && "error" in body) {
    const error = (body as { error?: unknown }).error;
    if (error && typeof error === "object" && "code" in error && "message" in error) {
      return error as import("./types.js").APIError;
    }
  }
  return null;
}

function serializeQuery(query?: Record<string, string | number | boolean | undefined | null>): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.append(key, String(value));
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

function pathWithParams(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{([^}]+)\}/g, (_match, key) => {
    const value = params[key];
    if (value === undefined) throw new Error(`Missing path parameter "${key}" for ${template}`);
    return String(value);
  });
}

type BodyReader = "none" | "text" | "arrayBuffer" | "json";

async function call<T>(
  options: {
    method: string;
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
    reader: BodyReader;
  },
): Promise<ApiResponse<T>> {
  const { method, url, headers, body, reader } = options;

  const init: RequestInit = { method, headers };
  if (method !== "GET" && method !== "HEAD" && body !== undefined) {
    const isJson = headers?.["content-type"] === "application/json" || headers?.["content-type"] === "application/merge-patch+json";
    init.body = isJson ? JSON.stringify(body) : (body as BodyInit | null);
  }

  const response = await fetch(url, init);

  if (!response.ok) {
    let parsedBody: unknown = null;
    let error: APIError = defaultError(response.status);
    try {
      const text = await response.text();
      if (text) {
        parsedBody = JSON.parse(text);
        const envelope = parseEnvelope(parsedBody);
        if (envelope) error = envelope;
      }
    } catch {
      // Ignore parse errors; fall back to the synthesized error above.
    }
    throw new NotebooksApiError(response, error, parsedBody);
  }

  let data: T = null as unknown as T;
  if (reader === "none" || response.status === 204 || response.status === 304) {
    // No body to read.
  } else if (reader === "arrayBuffer") {
    data = (await response.arrayBuffer()) as unknown as T;
  } else if (reader === "text") {
    data = (await response.text()) as unknown as T;
  } else {
    const text = await response.text();
    data = text ? (JSON.parse(text) as T) : (null as unknown as T);
  }

  return { data, status: response.status, statusText: response.statusText, headers: response.headers, url: response.url, ok: true };
}

function joinBase(baseUrl: string, path: string): string {
  const base = baseUrl.replace(/\/+$/, "");
  const p = path.startsWith("/") ? path.slice(1) : path;
  return `${base}/${p}`;
}

// ---------------------------------------------------------------------------
// Client
// ---------------------------------------------------------------------------

export interface NotebooksClient {
  readonly baseUrl: string;

  /** GET /catalog — browse the public catalog. */
  getCatalog: (options?: {
    query?: { limit?: number; cursor?: string };
    headers?: { "If-None-Match"?: string };
  }) => Promise<ApiResponse<CatalogPage>>;

  /** GET /notes/{id} — fetch one note document. */
  getNote: (options: {
    path: { id: string };
    headers?: { "If-None-Match"?: string };
  }) => Promise<ApiResponse<NoteDocument>>;

  /** GET /bundles/{id} — fetch one compiled bundle document. */
  getBundle: (options: {
    path: { id: string };
    headers?: { "If-None-Match"?: string };
  }) => Promise<ApiResponse<BundleDocument>>;

  /** GET /chapter-bundles/{id} — fetch one typed schema-v3 chapter bundle document. */
  getChapterBundleV3: (options: {
    path: { id: string };
    headers?: { "If-None-Match"?: string };
  }) => Promise<ApiResponse<ChapterBundleDocument>>;

  /** GET /desmos/{kind} — fetch a Desmos script (kind "2d" | "3d"). */
  getDesmosScript: (options: {
    path: { kind: "2d" | "3d" };
    headers?: { "If-None-Match"?: string };
  }) => Promise<ApiResponse<DesmosScriptDocument>>;

  /** GET /media/{path} — fetch raw media bytes. */
  getMedia: (options: {
    path: { path: string };
    headers?: { "If-None-Match"?: string };
  }) => Promise<ApiResponse<ArrayBuffer>>;

  /** GET /health — service health. */
  getHealth: () => Promise<ApiResponse<Health>>;

  /** GET /version — API and server versions. */
  getVersion: () => Promise<ApiResponse<VersionInfo>>;

  /** POST /ai/chat — AI chat completion. */
  postAiChat: (options: { body: AIChatRequest }) => Promise<ApiResponse<AIChatResponse>>;

  /** GET /chat/{room}/messages — list chat messages. */
  getChatMessages: (options: {
    path: { room: string };
    query?: { after?: string };
  }) => Promise<ApiResponse<ChatMessagesResponse>>;

  /** POST /chat/{room}/messages — post a chat message. */
  postChatMessage: (options: {
    path: { room: string };
    body: ChatMessageRequest;
  }) => Promise<ApiResponse<ChatMessageCreatedResponse>>;

  /** POST /auth/rate-limit — check a pre-auth rate limit. */
  postAuthRateLimit: (options: { body: AuthRateLimitRequest }) => Promise<ApiResponse<AuthRateLimitAllowed>>;

  /** PATCH /me/profile — update own profile. */
  patchMyProfile: (options: { body: ProfilePatchRequest }) => Promise<ApiResponse<ProfileResponse>>;

  /** POST /me/session — create/lookup a session. */
  postMySession: (options: { body: SessionRequest }) => Promise<ApiResponse<SessionResponse>>;

  /** GET /me/ai-usage — own AI usage summary. */
  getMyAiUsage: () => Promise<ApiResponse<AIUsageSummary>>;

  /** POST /me/email-change/verification — verify an email change. */
  postMyEmailChangeVerification: (options: { body: { captchaToken: string } }) => Promise<ApiResponse<EmailChangeVerificationResponse>>;

  /** GET /me — own profile summary. */
  getMe: () => Promise<ApiResponse<Me>>;

  /** GET /me/progress — own progress (ETag conditional). */
  getMyProgress: (options?: { headers?: { "If-None-Match"?: string } }) => Promise<ApiResponse<UserProgress>>;

  /** PUT /me/progress — upsert own progress (conditional). */
  putMyProgress: (options: {
    body: UserProgress;
    headers?: { "If-Match"?: string; "If-None-Match"?: "*" };
  }) => Promise<ApiResponse<UserProgress>>;

  /** GET /me/settings — own settings. */
  getMySettings: () => Promise<ApiResponse<UserSettings>>;

  /** PUT /me/settings — replace own settings. */
  putMySettings: (options: { body: UserSettings }) => Promise<ApiResponse<UserSettings>>;

  /** GET /admin/clients — list registered clients. */
  listClients: (options?: { query?: { limit?: number; cursor?: string } }) => Promise<ApiResponse<ClientPage>>;

  /** POST /admin/clients — register a client. */
  createClient: (options: { body: CreateClientRequest }) => Promise<ApiResponse<ClientRegistryEntry>>;

  /** GET /admin/clients/{clientId} — get one client. */
  getClient: (options: { path: { clientId: string } }) => Promise<ApiResponse<ClientRegistryEntry>>;

  /** PATCH /admin/clients/{clientId} — edit a client (merge-patch). */
  editClient: (options: {
    path: { clientId: string };
    body: EditClientRequest;
  }) => Promise<ApiResponse<ClientRegistryEntry>>;

  /** PUT /admin/clients/{clientId}/controls — set client controls. */
  setClientControls: (options: {
    path: { clientId: string };
    body: ClientControls;
  }) => Promise<ApiResponse<ClientRegistryEntry>>;

  /** POST /admin/clients/{clientId}/keys/rotate — rotate a client signing key. */
  rotateClientKey: (options: {
    path: { clientId: string };
    body: RotateClientKeyRequest;
  }) => Promise<ApiResponse<ClientKeyMetadata>>;

  /** POST /admin/clients/{clientId}/keys/{keyId}/revoke — revoke a client key. */
  revokeClientKey: (options: { path: { clientId: string; keyId: string } }) => Promise<ApiResponse<KeyRevocation>>;

  /** GET /admin/usage — client usage page. */
  listClientUsage: (options?: {
    query?: { from?: string; to?: string; limit?: number; cursor?: string };
  }) => Promise<ApiResponse<UsagePage>>;

  /** GET /admin/errors — sanitized error events page. */
  listSanitizedErrors: (options?: { query?: { limit?: number; cursor?: string } }) => Promise<ApiResponse<ErrorEventPage>>;

  /** GET /admin/audit — audit event page. */
  listAuditEvents: (options?: { query?: { limit?: number; cursor?: string } }) => Promise<ApiResponse<AuditEventPage>>;

  /** GET /admin/feature-flags — current feature flags. */
  getFeatureFlags: () => Promise<ApiResponse<FeatureFlags>>;

  /** PUT /admin/feature-flags — replace feature flags. */
  putFeatureFlags: (options: { body: FeatureFlags }) => Promise<ApiResponse<FeatureFlags>>;

  /** GET /public-indexes/repositories — public repository index. */
  getPublicRepositoryIndex: () => Promise<ApiResponse<PublicRepositoryIndex>>;

  /** GET /public-indexes/{group}/tree — public file tree for a group. */
  getPublicTreeIndex: (options: { path: { group: string } }) => Promise<ApiResponse<PublicTreeIndex>>;

  /** GET /public-content — indexed public text (conditional). */
  getIndexedPublicText: (options: {
    query: { owner: string; repo: string; path: string };
    headers?: { "If-None-Match"?: string };
  }) => Promise<ApiResponse<string>>;

  /** GET /public-mdx — rendered indexed public MDX. */
  renderIndexedPublicMdx: (options: {
    query: { owner: string; repo: string; path: string };
  }) => Promise<ApiResponse<PublicMdxRenderResponse>>;

  /** GET /public-media — indexed public media bytes (range conditional). */
  getIndexedPublicMedia: (options: {
    query: { owner: string; repo: string; path: string };
    headers?: { Range?: string; "If-Range"?: string; "If-None-Match"?: string };
  }) => Promise<ApiResponse<ArrayBuffer>>;

  /** HEAD /public-media — media metadata only. */
  headIndexedPublicMedia: (options: {
    query: { owner: string; repo: string; path: string };
    headers?: { "If-None-Match"?: string };
  }) => Promise<ApiResponse<null>>;

  /** POST /telemetry/page-view — record a public page view (204). */
  recordPublicPageView: (options: { body: { route: string } }) => Promise<ApiResponse<null>>;
}

export function createNotebooksClient(options: NotebooksClientOptions): NotebooksClient {
  const { baseUrl, headers: defaultHeaders = {}, fetch: customFetch } = options;
  const fetchImpl = customFetch ?? (typeof fetch === "function" ? fetch : globalThis.fetch);

  function request<T>(
    method: string,
    path: string,
    options?: {
      query?: Record<string, string | number | boolean | undefined | null>;
      headers?: Record<string, string>;
      body?: unknown;
      reader?: BodyReader;
    },
  ): Promise<ApiResponse<T>> {
    const url = joinBase(baseUrl, path) + serializeQuery(options?.query);
    const headers: Record<string, string> = { ...defaultHeaders, ...(options?.headers ?? {}) };
    return call<T>({ method, url, headers, body: options?.body, reader: options?.reader ?? "json" });
  }

  return {
    baseUrl,
    getCatalog: (opts) =>
      request<CatalogPage>("GET", "/catalog", {
        query: opts?.query,
        headers: opts?.headers,
      }),
    getNote: (opts) =>
      request<NoteDocument>("GET", pathWithParams("/notes/{id}", opts.path), {
        headers: opts.headers,
      }),
    getBundle: (opts) =>
      request<BundleDocument>("GET", pathWithParams("/bundles/{id}", opts.path), {
        headers: opts.headers,
      }),
    getChapterBundleV3: (opts) =>
      request<ChapterBundleDocument>("GET", pathWithParams("/chapter-bundles/{id}", opts.path), {
        headers: opts.headers,
      }),
    getDesmosScript: (opts) =>
      request<DesmosScriptDocument>("GET", pathWithParams("/desmos/{kind}", opts.path), {
        headers: opts.headers,
      }),
    getMedia: (opts) =>
      request<ArrayBuffer>("GET", pathWithParams("/media/{path}", opts.path), {
        headers: opts.headers,
        reader: "arrayBuffer",
      }),
    getHealth: () => request<Health>("GET", "/health"),
    getVersion: () => request<VersionInfo>("GET", "/version"),
    postAiChat: (opts) => request<AIChatResponse>("POST", "/ai/chat", { body: opts.body }),
    getChatMessages: (opts) =>
      request<ChatMessagesResponse>("GET", pathWithParams("/chat/{room}/messages", opts.path), {
        query: opts.query,
      }),
    postChatMessage: (opts) =>
      request<ChatMessageCreatedResponse>("POST", pathWithParams("/chat/{room}/messages", opts.path), {
        body: opts.body,
      }),
    postAuthRateLimit: (opts) => request<AuthRateLimitAllowed>("POST", "/auth/rate-limit", { body: opts.body }),
    patchMyProfile: (opts) => request<ProfileResponse>("PATCH", "/me/profile", { body: opts.body }),
    postMySession: (opts) => request<SessionResponse>("POST", "/me/session", { body: opts.body }),
    getMyAiUsage: () => request<AIUsageSummary>("GET", "/me/ai-usage"),
    postMyEmailChangeVerification: (opts) =>
      request<EmailChangeVerificationResponse>("POST", "/me/email-change/verification", { body: opts.body }),
    getMe: () => request<Me>("GET", "/me"),
    getMyProgress: (opts) =>
      request<UserProgress>("GET", "/me/progress", { headers: opts?.headers }),
    putMyProgress: (opts) =>
      request<UserProgress>("PUT", "/me/progress", {
        body: opts.body,
        headers: opts.headers,
      }),
    getMySettings: () => request<UserSettings>("GET", "/me/settings"),
    putMySettings: (opts) => request<UserSettings>("PUT", "/me/settings", { body: opts.body }),
    listClients: (opts) =>
      request<ClientPage>("GET", "/admin/clients", { query: opts?.query }),
    createClient: (opts) => request<ClientRegistryEntry>("POST", "/admin/clients", { body: opts.body }),
    getClient: (opts) =>
      request<ClientRegistryEntry>("GET", pathWithParams("/admin/clients/{clientId}", opts.path)),
    editClient: (opts) =>
      request<ClientRegistryEntry>("PATCH", pathWithParams("/admin/clients/{clientId}", opts.path), {
        body: opts.body,
        headers: { "content-type": "application/merge-patch+json" },
      }),
    setClientControls: (opts) =>
      request<ClientRegistryEntry>("PUT", pathWithParams("/admin/clients/{clientId}/controls", opts.path), {
        body: opts.body,
      }),
    rotateClientKey: (opts) =>
      request<ClientKeyMetadata>("POST", pathWithParams("/admin/clients/{clientId}/keys/rotate", opts.path), {
        body: opts.body,
      }),
    revokeClientKey: (opts) =>
      request<KeyRevocation>("POST", pathWithParams("/admin/clients/{clientId}/keys/{keyId}/revoke", opts.path)),
    listClientUsage: (opts) => request<UsagePage>("GET", "/admin/usage", { query: opts?.query }),
    listSanitizedErrors: (opts) => request<ErrorEventPage>("GET", "/admin/errors", { query: opts?.query }),
    listAuditEvents: (opts) => request<AuditEventPage>("GET", "/admin/audit", { query: opts?.query }),
    getFeatureFlags: () => request<FeatureFlags>("GET", "/admin/feature-flags"),
    putFeatureFlags: (opts) => request<FeatureFlags>("PUT", "/admin/feature-flags", { body: opts.body }),
    getPublicRepositoryIndex: () => request<PublicRepositoryIndex>("GET", "/public-indexes/repositories"),
    getPublicTreeIndex: (opts) =>
      request<PublicTreeIndex>("GET", pathWithParams("/public-indexes/{group}/tree", opts.path)),
    getIndexedPublicText: (opts) =>
      request<string>("GET", "/public-content", {
        query: opts.query,
        headers: opts.headers,
        reader: "text",
      }),
    renderIndexedPublicMdx: (opts) =>
      request<PublicMdxRenderResponse>("GET", "/public-mdx", { query: opts.query }),
    getIndexedPublicMedia: (opts) =>
      request<ArrayBuffer>("GET", "/public-media", {
        query: opts.query,
        headers: opts.headers,
        reader: "arrayBuffer",
      }),
    headIndexedPublicMedia: (opts) =>
      request<null>("HEAD", "/public-media", {
        query: opts.query,
        headers: opts.headers,
        reader: "none",
      }),
    recordPublicPageView: (opts) =>
      request<null>("POST", "/telemetry/page-view", { body: opts.body, reader: "none" }),
  };
}

/** Resolve the base URL from the environment, e.g. NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL. */
export function resolveBaseUrl(): string | undefined {
  if (typeof process === "object" && process !== null && typeof process.env === "object") {
    return process.env.NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL;
  }
  return undefined;
}

/** SemVer type guard mirroring the contract's ^(0|[1-9]... pattern. */
export function isSemVer(value: unknown): value is SemVer {
  if (typeof value !== "string") return false;
  return /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z.-]+)?$/.test(value);
}
