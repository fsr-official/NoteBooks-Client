"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiClient } from "@/lib/api-client";
import { getStoredAccessToken } from "@/lib/auth-client";

interface EnqueueResult {
  repository: string;
  status: "queued" | "failed";
}

interface AdminStatus {
  isAdmin: boolean;
  loading: boolean;
  error: string | null;
}

export default function AdminEnqueuePage() {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminStatus>({ isAdmin: false, loading: true, error: null });
  const [specs, setSpecs] = useState("");
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<EnqueueResult[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAccessToken(getStoredAccessToken());
  }, []);

  useEffect(() => {
    if (!accessToken) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setAdmin({ isAdmin: false, loading: false, error: null });
      return;
    }
    let active = true;
    void (async () => {
      try {
        const me = await apiClient.getAuthMe(accessToken);
        const role = (me.app_metadata?.role as string | undefined) ?? "user";
        if (active) setAdmin({ isAdmin: role === "admin", loading: false, error: null });
      } catch (_err) {
        if (active) setAdmin({ isAdmin: false, loading: false, error: "Unable to verify your account role." });
      }
    })();
    return () => { active = false; };
  }, [accessToken]);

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
            Enqueue repository-update jobs through the Backend enqueue endpoint.
            Jobs are authenticated against your signed-in session and scoped to
            your linked repositories.
          </p>
          <p className="auth-description">You are not signed in.</p>
          <Link className="auth-submit" href="/login?next=/admin/enqueue">
            Sign in
          </Link>
        </section>
      </main>
    );
  }

  if (admin.loading) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <Link className="brand auth-brand" href="/" aria-label="NoteBooks home">
            <span className="brand-mark">n</span><span>NoteBooks</span>
          </Link>
          <span className="eyebrow"><span className="eyebrow-line" /> ADMIN</span>
          <h1>Repository Reconciliation</h1>
          <p className="auth-description">Verifying administrator access…</p>
          <span className="loading-spinner" />
        </section>
      </main>
    );
  }

  if (!admin.isAdmin) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <Link className="brand auth-brand" href="/" aria-label="NoteBooks home">
            <span className="brand-mark">n</span><span>NoteBooks</span>
          </Link>
          <span className="eyebrow"><span className="eyebrow-line" /> ADMIN</span>
          <h1>Repository Reconciliation</h1>
          {admin.error && <p className="auth-feedback auth-error" role="alert">{admin.error}</p>}
          {!admin.error && (
            <p className="auth-feedback auth-error" role="alert">
              Administrator access is required to enqueue repository updates.
            </p>
          )}
          <Link className="auth-secondary" href="/">← Back to NoteBooks</Link>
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

    const results: EnqueueResult[] = [];

    if (!accessToken) {
      setError("No access token available. Sign in again.");
      setBusy(false);
      return;
    }

    for (const repository of repositories) {
      const name = `${repository.repo_owner}/${repository.repo_name}`;
      try {
        await apiClient.postGithubRepoEnqueue(
          repository.repo_owner,
          repository.repo_name,
          repository.branch,
          accessToken,
        );
        results.push({ repository: name, status: "queued" });
      } catch (err) {
        results.push({ repository: name, status: "failed" });
        console.error(`Unable to enqueue ${name}`, err);
      }
    }

    setResults(results);
    setBusy(false);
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
          Enqueue repository-update jobs through the Backend. Enter one
          repository spec per line in the format <code>owner/repo@branch</code> (branch defaults
          to <code>main</code>). Jobs are published to the Backend enqueue endpoint,
          which delivers them to the worker at <code>/api/workflows/repository-update</code>.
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
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="auth-description">
          Alternatively, run manually:<br />
          <code>pnpm repos:enqueue owner/repo@branch</code>
        </p>
        <Link className="auth-secondary" href="/">← Back to NoteBooks</Link>
      </section>
    </main>
  );
}
