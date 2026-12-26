import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { enqueueRepositoryUpdate } = vi.hoisted(() => ({
  enqueueRepositoryUpdate: vi.fn(),
}));

vi.mock("@/lib/qstash", () => ({
  enqueueRepositoryUpdate,
}));

import { queueRepositoryUpdates } from "../src/lib/repository-update-queue";

const baseRepo = { repo_owner: "owner", repo_name: "repo", branch: "main" };

describe("queueRepositoryUpdates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("queues all repositories and returns queued results", async () => {
    enqueueRepositoryUpdate.mockResolvedValue("msg-1");

    const results = await queueRepositoryUpdates([baseRepo, { ...baseRepo, repo_name: "repo2" }], "admin-user");

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({ repository: "owner/repo", status: "queued", messageId: "msg-1" });
    expect(results[1]).toEqual({ repository: "owner/repo2", status: "queued", messageId: "msg-1" });
    expect(enqueueRepositoryUpdate).toHaveBeenCalledTimes(2);
  });

  it("passes requestedBy through to each job", async () => {
    enqueueRepositoryUpdate.mockResolvedValue("msg-1");

    await queueRepositoryUpdates([baseRepo], "requester-1");

    const call = enqueueRepositoryUpdate.mock.calls[0][0];
    expect(call.requestedBy).toBe("requester-1");
  });

  it("uses a default admin identity when none is provided", async () => {
    enqueueRepositoryUpdate.mockResolvedValue("msg-1");

    await queueRepositoryUpdates([baseRepo]);

    const call = enqueueRepositoryUpdate.mock.calls[0][0];
    expect(call.identity.source).toBe("admin");
    expect(typeof call.identity.requestId).toBe("string");
  });

  it("accepts a custom identity", async () => {
    enqueueRepositoryUpdate.mockResolvedValue("msg-1");

    const customIdentity = { source: "reconciliation" as const, runId: "555", runAttempt: 2 };
    await queueRepositoryUpdates([baseRepo], undefined, customIdentity);

    const call = enqueueRepositoryUpdate.mock.calls[0][0];
    expect(call.identity).toEqual(customIdentity);
  });

  it("records failed repos without throwing", async () => {
    enqueueRepositoryUpdate.mockRejectedValueOnce(new Error("QStash unavailable"));
    enqueueRepositoryUpdate.mockResolvedValue("msg-2");

    const results = await queueRepositoryUpdates([baseRepo, { ...baseRepo, repo_name: "repo2" }]);

    expect(results[0]).toEqual({ repository: "owner/repo", status: "failed" });
    expect(results[1]).toEqual({ repository: "owner/repo2", status: "queued", messageId: "msg-2" });
  });

  it("limits concurrency to 4 workers", async () => {
    let running = 0;
    let maxRunning = 0;

    enqueueRepositoryUpdate.mockImplementation(async () => {
      running++;
      maxRunning = Math.max(maxRunning, running);
      // Simulate async work; release one slot at a time in order.
      await new Promise((resolve) => setTimeout(resolve, 25));
      running--;
      return "msg";
    });

    const repos = Array.from({ length: 8 }, (_, i) => ({ ...baseRepo, repo_name: `repo${i}` }));
    await queueRepositoryUpdates(repos);

    expect(maxRunning).toBeLessThanOrEqual(4);
  });

  it("returns empty array for empty input", async () => {
    const results = await queueRepositoryUpdates([]);
    expect(results).toEqual([]);
    expect(enqueueRepositoryUpdate).not.toHaveBeenCalled();
  });
});
