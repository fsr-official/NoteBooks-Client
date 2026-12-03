"use client";

import {
  parseChapterBundle,
  sourceShasMatch,
  type ChapterBundle,
  type ChapterManifestEntry,
} from "@/lib/chapter-bundle/schema";
import type { NoteFigure, NoteSearchBlock, NoteSection } from "@/lib/markdown/renderer";

export const DEFAULT_NOTEBOOKS_API_BASE_URL = "https://backend.example.invalid/api/v1/";
export const NOTEBOOKS_PUBLIC_CLIENT_ID = "site-public";

const INVALID_API_BASE_URL =
  "NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL must be an absolute HTTPS URL, a loopback HTTP URL, or an app://notebooks URL without credentials, query, or fragment.";

function isLoopbackHostname(hostname: string): boolean {
  const normalized = hostname.toLowerCase().replace(/\.$/, "");
  if (
    normalized === "localhost"
    || normalized.endsWith(".localhost")
    || normalized === "[::1]"
  ) {
    return true;
  }
  const octets = normalized.split(".");
  return octets.length === 4
    && octets[0] === "127"
    && octets.slice(1).every((octet) => /^\d{1,3}$/.test(octet) && Number(octet) <= 255);
}

export function resolveNotebooksApiBaseUrl(value: string | undefined): string {
  if (!value?.trim()) return DEFAULT_NOTEBOOKS_API_BASE_URL;
  if (value !== value.trim() || value.includes("?") || value.includes("#")) {
    throw new Error(INVALID_API_BASE_URL);
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(INVALID_API_BASE_URL);
  }

  const hasCredentials = Boolean(url.username || url.password)
    || /^[a-z][a-z\d+.-]*:\/\/[^/?#]*@/i.test(value);
  const supportedOrigin = url.protocol === "https:"
    || (url.protocol === "http:" && isLoopbackHostname(url.hostname))
    || (url.protocol === "app:" && url.hostname === "notebooks" && !url.port);
  if (!supportedOrigin || !url.hostname || hasCredentials || url.search || url.hash) {
    throw new Error(INVALID_API_BASE_URL);
  }
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  return url.toString();
}

export const NOTEBOOKS_API_BASE_URL = resolveNotebooksApiBaseUrl(
  process.env.NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL,
);

export interface PublicIndex<T> {
  schemaVersion: 1;
  entries: Record<string, T>;
}

export interface PublicFileLookup {
  branch: string;
  commitSha?: string | null;
  fileName: string;
  filePath: string;
  fileSha: string;
  repository: string;
  repositoryId: string;
  root: string;
}

export interface PublicRepositoryLookup {
  branch: string;
  classOrStream: "commerce" | "developer" | "humanities" | "lowersecondary" | "science";
  commitSha: string | null;
  id: string;
  lfs: boolean;
  mdxStyledRendering: boolean;
  name: string;
  owner: string;
  pages: boolean;
  priority: number | null;
  repoName: string;
  root: string;
}

export type PublicTreeGroup = PublicRepositoryLookup["classOrStream"];
export type DesmosKind = "2d" | "3d";
export type AuthRateLimitAction =
  | "email-signup"
  | "password-login"
  | "signup-code-resend"
  | "signup-code-verify"
  | "password-reset";
export type AiTier = "low" | "medium" | "high" | "extra";

export interface ApiRequestOptions {
  accessToken?: string;
  cache?: RequestCache;
  keepalive?: boolean;
  signal?: AbortSignal;
}

export interface PublicContent {
  source: string;
  contentType: string;
  branch: string;
  fileSha: string;
  contentSha256: string;
}

export interface PublicMdxDocument {
  schemaVersion: 1;
  owner: string;
  repo: string;
  path: string;
  branch: string;
  commitSha: string | null;
  fileSha: string;
  source: string;
  html: string;
  tree: NoteSection[];
  searchIndex: NoteSearchBlock[];
  figures: NoteFigure[];
}

export interface BundleManifestEntry {
  entryPath: string;
  sourceSha256: string;
  bundleSha256: string;
  assets: Array<{ path: string; sha256: string; mediaType: string }>;
}

export interface BundleDocument {
  id: string;
  sourceRevision: string;
  manifestSha256: string;
  manifestEntry: BundleManifestEntry;
  bundleSha256: string;
  bundle: string;
}

export interface ChapterBundleDocument {
  id: string;
  sourceRevision: string;
  manifestSha256: string;
  manifestEntry: ChapterManifestEntry;
  bundleSha256: string;
  bundle: ChapterBundle;
}

export interface AiChatRequest {
  message: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  context: Array<{ title: string; text: string }>;
  noteTitle: string;
  webSearch: boolean;
  visitorId: string;
  tier?: AiTier;
}

export interface AiChatResponse {
  answer: string;
  usage: {
    promptTokens: number;
    completionTokens: number;
    requestsRemaining: number;
  };
  model: string;
  tier: AiTier;
}

export interface PublicChatMessage {
  seq: number;
  userName: string;
  text: string;
  createdAt: number;
}

export interface BoundAccountSession {
  authUserId: string;
  userId: string;
  userName: string;
  githubUserId: string | null;
  githubUsername: string | null;
  needsSetup: boolean;
}

export interface AiUsageSummary {
  month_requests: number;
  month_prompt_tokens: number;
  month_completion_tokens: number;
  all_time_requests: number;
  all_time_prompt_tokens: number;
  all_time_completion_tokens: number;
}

export interface UserProgress {
  resume: null | { noteId: string; position: string; updatedAt: string };
  bookmarks: Array<{
    noteId: string;
    anchor: string;
    label: string | null;
    createdAt: string;
  }>;
  glossary: Array<{ noteId: string; termId: string; expanded: boolean }>;
}

export interface UserSettings {
  theme: "system" | "light" | "dark";
  fontScale: number;
  reader: { lineWidth: "narrow" | "comfortable" | "wide"; showGlossary: boolean };
  updatedAt: string;
}

export interface ApiResponseWithEtag<T> {
  value: T;
  etag: string | null;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly retryAfter: string | null;

  constructor(message: string, response: Response, code: string | null) {
    super(message);
    this.name = "ApiClientError";
    this.status = response.status;
    this.code = code;
    this.retryAfter = response.headers.get("Retry-After");
  }
}

function apiUrl(path: string): URL {
  return new URL(path.replace(/^\/+/, ""), NOTEBOOKS_API_BASE_URL);
}

function publicHeaders(accessToken?: string, headers?: HeadersInit): Headers {
  const result = new Headers(headers);
  result.set("X-Client-ID", NOTEBOOKS_PUBLIC_CLIENT_ID);
  if (accessToken) result.set("Authorization", `Bearer ${accessToken}`);
  return result;
}

async function errorFor(response: Response): Promise<ApiClientError> {
  let message = `Backend API request failed (${response.status}).`;
  let code: string | null = null;
  try {
    const body: unknown = await response.clone().json();
    if (typeof body === "object" && body !== null && "error" in body) {
      const error = body.error;
      if (typeof error === "string") {
        message = error;
      } else if (typeof error === "object" && error !== null) {
        if ("message" in error && typeof error.message === "string") message = error.message;
        if ("code" in error && typeof error.code === "string") code = error.code;
      }
    }
  } catch {
    // Non-JSON errors retain the explicit HTTP status message.
  }
  return new ApiClientError(message, response, code);
}

async function request(
  path: string,
  init: RequestInit & { accessToken?: string } = {},
): Promise<Response> {
  const { accessToken, headers, ...requestInit } = init;
  const response = await fetch(apiUrl(path), {
    ...requestInit,
    credentials: "omit",
    headers: publicHeaders(accessToken, headers),
  });
  if (!response.ok && response.status !== 304) throw await errorFor(response);
  return response;
}

async function requestJson<T>(
  path: string,
  init: RequestInit & { accessToken?: string } = {},
): Promise<T> {
  const response = await request(path, init);
  return await response.json() as T;
}

function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}

function canonicalJson(value: unknown): string {
  if (value === null || typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("The Backend returned non-JSON data.");
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (typeof value !== "object") throw new Error("The Backend returned non-JSON data.");
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record).sort().map((key) => (
    `${JSON.stringify(key)}:${canonicalJson(record[key])}`
  )).join(",")}}`;
}

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function verifyDigest(value: string, expected: string, description: string): Promise<void> {
  if (await sha256(value) !== expected) {
    throw new Error(`The Backend returned an invalid ${description} digest.`);
  }
}

function requiredHeader(response: Response, name: string): string {
  const value = response.headers.get(name);
  if (!value) throw new Error(`The Backend omitted required ${name} metadata.`);
  return value;
}

function isPublicIndex<T>(value: unknown): value is PublicIndex<T> {
  return typeof value === "object"
    && value !== null
    && "schemaVersion" in value
    && value.schemaVersion === 1
    && "entries" in value
    && typeof value.entries === "object"
    && value.entries !== null
    && !Array.isArray(value.entries);
}

function parsePublicMdx(value: unknown): PublicMdxDocument {
  if (
    typeof value !== "object"
    || value === null
    || !("schemaVersion" in value)
    || value.schemaVersion !== 1
    || !("owner" in value) || typeof value.owner !== "string"
    || !("repo" in value) || typeof value.repo !== "string"
    || !("path" in value) || typeof value.path !== "string"
    || !("branch" in value) || typeof value.branch !== "string"
    || !("commitSha" in value)
    || (value.commitSha !== null && typeof value.commitSha !== "string")
    || !("fileSha" in value) || typeof value.fileSha !== "string"
    || !("source" in value) || typeof value.source !== "string"
    || !("html" in value) || typeof value.html !== "string"
    || !("tree" in value) || !Array.isArray(value.tree)
    || !("searchIndex" in value) || !Array.isArray(value.searchIndex)
    || !("figures" in value) || !Array.isArray(value.figures)
  ) {
    throw new Error("The Backend returned an invalid MDX reader payload.");
  }
  return value as PublicMdxDocument;
}

function publicFileQuery(file: { owner: string; repo: string; path: string }): string {
  const query = new URLSearchParams({ owner: file.owner, repo: file.repo, path: file.path });
  return query.toString();
}

export function publicMediaUrl(
  file: { owner: string; repo: string; path: string },
  fragment?: string,
): string {
  const url = apiUrl(`public-media?${publicFileQuery(file)}`);
  if (fragment) url.hash = fragment;
  return url.toString();
}

export function publicContentUrl(file: { owner: string; repo: string; path: string }): string {
  return apiUrl(`public-content?${publicFileQuery(file)}`).toString();
}

const desmosScriptLoads = new Map<DesmosKind, Promise<void>>();

async function loadDesmosScript(kind: DesmosKind): Promise<void> {
  const existing = desmosScriptLoads.get(kind);
  if (existing) return existing;

  const pending = (async () => {
    const document = await apiClient.getDesmosScript(kind);
    const source = URL.createObjectURL(new Blob([document.script], { type: "text/javascript" }));
    try {
      await new Promise<void>((resolve, reject) => {
        const script = window.document.createElement("script");
        script.async = true;
        script.src = source;
        script.dataset.notebooksDesmosKind = kind;
        script.onload = () => resolve();
        script.onerror = () => {
          script.remove();
          reject(new Error("The verified Desmos script could not be loaded."));
        };
        window.document.head.appendChild(script);
      });
    } finally {
      URL.revokeObjectURL(source);
    }
  })();
  desmosScriptLoads.set(kind, pending);
  try {
    await pending;
  } catch (error) {
    desmosScriptLoads.delete(kind);
    throw error;
  }
}

export const apiClient = {
  async getPublicRepositoryIndex(options: ApiRequestOptions = {}) {
    const index = await requestJson<unknown>("public-indexes/repositories", options);
    if (!isPublicIndex<PublicRepositoryLookup>(index)) {
      throw new Error("The Backend returned an unsupported repository index.");
    }
    return index;
  },

  async getPublicTreeIndex(group: PublicTreeGroup, options: ApiRequestOptions = {}) {
    const index = await requestJson<unknown>(
      `public-indexes/${encodeURIComponent(group)}/tree`,
      options,
    );
    if (!isPublicIndex<PublicFileLookup>(index)) {
      throw new Error("The Backend returned an unsupported file tree index.");
    }
    return index;
  },

  async getPublicContent(
    file: { owner: string; repo: string; path: string },
    options: ApiRequestOptions = {},
  ): Promise<PublicContent> {
    const response = await request(`public-content?${publicFileQuery(file)}`, options);
    return {
      source: await response.text(),
      contentType: response.headers.get("Content-Type") ?? "text/plain; charset=utf-8",
      branch: requiredHeader(response, "X-Repository-Branch"),
      fileSha: requiredHeader(response, "X-File-SHA"),
      contentSha256: requiredHeader(response, "X-Content-SHA256"),
    };
  },

  async getPublicMdx(
    file: { owner: string; repo: string; path: string },
    options: ApiRequestOptions = {},
  ): Promise<PublicMdxDocument | null> {
    const response = await request(`public-mdx?${publicFileQuery(file)}`, options);
    if (response.status === 204) return null;
    return parsePublicMdx(await response.json() as unknown);
  },

  getPublicMediaUrl(file: { owner: string; repo: string; path: string }, fragment?: string) {
    return publicMediaUrl(file, fragment);
  },

  getPublicContentUrl(file: { owner: string; repo: string; path: string }) {
    return publicContentUrl(file);
  },

  async headPublicMedia(
    file: { owner: string; repo: string; path: string },
    options: ApiRequestOptions = {},
  ): Promise<Headers> {
    const response = await request(`public-media?${publicFileQuery(file)}`, {
      ...options,
      method: "HEAD",
    });
    return response.headers;
  },

  async recordPageView(route: string, options: ApiRequestOptions = {}): Promise<void> {
    await request("telemetry/page-view", {
      ...options,
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: jsonBody({ route }),
    });
  },

  async getBundle(id: string, options: ApiRequestOptions = {}): Promise<BundleDocument> {
    const document = await requestJson<BundleDocument>(`bundles/${encodeURIComponent(id)}`, options);
    await verifyDigest(document.bundle, document.bundleSha256, "compiled bundle");
    await verifyDigest(canonicalJson(document.manifestEntry), document.manifestSha256, "bundle manifest");
    if (document.manifestEntry.bundleSha256 !== document.bundleSha256) {
      throw new Error("The Backend returned a bundle whose digest does not match its manifest.");
    }
    return document;
  },

  async getChapterBundle(id: string, options: ApiRequestOptions = {}): Promise<ChapterBundleDocument> {
    const document = await requestJson<Omit<ChapterBundleDocument, "bundle"> & { bundle: unknown }>(
      `chapter-bundles/${encodeURIComponent(id)}`,
      options,
    );
    await verifyDigest(canonicalJson(document.bundle), document.bundleSha256, "chapter bundle");
    await verifyDigest(canonicalJson(document.manifestEntry), document.manifestSha256, "chapter manifest");
    const bundle = parseChapterBundle(document.bundle);
    if (
      document.id !== id
      || document.manifestEntry.id !== id
      || document.manifestEntry.bundle !== `${id}.json`
      || bundle.id !== id
      || document.manifestEntry.title !== bundle.title
      || !sourceShasMatch(document.manifestEntry.sourceShas, bundle.sourceShas)
    ) {
      throw new Error("The Backend returned a chapter bundle with mismatched identity.");
    }
    return { ...document, bundle };
  },

  loadDesmosScript,

  async getDesmosScript(kind: DesmosKind, options: ApiRequestOptions = {}) {
    const document = await requestJson<{
      kind: DesmosKind;
      apiVersion: string;
      scriptSha256: string;
      script: string;
    }>(`desmos/${kind}`, options);
    if (document.kind !== kind) throw new Error("The Backend returned the wrong Desmos script variant.");
    await verifyDigest(document.script, document.scriptSha256, "Desmos script");
    return document;
  },

  getHealth(options: ApiRequestOptions = {}) {
    return requestJson<{ status: "ok"; checkedAt: string }>("health", options);
  },

  getVersion(options: ApiRequestOptions = {}) {
    return requestJson<{
      apiVersion: "1";
      minimumClientVersion: string;
      serverVersion: string;
    }>("version", options);
  },

  postAiChat(input: AiChatRequest, options: ApiRequestOptions = {}) {
    return requestJson<AiChatResponse>("ai/chat", {
      ...options,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: jsonBody(input),
    });
  },

  getChatMessages(room: "global", after: number | null, options: ApiRequestOptions = {}) {
    const query = after === null ? "" : `?after=${encodeURIComponent(String(after))}`;
    return requestJson<{ messages: PublicChatMessage[] }>(`chat/${room}/messages${query}`, options);
  },

  postChatMessage(room: "global", text: string, accessToken: string) {
    return requestJson<{ message: PublicChatMessage }>(`chat/${room}/messages`, {
      method: "POST",
      accessToken,
      headers: { "Content-Type": "application/json" },
      body: jsonBody({ text }),
    });
  },

  async checkAuthRateLimit(action: AuthRateLimitAction): Promise<void> {
    await request("auth/rate-limit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: jsonBody({ action }),
    });
  },

  patchMyProfile(input: { accountId?: string; userName?: string }, accessToken: string) {
    return requestJson<{ accountId: string; userName: string }>("me/profile", {
      method: "PATCH",
      accessToken,
      headers: { "Content-Type": "application/json" },
      body: jsonBody(input),
    });
  },

  postMySession(sessionId: string, accessToken: string) {
    return requestJson<BoundAccountSession>("me/session", {
      method: "POST",
      accessToken,
      headers: { "Content-Type": "application/json" },
      body: jsonBody({ sessionId }),
    });
  },

  getMyAiUsage(accessToken: string) {
    return requestJson<AiUsageSummary>("me/ai-usage", { accessToken, cache: "no-store" });
  },

  async verifyMyEmailChange(captchaToken: string, accessToken: string) {
    return requestJson<{ verified: true }>("me/email-change/verification", {
      method: "POST",
      accessToken,
      headers: { "Content-Type": "application/json" },
      body: jsonBody({ captchaToken }),
    });
  },

  async getMyProgress(accessToken: string): Promise<ApiResponseWithEtag<UserProgress>> {
    const response = await request("me/progress", { accessToken, cache: "no-store" });
    return { value: await response.json() as UserProgress, etag: response.headers.get("ETag") };
  },

  putMyProgress(
    progress: UserProgress,
    accessToken: string,
    options: { ifMatch?: string; ifNoneMatch?: "*" } = {},
  ) {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (options.ifMatch) headers.set("If-Match", options.ifMatch);
    if (options.ifNoneMatch) headers.set("If-None-Match", options.ifNoneMatch);
    return requestJson<UserProgress>("me/progress", {
      method: "PUT",
      accessToken,
      headers,
      body: jsonBody(progress),
    });
  },

  async getMySettings(accessToken: string): Promise<ApiResponseWithEtag<UserSettings>> {
    const response = await request("me/settings", { accessToken, cache: "no-store" });
    return { value: await response.json() as UserSettings, etag: response.headers.get("ETag") };
  },

  putMySettings(
    settings: UserSettings,
    accessToken: string,
    options: { ifMatch?: string; ifNoneMatch?: "*" } = {},
  ) {
    const headers = new Headers({ "Content-Type": "application/json" });
    if (options.ifMatch) headers.set("If-Match", options.ifMatch);
    if (options.ifNoneMatch) headers.set("If-None-Match", options.ifNoneMatch);
    return requestJson<UserSettings>("me/settings", {
      method: "PUT",
      accessToken,
      headers,
      body: jsonBody(settings),
    });
  },
};

export function chapterBundleSourceCommit(bundle: ChapterBundleDocument): string {
  return bundle.sourceRevision;
}
