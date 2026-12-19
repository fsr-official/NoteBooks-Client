import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { isRepositoryMdxRenderingEnabled } from "../src/lib/mdx-feature-flag";

describe("repository MDX rendering setting", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  function mockIndex(entries: Record<string, { owner: string; repoName: string; mdxStyledRendering: boolean }>) {
    vi.stubEnv("NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL", "https://api.example.com");
    return vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(JSON.stringify({ schemaVersion: 1, entries }), { status: 200 }),
    );
  }

  it("enables only a repository entry with the setting enabled", async () => {
    const fetchMock = mockIndex({
      "fsr-official/notebooks-developers": {
        owner: "fsr-official",
        repoName: "NoteBooks-Developers",
        mdxStyledRendering: true,
      },
    });

    await expect(isRepositoryMdxRenderingEnabled("Fsr-Official", "NoteBooks-Developers"))
      .resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.example.com/public-indexes/repositories",
      expect.objectContaining({
        headers: expect.objectContaining({ "X-Client-ID": "site-public" }),
      }),
    );
  });

  it("keeps missing and disabled repository rows off", async () => {
    mockIndex({
      "owner-disabled/repo": {
        owner: "owner-disabled",
        repoName: "repo",
        mdxStyledRendering: false,
      },
    });

    await expect(isRepositoryMdxRenderingEnabled("owner-disabled", "repo"))
      .resolves.toBe(false);
    await expect(isRepositoryMdxRenderingEnabled("owner-missing", "repo"))
      .resolves.toBe(false);
  });
});
