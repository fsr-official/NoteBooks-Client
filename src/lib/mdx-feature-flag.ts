import "server-only";

/**
 * MDX rendering flags are owned by the Backend.
 *
 * The client reads them from `GET /api/v1/feature-flags` and
 * `GET /api/v1/public-indexes/repositories`, so no Supabase credentials or
 * feature-flag configuration live in the client bundle.
 */

interface PublicFeatureFlags {
  mdxEnabled: boolean;
  mdxStyledRendering: boolean;
  minimumClientVersion: string;
}

interface PublicRepositoryRecord {
  owner: string;
  repoName: string;
  mdxStyledRendering: boolean;
}

interface PublicRepositoryIndex {
  schemaVersion: 1;
  entries: Record<string, PublicRepositoryRecord>;
}

const CACHE_TTL_MS = 15_000;
const PUBLIC_CLIENT_ID = "site-public";

let cachedFlags: { value: PublicFeatureFlags; expiresAt: number } | null = null;
let pendingFlags: Promise<PublicFeatureFlags> | null = null;

const repositoryCache = new Map<string, { enabled: boolean; expiresAt: number }>();
const repositoryPending = new Map<string, Promise<boolean>>();

function backendBaseUrl(): string | null {
  const value = process.env.NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL?.replace(/\/$/, "");
  return value || null;
}

async function backendGet<T>(path: string): Promise<T> {
  const baseUrl = backendBaseUrl();
  if (!baseUrl) throw new Error("The Backend API base URL is not configured.");
  const response = await fetch(`${baseUrl}${path}`, {
    headers: {
      Accept: "application/json",
      "X-Client-ID": PUBLIC_CLIENT_ID,
    },
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!response.ok) {
    throw new Error(`The Backend returned HTTP ${response.status} for ${path}.`);
  }
  return await response.json() as T;
}

function isFeatureFlags(value: unknown): value is PublicFeatureFlags {
  return typeof value === "object"
    && value !== null
    && typeof (value as PublicFeatureFlags).mdxEnabled === "boolean"
    && typeof (value as PublicFeatureFlags).mdxStyledRendering === "boolean";
}

export async function isMdxRenderingEnabled(): Promise<boolean> {
  if (cachedFlags && cachedFlags.expiresAt > Date.now()) return cachedFlags.value.mdxEnabled;
  if (pendingFlags) return (await pendingFlags).mdxEnabled;

  pendingFlags = backendGet<unknown>("/feature-flags").then((value) => {
    if (!isFeatureFlags(value)) {
      throw new Error("The Backend returned invalid feature flags.");
    }
    cachedFlags = { value, expiresAt: Date.now() + CACHE_TTL_MS };
    return value;
  });

  try {
    return (await pendingFlags).mdxEnabled;
  } finally {
    pendingFlags = null;
  }
}

export async function isRepositoryMdxRenderingEnabled(
  owner: string,
  repository: string,
): Promise<boolean> {
  const key = `${owner.toLowerCase()}/${repository.toLowerCase()}`;
  const cachedRepository = repositoryCache.get(key);
  if (cachedRepository && cachedRepository.expiresAt > Date.now()) return cachedRepository.enabled;
  const pendingRepository = repositoryPending.get(key);
  if (pendingRepository) return pendingRepository;

  const request = (async () => {
    const index = await backendGet<PublicRepositoryIndex>("/public-indexes/repositories");
    const entry = index?.entries?.[key]
      ?? index?.entries?.[`${owner}/${repository}`];
    const enabled = entry?.mdxStyledRendering === true;
    repositoryCache.set(key, { enabled, expiresAt: Date.now() + CACHE_TTL_MS });
    return enabled;
  })();

  repositoryPending.set(key, request);
  try {
    return await request;
  } finally {
    if (repositoryPending.get(key) === request) repositoryPending.delete(key);
  }
}

export async function isTrustedMdxRepository(owner: string, repository: string): Promise<boolean> {
  return await isMdxRenderingEnabled()
    && await isRepositoryMdxRenderingEnabled(owner, repository);
}
