import { describe, expect, it } from "vitest";

import {
  createAdminRepositoryUpdateIdentity,
  isRepositoryUpdateIdentity,
  isRepositoryUpdateJob,
  repositoryUpdateDeduplicationId,
} from "../src/lib/repository-update-identity";

const validPushIdentity = { source: "push" as const, runId: "123456789", runAttempt: 1 };
const validReconciliationIdentity = { source: "reconciliation" as const, runId: "987654321", runAttempt: 3 };
const validAdminIdentity = { source: "admin" as const, requestId: "a1b2c3d4-e5f6-7890-abcd-ef1234567890" };

describe("isRepositoryUpdateIdentity", () => {
  it("accepts a valid push identity", () => {
    expect(isRepositoryUpdateIdentity(validPushIdentity)).toBe(true);
  });

  it("accepts a valid reconciliation identity", () => {
    expect(isRepositoryUpdateIdentity(validReconciliationIdentity)).toBe(true);
  });

  it("accepts a valid admin identity", () => {
    expect(isRepositoryUpdateIdentity(validAdminIdentity)).toBe(true);
  });

  it("rejects missing source", () => {
    expect(isRepositoryUpdateIdentity({ runId: "123", runAttempt: 1 })).toBe(false);
  });

  it("rejects push identity with non-numeric runId", () => {
    expect(isRepositoryUpdateIdentity({ source: "push", runId: "abc", runAttempt: 1 })).toBe(false);
  });

  it("rejects push identity with runAttempt 0", () => {
    expect(isRepositoryUpdateIdentity({ source: "push", runId: "123", runAttempt: 0 })).toBe(false);
  });

  it("rejects push identity with runAttempt above 1e6", () => {
    expect(isRepositoryUpdateIdentity({ source: "push", runId: "123", runAttempt: 1_000_001 })).toBe(false);
  });

  it("rejects admin identity with non-UUID requestId", () => {
    expect(isRepositoryUpdateIdentity({ source: "admin", requestId: "not-a-uuid" })).toBe(false);
  });

  it("rejects null and non-objects", () => {
    expect(isRepositoryUpdateIdentity(null)).toBe(false);
    expect(isRepositoryUpdateIdentity(undefined)).toBe(false);
    expect(isRepositoryUpdateIdentity("push")).toBe(false);
    expect(isRepositoryUpdateIdentity(123)).toBe(false);
  });
});

describe("isRepositoryUpdateJob", () => {
  const baseJob = {
    repository: "owner/repo",
    branch: "main",
    identity: validPushIdentity,
  };

  it("accepts a valid job", () => {
    expect(isRepositoryUpdateJob(baseJob)).toBe(true);
  });

  it("accepts a job with requestedBy", () => {
    expect(isRepositoryUpdateJob({ ...baseJob, requestedBy: "admin-user" })).toBe(true);
  });

  it("rejects missing repository", () => {
    expect(isRepositoryUpdateJob({ ...baseJob, repository: "" })).toBe(false);
  });

  it("rejects repository over 200 chars", () => {
    const longRepo = "a".repeat(201) + "/b";
    expect(isRepositoryUpdateJob({ ...baseJob, repository: longRepo })).toBe(false);
  });

  it("rejects repository with invalid characters", () => {
    expect(isRepositoryUpdateJob({ ...baseJob, repository: "owner repo" })).toBe(false);
  });

  it("rejects empty branch", () => {
    expect(isRepositoryUpdateJob({ ...baseJob, branch: "" })).toBe(false);
  });

  it("rejects branch over 200 chars", () => {
    expect(isRepositoryUpdateJob({ ...baseJob, branch: "a".repeat(201) })).toBe(false);
  });

  it("rejects invalid identity", () => {
    expect(isRepositoryUpdateJob({ ...baseJob, identity: { source: "push", runId: "abc", runAttempt: 1 } })).toBe(false);
  });

  it("rejects invalid requestedBy (too short)", () => {
    expect(isRepositoryUpdateJob({ ...baseJob, requestedBy: "ab" })).toBe(false);
  });

  it("rejects invalid requestedBy (uppercase)", () => {
    expect(isRepositoryUpdateJob({ ...baseJob, requestedBy: "AdminUser" })).toBe(false);
  });

  it("rejects null and non-objects", () => {
    expect(isRepositoryUpdateJob(null)).toBe(false);
    expect(isRepositoryUpdateJob(undefined)).toBe(false);
    expect(isRepositoryUpdateJob("job")).toBe(false);
  });
});

describe("createAdminRepositoryUpdateIdentity", () => {
  it("returns an admin identity with a UUID requestId", () => {
    const identity = createAdminRepositoryUpdateIdentity();
    expect(identity.source).toBe("admin");
    if (identity.source !== "admin") throw new Error("Expected admin identity");
    expect(typeof identity.requestId).toBe("string");
    expect(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(identity.requestId)).toBe(true);
    expect(isRepositoryUpdateIdentity(identity)).toBe(true);
  });

  it("returns unique requestIds on each call", () => {
    const first = createAdminRepositoryUpdateIdentity();
    const second = createAdminRepositoryUpdateIdentity();
    if (first.source !== "admin" || second.source !== "admin") {
      throw new Error("Expected admin identity");
    }
    expect(first.requestId).not.toBe(second.requestId);
  });
});

describe("repositoryUpdateDeduplicationId", () => {
  it("produces the same ID for the same job", () => {
    const job = { repository: "owner/repo", branch: "main", identity: validPushIdentity };
    const first = repositoryUpdateDeduplicationId(job);
    const second = repositoryUpdateDeduplicationId(job);
    expect(first).toBe(second);
    expect(first).toMatch(/^repo-update-[0-9a-f]{64}$/);
  });

  it("produces different IDs for different branches", () => {
    const main = repositoryUpdateDeduplicationId({ repository: "owner/repo", branch: "main", identity: validPushIdentity });
    const dev = repositoryUpdateDeduplicationId({ repository: "owner/repo", branch: "dev", identity: validPushIdentity });
    expect(main).not.toBe(dev);
  });

  it("produces different IDs for different runIds", () => {
    const job1 = { repository: "owner/repo", branch: "main", identity: { ...validPushIdentity, runId: "111" } };
    const job2 = { repository: "owner/repo", branch: "main", identity: { ...validPushIdentity, runId: "222" } };
    expect(repositoryUpdateDeduplicationId(job1)).not.toBe(repositoryUpdateDeduplicationId(job2));
  });

  it("is case-insensitive on repository", () => {
    const lower = repositoryUpdateDeduplicationId({ repository: "owner/repo", branch: "main", identity: validPushIdentity });
    const upper = repositoryUpdateDeduplicationId({ repository: "OWNER/REPO", branch: "main", identity: validPushIdentity });
    expect(lower).toBe(upper);
  });
});
