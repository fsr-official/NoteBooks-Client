// Copyright NoteBooks. All rights reserved.
// Generated-style TypeScript client for the NoteBooks Backend /api/v1 contract.
// Canonical contract: ../v1/openapi.json (OpenAPI 3.1.0, contract version 1).
//
// This file mirrors the OpenAPI schemas in components/schemas. Keep it in lockstep
// with ../v1/openapi.json: same field names, optionality, and constraints.

export type SemVer = string; // ^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)(-[0-9A-Za-z.-]+)?$

export type ClientType = "first-party-public" | "first-party-server" | "user-api";
export type ClientScope = "read:catalog" | "read:notes" | "read:media" | "user:data" | "admin:*";
export type ClientStatus = "active" | "disabled";

export type ErrorCode =
  | "BAD_REQUEST"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "VALIDATION_FAILED"
  | "PRECONDITION_FAILED"
  | "PRECONDITION_REQUIRED"
  | "RATE_LIMITED"
  | "INTERNAL_ERROR"
  | "UPSTREAM_UNVERIFIED"
  | "SERVICE_UNAVAILABLE";

export interface FieldError {
  field: string; // maxLength 128
  code: string; // maxLength 64
  message?: string; // maxLength 160
}

export interface APIError {
  code: ErrorCode;
  message: string; // 1..256
  requestId: string; // uuid
  details?: FieldError[]; // maxItems 20
}

export interface ErrorEnvelope {
  error: APIError;
}

export interface PageInfo {
  nextCursor: string | null; // maxLength 512
  limit: number; // 1..100
}

// ---------------------------------------------------------------------------
// Public content
// ---------------------------------------------------------------------------

export type CatalogKind = "subject" | "chapter" | "note" | "media" | "bundle";

export interface CatalogEntry {
  id: string; // 1..1024; media entries are catalog-relative paths
  title: string; // 1..256
  kind: CatalogKind;
  parentId?: string | null; // maxLength 128
  updatedAt: string; // date-time
  contentSha256: string; // ^[a-f0-9]{64}$
  bundleId?: string | null; // maxLength 128
}

export interface PublicFeatureFlags {
  mdxEnabled: boolean;
  mdxStyledRendering: boolean;
  minimumClientVersion: SemVer;
}

export interface CatalogPage {
  revision: string; // 1..128
  items: CatalogEntry[]; // maxItems 100
  page: PageInfo;
  flags: PublicFeatureFlags;
}

export interface NoteDocument {
  id: string; // maxLength 128
  contentType: "text/markdown; charset=utf-8";
  content: string; // maxLength 2 MiB
  contentSha256: string; // ^[a-f0-9]{64}$
  updatedAt: string; // date-time
}

export interface BundleManifestEntry {
  entryPath: string; // 1..512
  sourceSha256: string; // ^[a-f0-9]{64}$
  bundleSha256: string; // ^[a-f0-9]{64}$
  assets: BundleAsset[]; // maxItems 100
}

export interface BundleAsset {
  path: string; // 1..512
  sha256: string; // ^[a-f0-9]{64}$
  mediaType: string; // maxLength 128
}

export interface BundleDocument {
  id: string; // maxLength 128
  sourceRevision: string; // ^[a-f0-9]{40,64}$
  manifestSha256: string; // ^[a-f0-9]{64}$
  manifestEntry: BundleManifestEntry;
  bundleSha256: string; // ^[a-f0-9]{64}$
  bundle: string; // UTF-8 compiled bundle source, maxLength 10 MiB
}

// ---------------------------------------------------------------------------
// Typed schema-v3 chapter bundles
// ---------------------------------------------------------------------------

export interface ChapterBundleDocument {
  id: string; // opaque catalogued identifier
  sourceRevision: string; // ^[a-f0-9]{40,64}$
  manifestSha256: string; // ^[a-f0-9]{64}$, RFC 8785 JCS over manifestEntry
  manifestEntry: ChapterManifestEntryV3;
  bundleSha256: string; // ^[a-f0-9]{64}$, RFC 8785 JCS over bundle
  bundle: ChapterBundleV3;
}

export interface ChapterManifestEntryV3 {
  id: string; // ^[a-z0-9]+(?:-[a-z0-9]+)*$
  title: string; // 1.., matches \S
  bundle: string; // ^[a-z0-9]+(?:-[a-z0-9]+)*\.json$, exactly <id>.json
  sourceShas: ChapterSourceShasV3;
}

export interface ChapterSourceShasV3 {
  glossary: string; // ^[a-f0-9]{64}$
  notes: string; // ^[a-f0-9]{64}$
  cnotes: string; // ^[a-f0-9]{64}$
}

export interface ChapterBundleV3 {
  schemaVersion: 3;
  id: string; // ^[a-z0-9]+(?:-[a-z0-9]+)*$
  title: string; // 1.., matches \S
  rendererVersion: string; // 1.., matches \S
  sourceShas: ChapterSourceShasV3;
  outline: ChapterOutlineEntryV3[];
  notes: ChapterBundleNotes;
  facts: ChapterFactV3[];
  examples: ChapterExampleV3[];
  glossary: Record<string, ChapterGlossaryEntryV3>;
  diagrams: ChapterDiagramV3[];
  desmos: ChapterDesmosV3[];
}

export interface ChapterBundleNotes {
  tree: ChapterBlockNodeV3[];
}

export interface ChapterOutlineEntryV3 {
  id: string; // chapter-overview | SECTION-<digits> | <digits>[.<digits>...]
  title: string;
  importance: number; // 0..3
  brief: string;
}

export interface ChapterFactV3 {
  sectionId: string; // <digits>.<digits>[.<digits>]
  brief: string;
  points: string[];
  visuals: ChapterVisualNodeV3[];
  glossaryRefs: ChapterGlossaryRefs;
}

export interface ChapterGlossaryRefs {
  brief: ChapterGlossaryMatchV3[];
  points: ChapterGlossaryMatchV3[][]; // length matches fact.points
}

export interface ChapterGlossaryMatchV3 {
  start: number; // >= 0
  end: number; // >= 1
  termId: string; // 1..
}

export interface ChapterExampleV3 {
  id: string; // 1.., matches \S
  from: string[]; // ChapterSectionIdV3[]
  concepts: string[]; // ChapterSectionIdV3[]
  title: string;
  question: ChapterBlockNodeV3[];
  answer: ChapterBlockNodeV3[];
}

export interface ChapterGlossaryEntryV3 {
  term: string;
  definition: string;
  aliases: string[];
  common: boolean;
}

export interface ChapterDiagramV3 {
  id: string; // 1.., matches \S
  kind: "mermaid" | "tikz";
  source: string;
  title?: string;
}

export interface ChapterDesmosV3 {
  id: string; // 1.., matches \S
  kind: "2d" | "3d";
  data: ChapterJsonValueV3;
}

export type ChapterVisualNodeV3 = ChapterDiagramVisualNodeV3 | ChapterDesmosVisualNodeV3;

export interface ChapterDiagramVisualNodeV3 {
  type: "component";
  name: "Diagram";
  props: ChapterDiagramVisualProps;
}

export interface ChapterDiagramVisualProps {
  name: "Diagram";
  id: string; // 1.., matches \S
  kind: "mermaid" | "tikz";
  title?: string;
}

export interface ChapterDesmosVisualNodeV3 {
  type: "component";
  name: "Desmos";
  props: ChapterDesmosVisualProps;
}

export interface ChapterDesmosVisualProps {
  name: "Desmos";
  id: string; // 1.., matches \S
  kind: "2d" | "3d";
  data: ChapterJsonValueV3;
}

export type ChapterJsonValueV3 =
  | null
  | boolean
  | number
  | string
  | ChapterJsonValueV3[]
  | { [key: string]: ChapterJsonValueV3 };

export type ChapterBlockNodeV3 =
  | ChapterParagraphNodeV3
  | ChapterHeadingNodeV3
  | ChapterListNodeV3
  | ChapterContainerNodeV3
  | ChapterTableNodeV3
  | ChapterTableRowNodeV3
  | ChapterTableCellNodeV3
  | ChapterThematicBreakNodeV3
  | ChapterCodeBlockNodeV3
  | ChapterMathBlockNodeV3
  | ChapterImageNodeV3
  | ChapterComponentNodeV3;

export type ChapterInlineNodeV3 =
  | ChapterInlineTextNodeV3
  | ChapterInlineContainerNodeV3
  | ChapterLinkNodeV3
  | ChapterGlossaryRefNodeV3;

export interface ChapterInlineTextNodeV3 {
  type: "text" | "inlineCode" | "mathInline";
  value: string;
}

export interface ChapterInlineContainerNodeV3 {
  type: "emphasis" | "strong";
  children: ChapterInlineNodeV3[];
}

export interface ChapterLinkNodeV3 {
  type: "link";
  href: string;
  title?: string;
  children: ChapterInlineNodeV3[];
}

export interface ChapterGlossaryRefNodeV3 {
  type: "glossaryRef";
  termId: string; // 1.., matches \S
  children: ChapterInlineNodeV3[];
}

export interface ChapterParagraphNodeV3 {
  type: "paragraph";
  children: ChapterInlineNodeV3[];
}

export interface ChapterHeadingNodeV3 {
  type: "heading";
  depth: number; // 1..6
  id: string; // chapter-overview | <digits>.<digits>[.<digits>]
  children: ChapterInlineNodeV3[];
}

export interface ChapterListNodeV3 {
  type: "list";
  ordered: boolean;
  start?: number; // >= 1
  children: ChapterBlockNodeV3[];
}

export interface ChapterContainerNodeV3 {
  type: "listItem" | "blockquote";
  children: ChapterBlockNodeV3[];
}

export interface ChapterTableNodeV3 {
  type: "table";
  align: Array<"left" | "center" | "right" | null>;
  children: ChapterTableRowNodeV3[];
}

export interface ChapterTableRowNodeV3 {
  type: "tableRow";
  children: ChapterTableCellNodeV3[];
}

export interface ChapterTableCellNodeV3 {
  type: "tableCell";
  children: ChapterInlineNodeV3[];
}

export interface ChapterThematicBreakNodeV3 {
  type: "thematicBreak";
}

export interface ChapterCodeBlockNodeV3 {
  type: "codeBlock";
  lang?: string;
  value: string;
}

export interface ChapterMathBlockNodeV3 {
  type: "mathBlock";
  value: string;
}

export interface ChapterImageNodeV3 {
  type: "image";
  src: string;
  alt: string;
  title?: string;
}

export type ChapterComponentNodeV3 =
  | ChapterCalloutNodeV3
  | ChapterExampleComponentNodeV3
  | ChapterDiagramComponentNodeV3
  | ChapterDesmosComponentNodeV3;

export interface ChapterCalloutNodeV3 {
  type: "component";
  name: "Callout";
  props: ChapterCalloutProps;
  children?: ChapterBlockNodeV3[];
}

export interface ChapterCalloutProps {
  name: "Callout";
  type: "example" | "important" | "note" | "tip" | "warning";
}

export interface ChapterExampleComponentNodeV3 {
  type: "component";
  name: "Example";
  props: ChapterExampleComponentProps;
  children?: ChapterBlockNodeV3[];
}

export interface ChapterExampleComponentProps {
  name: "Example";
  id: string; // 1.., matches \S
  from: string[]; // ChapterSectionIdV3[]
  concepts: string[]; // ChapterSectionIdV3[]
  title: string;
  question: ChapterBlockNodeV3[];
  answer: ChapterBlockNodeV3[];
}

export interface ChapterDiagramComponentNodeV3 {
  type: "component";
  name: "Diagram";
  props: ChapterDiagramComponentProps;
  children?: ChapterBlockNodeV3[];
}

export interface ChapterDiagramComponentProps {
  name: "Diagram";
  id: string; // 1.., matches \S
  kind: "mermaid" | "tikz";
  title?: string;
}

export interface ChapterDesmosComponentNodeV3 {
  type: "component";
  name: "Desmos";
  props: ChapterDesmosComponentProps;
  children?: ChapterBlockNodeV3[];
}

export interface ChapterDesmosComponentProps {
  name: "Desmos";
  id: string; // 1.., matches \S
  kind: "2d" | "3d";
  data: ChapterJsonValueV3;
}

// ---------------------------------------------------------------------------
// Desmos script proxy
// ---------------------------------------------------------------------------

export interface DesmosScriptDocument {
  kind: "2d" | "3d";
  apiVersion: string; // 1..64
  scriptSha256: string; // ^[a-f0-9]{64}$
  script: string; // maxLength 5 MiB
}

// ---------------------------------------------------------------------------
// Service metadata
// ---------------------------------------------------------------------------

export interface Health {
  status: "ok";
  checkedAt: string; // date-time
}

export interface VersionInfo {
  apiVersion: "1";
  minimumClientVersion: SemVer;
  serverVersion: SemVer;
}

// ---------------------------------------------------------------------------
// AI chat
// ---------------------------------------------------------------------------

export interface AIChatRequest {
  tier?: "low" | "medium" | "high" | "extra"; // default "low"
  message: string; // 1..4000, at least one non-whitespace char after trimming
  history: AIChatMessage[]; // maxItems 6, combined content <= 12000
  context: AIChatContext[]; // maxItems 8, combined text <= 12000
  noteTitle: string; // maxLength 300
  webSearch: boolean;
  visitorId: string; // uuid
}

export interface AIChatMessage {
  role: "user" | "assistant";
  content: string; // maxLength 4000
}

export interface AIChatContext {
  title: string; // maxLength 300
  text: string; // maxLength 12000
}

export interface AIChatUsage {
  promptTokens: number; // 0..MAX_SAFE_INTEGER
  completionTokens: number; // 0..MAX_SAFE_INTEGER
  requestsRemaining: number; // 0..MAX_SAFE_INTEGER
}

export interface AIChatResponse {
  answer: string;
  usage: AIChatUsage;
  model: string; // 1..128
  tier: "low" | "medium" | "high" | "extra";
}

// ---------------------------------------------------------------------------
// Chat
// ---------------------------------------------------------------------------

export interface ChatMessage {
  seq: number; // 0..MAX_SAFE_INTEGER
  userName: string; // 1..40
  text: string; // 1..500
  createdAt: number; // Unix timestamp in ms
}

export interface ChatMessagesResponse {
  messages: ChatMessage[]; // maxItems 50
}

export interface ChatMessageRequest {
  text: string; // 1..500, normalized before validation
}

export interface ChatMessageCreatedResponse {
  message: ChatMessage;
}

// ---------------------------------------------------------------------------
// Pre-auth rate limits
// ---------------------------------------------------------------------------

export type AuthRateLimitAction =
  | "email-signup"
  | "password-login"
  | "signup-code-resend"
  | "signup-code-verify"
  | "password-reset";

export interface AuthRateLimitRequest {
  action: AuthRateLimitAction;
}

export interface AuthRateLimitAllowed {
  allowed: true;
}

// ---------------------------------------------------------------------------
// User data (/me)
// ---------------------------------------------------------------------------

export interface ProfilePatchRequest {
  accountId?: string; // ^[a-z0-9][a-z0-9_-]{2,31}$, minLength 3 maxLength 32
  userName?: string; // 1..40
  // minProperties 1: at least one key
}

export interface ProfileResponse {
  accountId: string; // ^[a-z0-9][a-z0-9_-]{2,31}$
  userName: string; // 1..40
}

export interface SessionRequest {
  sessionId: string; // uuid
}

export interface SessionResponse {
  authUserId: string; // uuid
  userId: string; // 1..128
  userName: string; // 1..40
  githubUserId: string | null; // maxLength 128
  githubUsername: string | null; // maxLength 39
  needsSetup: boolean;
}

export interface AIUsageSummary {
  month_requests: number; // 0..MAX_SAFE_INTEGER
  month_prompt_tokens: number; // 0..MAX_SAFE_INTEGER
  month_completion_tokens: number; // 0..MAX_SAFE_INTEGER
  all_time_requests: number; // 0..MAX_SAFE_INTEGER
  all_time_prompt_tokens: number; // 0..MAX_SAFE_INTEGER
  all_time_completion_tokens: number; // 0..MAX_SAFE_INTEGER
}

export interface EmailChangeVerificationRequest {
  captchaToken: string; // 1..2048, Turnstile token; never logged or returned
}

export interface EmailChangeVerificationResponse {
  verified: true;
}

export interface Me {
  id: string; // maxLength 128
  displayName: string | null; // maxLength 128
  createdAt: string; // date-time
}

export interface UserProgress {
  resume: ResumePosition | null;
  bookmarks: Bookmark[]; // maxItems 1000, uniqueItems
  glossary: GlossaryState[]; // maxItems 500
}

export interface ResumePosition {
  noteId: string; // maxLength 128
  position: string; // 1..256
  updatedAt: string; // date-time
}

export interface Bookmark {
  noteId: string; // maxLength 128
  anchor: string; // 1..256
  label: string | null; // maxLength 256
  createdAt: string; // date-time
}

export interface GlossaryState {
  noteId: string; // maxLength 128
  termId: string; // maxLength 128
  expanded: boolean;
}

export interface UserSettings {
  theme: "system" | "light" | "dark";
  fontScale: number; // 0.75..2
  reader: ReaderSettings;
  updatedAt: string; // date-time
}

export interface ReaderSettings {
  lineWidth: "narrow" | "comfortable" | "wide";
  showGlossary: boolean;
}

// ---------------------------------------------------------------------------
// Administration (/admin)
// ---------------------------------------------------------------------------

export interface ClientRegistryEntry {
  id: string; // ^[a-zA-Z0-9][a-zA-Z0-9_-]{2,63}$
  name: string; // 1..128
  type: ClientType;
  scopes: ClientScope[]; // uniqueItems
  rateLimit: RateLimit;
  status: ClientStatus;
  createdAt: string; // date-time
  lastSeenAt: string | null; // date-time
  keys: ClientKeyMetadata[]; // maxItems 10
}

export interface ClientPage {
  items: ClientRegistryEntry[]; // maxItems 100
  page: PageInfo;
}

export interface CreateClientRequest {
  name: string; // 1..128
  type: "first-party-public" | "first-party-server";
  scopes: ClientScope[]; // 1..5, uniqueItems
  publicKey?: string; // base64 Ed25519, 44 chars; required for first-party-server
}

export interface EditClientRequest {
  name?: string; // 1..128
  scopes?: ClientScope[]; // 1..5, uniqueItems
  // minProperties 1: at least one key
}

export interface ClientControls {
  enabled: boolean;
  rateLimit: RateLimit;
}

export interface RateLimit {
  requests: number; // 1..100000
  windowSeconds: number; // 1..86400
  burst: number; // 1..10000
}

export interface RotateClientKeyRequest {
  publicKey: string; // base64 Ed25519, 44 chars
}

export interface ClientKeyMetadata {
  keyId: string; // ^[a-zA-Z0-9][a-zA-Z0-9_-]{2,63}$
  algorithm: "Ed25519";
  publicKey: string; // base64, 44 chars
  publicKeyFingerprint: string; // ^sha256:[a-f0-9]{64}$
  status: "active" | "revoked" | "superseded";
  createdAt: string; // date-time
  revokedAt: string | null; // date-time
}

export interface KeyRevocation {
  clientId: string; // maxLength 64
  keyId: string; // maxLength 64
  status: "revoked";
  revokedAt: string; // date-time
  denylistApplied: true;
}

export interface UsagePage {
  items: ClientUsage[]; // maxItems 100
  page: PageInfo;
  from: string; // date-time
  to: string; // date-time
}

export interface ClientUsage {
  clientId: string; // maxLength 64
  windowStart: string; // date-time
  windowEnd: string; // date-time
  requestCount: number; // >= 0
  errorCount: number; // >= 0
  statusCounts: Record<string, number>; // propertyNames ^[1-5][0-9]{2}$, values >= 0
}

export interface ErrorEventPage {
  items: SanitizedErrorEvent[]; // maxItems 100
  page: PageInfo;
}

export interface SanitizedErrorEvent {
  requestId: string; // uuid
  occurredAt: string; // date-time
  code: string; // maxLength 64
  status: number; // 400..599
  operationId: string; // maxLength 128
  clientId: string | null; // maxLength 64
}

export interface AuditEventPage {
  items: AuditEvent[]; // maxItems 100
  page: PageInfo;
}

export type AuditEventType =
  | "auth.failure"
  | "client.created"
  | "client.updated"
  | "client.disabled"
  | "client.enabled"
  | "key.rotated"
  | "key.revoked"
  | "rate-limit.updated"
  | "feature-flags.updated";

export interface AuditEvent {
  id: string; // uuid
  occurredAt: string; // date-time
  eventType: AuditEventType;
  actorId: string; // maxLength 128
  clientId: string | null; // maxLength 64
  targetId: string | null; // maxLength 128
  outcome: "success" | "denied" | "failure";
  requestId: string | null; // uuid
}

export interface FeatureFlags {
  mdxEnabled: boolean;
  mdxStyledRendering: boolean;
  minimumClientVersion: SemVer;
  updatedAt: string; // date-time, readOnly
  updatedBy: string; // maxLength 128, readOnly
}

// ---------------------------------------------------------------------------
// Public indexes
// ---------------------------------------------------------------------------

export interface PublicRepositoryIndex {
  schemaVersion: 1;
  entries: Record<string, PublicRepositoryLookupRecord>; // keys "owner/repo"
}

export interface PublicRepositoryLookupRecord {
  branch: string; // 1..255
  classOrStream: "commerce" | "developer" | "humanities" | "lowersecondary" | "science";
  commitSha: string | null; // ^[A-Fa-f0-9]{40}$
  id: string; // 1..128
  lfs: boolean;
  mdxStyledRendering: boolean;
  name: string; // 1..255
  owner: string; // 1..100
  pages: boolean;
  priority: number | null;
  repoName: string; // 1..100
  root: string; // maxLength 1024
}

export interface PublicTreeIndex {
  schemaVersion: 1;
  entries: Record<string, PublicFileLookupRecord>; // keys "owner/repo/path"
}

export interface PublicFileLookupRecord {
  branch: string; // 1..255
  commitSha: string | null; // ^[A-Fa-f0-9]{40}$
  fileName: string; // 1..255
  filePath: string; // 1..1024
  fileSha: string; // ^[A-Fa-f0-9]{40}$
  repository: string; // 3..201
  repositoryId: string; // 1..128
  root: string; // maxLength 1024
}

export interface PublicMdxRenderResponse {
  schemaVersion: 1;
  owner: string; // 1..100
  repo: string; // 1..100
  path: string; // 1..1024
  branch: string; // 1..255
  commitSha: string | null; // ^[A-Fa-f0-9]{40}$
  fileSha: string; // ^[a-f0-9]{40}$
  source: string; // maxLength 2 MiB
  html: string; // maxLength 8 MiB
  tree: PublicMdxSection[]; // maxItems 10000
  searchIndex: PublicMdxSearchBlock[]; // maxItems 100000
  figures: PublicMdxFigure[]; // maxItems 10000
}

export interface PublicMdxSection {
  id: string; // 1..256
  number: string; // 1..32
  title: string; // 1..512
  level: number; // 1..6
  children: PublicMdxSection[]; // maxItems 10000
}

export interface PublicMdxSearchBlock {
  sectionId: string; // 1..256
  blockId: string; // 1..256
  text: string; // 1..16384
}

export interface PublicMdxFigure {
  id: string; // 1..128
  sectionId: string | null; // maxLength 256
  type: "mermaid" | "tikz" | "desmos" | "desmos3d";
  source: string; // maxLength 65536
}

// ---------------------------------------------------------------------------
// Telemetry
// ---------------------------------------------------------------------------

export type PageViewRoute =
  | "/"
  | "/lowersecondary"
  | "/science"
  | "/commerce"
  | "/humanities"
  | "/developers";

export interface PageViewRequest {
  route: PageViewRoute;
}

// ---------------------------------------------------------------------------
// Client response envelope
// ---------------------------------------------------------------------------

export interface ApiResponse<T> {
  data: T;
  status: number;
  statusText: string;
  headers: Headers;
  url: string;
  readonly ok: true;
}
