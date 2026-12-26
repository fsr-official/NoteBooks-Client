#!/usr/bin/env -S npx tsx
/**
 * Manual enqueue entrypoint for repository-update reconciliation.
 *
 * Usage:
 *   pnpm repos:enqueue owner/repo@branch
 *   pnpm repos:enqueue owner/repo@branch owner2/repo2@branch
 *
 * Requires NEXT_PUBLIC_NOTEBOOKS_API_BASE_URL and a Backend access token
 * (obtained via the Backend login flow). Posts enqueue requests to the
 * Backend endpoint POST /api/v1/github/repos/{owner}/{repo}/enqueue, which
 * authenticates the caller and publishes QStash jobs server-side.
 *
 * This is the Client-side entrypoint for the repository-update enqueuer
 * trigger. Full end-to-end automation additionally requires a
 * Backend-side trigger (GitHub webhook / QStash Schedule / admin endpoint)
 * which lives in NoteBooks-Backend, not this repo.
 */
import { apiClient } from "../src/lib/api-client";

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

  const accessToken = process.env.NOTEBOOKS_ACCESS_TOKEN;
  if (!accessToken) {
    console.error("NOTEBOOKS_ACCESS_TOKEN must be set in the environment.");
    process.exit(1);
  }

  const repositories = specs.map(parseRepoSpec);
  let failures = 0;

  for (const repository of repositories) {
    const name = `${repository.repo_owner}/${repository.repo_name}`;
    try {
      await apiClient.postGithubRepoEnqueue(
        repository.repo_owner,
        repository.repo_name,
        repository.branch,
        accessToken,
      );
      console.log(`✓ enqueued: ${name}`);
    } catch (error) {
      failures++;
      console.error(`✗ failed: ${name} — ${error instanceof Error ? error.message : String(error)}`);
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
