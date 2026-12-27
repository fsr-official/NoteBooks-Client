import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ApiClientError,
  apiClient,
  DEFAULT_NOTEBOOKS_API_BASE_URL,
  NOTEBOOKS_API_BASE_URL,
  NOTEBOOKS_PUBLIC_CLIENT_ID,
  publicMediaUrl,
  resolveNotebooksApiBaseUrl,
} from "../src/lib/api-client";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("static Backend API client", () => {
  it("keeps the placeholder API base by default", () => {
    expect(resolveNotebooksApiBaseUrl(undefined)).toBe(DEFAULT_NOTEBOOKS_API_BASE_URL);
    expect(NOTEBOOKS_API_BASE_URL).toBe(DEFAULT_NOTEBOOKS_API_BASE_URL);
  });

  it.each([
    ["HTTPS with a path", "https://api.example.com/notebooks/v1", "https://api.example.com/notebooks/v1/"],
    ["loopback HTTP", "http://127.0.0.1:8080/api/v1", "http://127.0.0.1:8080/api/v1/"],
    ["Electron app origin", "app://notebooks/api/v1/", "app://notebooks/api/v1/"],
  ])("accepts a configured %s API base", (_label, input, expected) => {
    expect(resolveNotebooksApiBaseUrl(input)).toBe(expected);
  });

  it.each([
    ["nonloopback HTTP", "http://api.example.com/api/v1/"],
    ["credentials", "https://user:password@api.example.com/api/v1/"],
    ["query", "https://api.example.com/api/v1/?debug=1"],
    ["fragment", "https://api.example.com/api/v1/#section"],
    ["unsupported scheme", "file:///api/v1/"],
  ])("rejects an unsafe configured API base with %s", (_label, input) => {
    expect(() => resolveNotebooksApiBaseUrl(input)).toThrow(
      "NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL",
    );
  });

  it("requests public content with encoded identity, required headers, and no ambient credentials", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("## Note", {
      status: 200,
      headers: {
        "Content-Type": "text/markdown",
        "X-Repository-Branch": "release",
        "X-File-SHA": "a".repeat(40),
        "X-Content-SHA256": "b".repeat(64),
      },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const signal = new AbortController().signal;

    const content = await apiClient.getPublicContent({
      owner: "owner name",
      repo: "repo+docs",
      path: "notes/chapter one.md",
    }, { signal });

    expect(content).toEqual({
      source: "## Note",
      contentType: "text/markdown",
      branch: "release",
      fileSha: "a".repeat(40),
      contentSha256: "b".repeat(64),
    });
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe(
      `${NOTEBOOKS_API_BASE_URL}public-content?owner=owner+name&repo=repo%2Bdocs&path=notes%2Fchapter+one.md`,
    );
    expect(init.credentials).toBe("omit");
    expect(init.signal).toBe(signal);
    expect(new Headers(init.headers).get("X-Client-ID")).toBe(NOTEBOOKS_PUBLIC_CLIENT_ID);
    expect(new Headers(init.headers).has("Authorization")).toBe(false);
  });

  it("returns null when the Backend has no pre-rendered MDX representation", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(apiClient.getPublicMdx({
      owner: "owner",
      repo: "repo",
      path: "notes/chapter.mdx",
    })).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it("keeps authenticated progress requests token-scoped and supports ETag updates", async () => {
    const progress = {
      resume: null,
      bookmarks: [],
      glossary: [],
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(progress), {
        status: 200,
        headers: { ETag: '"progress-v1"' },
      }))
      .mockResolvedValueOnce(new Response(JSON.stringify(progress), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const current = await apiClient.getMyProgress("private-token");
    expect(current).toEqual({ value: progress, etag: '"progress-v1"' });

    await apiClient.putMyProgress(progress, "private-token", { ifMatch: current.etag ?? undefined });

    const [readUrl, readInit] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const [writeUrl, writeInit] = fetchMock.mock.calls[1] as [URL, RequestInit];
    expect(readUrl.pathname).toBe("/api/v1/me/progress");
    expect(readInit.credentials).toBe("omit");
    expect(readInit.cache).toBe("no-store");
    expect(new Headers(readInit.headers).get("Authorization")).toBe("Bearer private-token");
    expect(writeUrl.pathname).toBe(readUrl.pathname);
    expect(writeInit.method).toBe("PUT");
    expect(new Headers(writeInit.headers).get("If-Match")).toBe('"progress-v1"');
    expect(JSON.parse(String(writeInit.body))).toEqual(progress);
  });

  it("preserves structured Backend errors without exposing credentials in request URLs", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { code: "VERSION_UNSUPPORTED", message: "Client update required." },
    }), {
      status: 426,
      headers: { "Retry-After": "30" },
    }));
    vi.stubGlobal("fetch", fetchMock);

    const request = apiClient.getHealth({ accessToken: "private-token" });
    await expect(request).rejects.toMatchObject({
      name: "ApiClientError",
      status: 426,
      code: "VERSION_UNSUPPORTED",
      retryAfter: "30",
      message: "Client update required.",
    } satisfies Partial<ApiClientError>);
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toBe(`${NOTEBOOKS_API_BASE_URL}health`);
    expect(url.toString()).not.toContain("private-token");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer private-token");
  });

  it("fetches GitHub webhook status with owner and repo as query parameters", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      registered: true,
      webhook: { id: 9, active: true, events: ["push"], url: "https://api.example.test/api/webhooks/github" },
      total: 1,
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const status = await apiClient.getGithubRepoWebhook("fsr-official", "NoteBooks-Backend", "private-token");
    expect(status).toEqual({
      registered: true,
      webhook: { id: 9, active: true, events: ["push"], url: "https://api.example.test/api/webhooks/github" },
      total: 1,
    });
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.pathname).toBe("/api/v1/github/repos/fsr-official/NoteBooks-Backend/webhook");
    expect(url.searchParams.get("owner")).toBe("fsr-official");
    expect(url.searchParams.get("repo")).toBe("NoteBooks-Backend");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer private-token");
    expect(url.toString()).not.toContain("private-token");
  });

  it("registers a GitHub webhook with a POST request and the access token", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      ok: true,
      alreadyRegistered: false,
      webhook: { id: 9, active: true, events: ["push"], url: "https://api.example.test/api/webhooks/github" },
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await apiClient.postGithubRepoWebhook("fsr-official", "NoteBooks-Backend", "private-token");
    expect(result).toEqual({
      ok: true,
      alreadyRegistered: false,
      webhook: { id: 9, active: true, events: ["push"], url: "https://api.example.test/api/webhooks/github" },
    });
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.pathname).toBe("/api/v1/github/repos/fsr-official/NoteBooks-Backend/webhook");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer private-token");
    expect(url.toString()).not.toContain("private-token");
  });

  it("builds public media URLs against the Backend API rather than a removed Client route", () => {
    expect(publicMediaUrl({
      owner: "owner",
      repo: "repo",
      path: "images/figure 1.png",
    }, "page=2")).toBe(
      `${NOTEBOOKS_API_BASE_URL}public-media?owner=owner&repo=repo&path=images%2Ffigure+1.png#page=2`,
    );
  });
});
