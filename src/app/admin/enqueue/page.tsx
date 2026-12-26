"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getStoredAccessToken } from "@/lib/auth-client";
import { queueRepositoryUpdates } from "@/lib/repository-update-queue";

interface QueueResult {
  repository: string;
  status: "queued" | "failed";
  messageId?: string;
}

export default function AdminEnqueuePage() {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [specs, setSpecs] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<QueueResult[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAccessToken(getStoredAccessToken());
  }, []);

  if (!accessToken) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <Link className="brand auth-brand" href="/" aria-label="NoteBooks home">
            <span className="brand-mark">n</span><span>NoteBooks</span>
          </Link>
          <span className="eyebrow"><span className="eyebrow-line" /> ADMIN</span>
          <h1>Repository Reconciliation</h1>
          <p className="auth-description">
            Sign in to enqueue repository-update jobs. Jobs are published to QStash and delivered
            to the Backend worker at <code>/api/workflows/repository-update</code>.
          </p>
          <p className="auth-description">You are not signed in.</p>
          <Link className="auth-submit" href="/login?next=/admin/enqueue">
            Sign in
          </Link>
        </section>
      </main>
    );
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError("");
    setResults(null);

    const lines = specs
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const repositories = lines.map((spec) => {
      const [repoPart, branch = "main"] = spec.split("@");
      const [repo_owner, repo_name] = repoPart.split("/");
      return { repo_owner, repo_name, branch };
    });

    try {
      const queued = await queueRepositoryUpdates(repositories, "admin-ui");
      setResults(queued);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to enqueue repositories. Make sure QSTASH_TOKEN and APP_BASE_URL are configured.",
      );
    } finally {
      setBusy(false);
    }
  }

  const queuedCount = results?.filter((r) => r.status === "queued").length ?? 0;
  const failedCount = results?.filter((r) => r.status === "failed").length ?? 0;

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand auth-brand" href="/" aria-label="NoteBooks home">
          <span className="brand-mark">n</span><span>NoteBooks</span>
        </Link>
        <span className="eyebrow"><span className="eyebrow-line" /> ADMIN</span>
        <h1>Repository Reconciliation</h1>
        <p className="auth-description">
          Enqueue repository-update jobs for QStash delivery to the Backend worker. Enter one
          repository spec per line in the format <code>owner/repo@branch</code> (branch defaults
          to <code>main</code>).
        </p>

        {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            Repository specs
            <textarea
              value={specs}
              onChange={(event) => setSpecs(event.target.value)}
              placeholder="owner/repo@branch&#10;owner2/repo2@dev"
              rows={6}
              required
            />
            <small>
              One spec per line. Format: <code>owner/repo@branch</code>. Branch defaults to{" "}
              <code>main</code>.
            </small>
          </label>
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? "Enqueuing…" : "Enqueue repositories"}
          </button>
        </form>

        {results && (
          <section className="auth-feedback" role="status">
            <p>
              {queuedCount} queued, {failedCount} failed out of {results.length} repository(ies).
            </p>
            <ul className="github-repo-list">
              {results.map((result) => (
                <li className="github-repo-row" key={result.repository}>
                  <span className={result.status === "queued" ? "github-repo-badge enabled" : "github-repo-badge"}>
                    {result.status.toUpperCase()}
                  </span>
                  <strong>{result.repository}</strong>
                  {result.messageId && <small> {result.messageId}</small>}
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="auth-description">
          Alternatively, run manually:<br />
          <code>pnpm repos:enqueue owner/repo@branch</code>
        </p>
        <AuthFooter />
      </section>
    </main>
  );
}

function AuthFooter() {
  return (
    <footer className="auth-footer">
      <Link href="/">← Back to NoteBooks</Link>
    </footer>
  );
}
