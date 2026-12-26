#!/usr/bin/env -S npx tsx
/**
 * Manual enqueue entrypoint for QStash repository-update reconciliation.
 *
 * Usage:
 *   pnpm repos:enqueue owner/repo@branch
 *   pnpm repos:enqueue owner/repo@branch owner2/repo2@branch
 *
 * Requires QSTASH_TOKEN and APP_BASE_URL in the environment (.env.local).
 * Posts repository-update jobs to QStash, which delivers them to the
 * Backend worker at POST /api/workflows/repository-update.
 *
 * This is the Client-side entrypoint for the QStash enqueuer trigger
 * (milestone 3). Full end-to-end automation additionally requires a
 * Backend-side trigger (GitHub webhook / QStash Schedule / admin endpoint)
 * which lives in NoteBooks-Backend, not this repo.
 */
import { queueRepositoryUpdates } from "../src/lib/repository-update-queue";

function parseRepoSpec(spec: string): {
  repo_owner: string;
  repo_name: string;
  branch: string;
} {
  const [repoPart, branch = "main"] = spec.split("@");
  const [repo_owner, repo_name] = repoPart.split("/");
  if (!repo_owner || !repo_name) {
    throw new Error(`Invalid repo spec "${spec}": expected owner/repo[@branch]`);
  }
  return { repo_owner, repo_name, branch };
}

async function main(): Promise<void> {
  const specs = process.argv.slice(2);
  if (specs.length === 0) {
    console.error("Usage: pnpm repos:enqueue <owner/repo[@branch]> ...");
    process.exit(1);
  }

  const repositories = specs.map(parseRepoSpec);
  const results = await queueRepositoryUpdates(repositories, "manual-script");

  let failures = 0;
  for (const r of results) {
    if (r.status === "queued") {
      console.log(`✓ queued: ${r.repository} (${r.messageId})`);
    } else {
      console.error(`✗ failed: ${r.repository}`);
      failures++;
    }
  }

  if (failures > 0) {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
