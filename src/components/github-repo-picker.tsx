"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { apiClient } from "@/lib/api-client";
import { getStoredAccessToken } from "@/lib/auth-client";

interface GitHubRepo {
  repoFullName: string;
  repoOwner: string;
  repoName: string;
  isEnabled: boolean;
  addedAt: string;
}

const RETURN_PATH = "/account/github";

export function GitHubRepoPicker() {
  const router = useRouter();
  const [repos, setRepos] = useState<GitHubRepo[] | null>(null);
  const [filter, setFilter] = useState("");
  const [pendingRepo, setPendingRepo] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reconcilingRepo, setReconcilingRepo] = useState<string | null>(null);
  const [reconcileError, setReconcileError] = useState<string | null>(null);
  const [webhookStatus, setWebhookStatus] = useState<Record<string, "idle" | "registered" | "registering" | "error">>({});
  const [webhookError, setWebhookError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    void (async () => {
      const accessToken = getStoredAccessToken();
      if (!accessToken) {
        router.replace(`/login?next=${encodeURIComponent(RETURN_PATH)}`);
        return;
      }
      try {
        const result = await apiClient.getGithubRepos(accessToken);
        if (active) setRepos(result.repos);
      } catch (loadError) {
        if (active) {
          setRepos([]);
          setError(loadError instanceof Error ? loadError.message : "Unable to load your GitHub repositories.");
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [router]);

  const visibleRepos = useMemo(() => {
    if (!repos) return [];
    const needle = filter.trim().toLowerCase();
    if (!needle) return repos;
    return repos.filter((repo) => repo.repoFullName.toLowerCase().includes(needle));
  }, [repos, filter]);

  const enabledCount = useMemo(
    () => (repos ?? []).filter((repo) => repo.isEnabled).length,
    [repos],
  );

  async function linkGitHub() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const accessToken = getStoredAccessToken();
      if (!accessToken) {
        router.replace(`/login?next=${encodeURIComponent(RETURN_PATH)}`);
        return;
      }
      const { url } = await apiClient.getGithubOAuthUrl(RETURN_PATH, accessToken);
      window.location.href = url;
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : "Unable to start GitHub linking.");
      setBusy(false);
    }
  }

  async function toggleRepo(repo: GitHubRepo) {
    const accessToken = getStoredAccessToken();
    if (!accessToken) {
      router.replace(`/login?next=${encodeURIComponent(RETURN_PATH)}`);
      return;
    }
    const nextEnabled = !repo.isEnabled;
    const key = repo.repoFullName;

    setPendingRepo(key);
    setError("");
    setMessage("");
    setRepos((current) => current?.map((item) => (
      item.repoFullName === key ? { ...item, isEnabled: nextEnabled } : item
    )) ?? current);

    try {
      await apiClient.patchGithubRepo(repo.repoOwner, repo.repoName, nextEnabled, accessToken);
      setMessage(nextEnabled
        ? `${repo.repoFullName} is now available for notes access.`
        : `${repo.repoFullName} is no longer available for notes access.`);
    } catch (toggleError) {
      setRepos((current) => current?.map((item) => (
        item.repoFullName === key ? { ...item, isEnabled: repo.isEnabled } : item
      )) ?? current);
      setError(toggleError instanceof Error ? toggleError.message : "Unable to update this repository.");
    } finally {
      setPendingRepo("");
    }
  }

  async function reconcileRepo(repo: GitHubRepo) {
    const accessToken = getStoredAccessToken();
    if (!accessToken) {
      router.replace(`/login?next=${encodeURIComponent(RETURN_PATH)}`);
      return;
    }
    setReconcilingRepo(repo.repoFullName);
    setReconcileError("");
    try {
      await apiClient.postGithubRepoEnqueue(repo.repoOwner, repo.repoName, "main", accessToken);
      setMessage(`${repo.repoFullName} reconciliation enqueued.`);
    } catch (reconcileError) {
      setReconcileError(
        reconcileError instanceof Error
          ? reconcileError.message
          : `Unable to enqueue reconciliation for ${repo.repoFullName}.`,
      );
    } finally {
      setReconcilingRepo(null);
    }
  }

  async function registerWebhook(repo: GitHubRepo) {
    const accessToken = getStoredAccessToken();
    if (!accessToken) {
      router.replace(`/login?next=${encodeURIComponent(RETURN_PATH)}`);
      return;
    }
    const key = repo.repoFullName;
    setWebhookError(null);
    setWebhookStatus((current) => ({ ...current, [key]: "registering" }));
    try {
      const existing = await apiClient.getGithubRepoWebhook(repo.repoOwner, repo.repoName, accessToken);
      if (existing.registered) {
        setWebhookStatus((current) => ({ ...current, [key]: "registered" }));
        setMessage(`${repo.repoFullName} webhook is already registered.`);
        return;
      }
      const result = await apiClient.postGithubRepoWebhook(repo.repoOwner, repo.repoName, accessToken);
      setWebhookStatus((current) => ({ ...current, [key]: "registered" }));
      setMessage(result.alreadyRegistered
        ? `${repo.repoFullName} webhook is already registered.`
        : `${repo.repoFullName} webhook registered.`);
    } catch (webhookErrorValue) {
      setWebhookStatus((current) => ({ ...current, [key]: "error" }));
      setWebhookError(
        webhookErrorValue instanceof Error
          ? webhookErrorValue.message
          : `Unable to register the webhook for ${repo.repoFullName}.`,
      );
    }
  }

  if (repos === null) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <span className="loading-spinner" />
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card github-repo-card">
        <Link className="brand auth-brand" href="/" aria-label="NoteBooks home">
          <span className="brand-mark">n</span><span>NoteBooks</span>
        </Link>
        <span className="eyebrow"><span className="eyebrow-line" /> GITHUB REPOSITORIES</span>
        <h1>Choose your note sources.</h1>
        <p className="auth-description">
          Pick the GitHub repositories NoteBooks may read notes from. Only the repositories you
          enable are exposed to the reader.
        </p>

        {repos.length === 0 ? (
          <>
            <p className="auth-description">
              Link your GitHub account to list your repositories, then select the ones you want to use.
            </p>
            {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
            <button className="auth-submit" type="button" disabled={busy} onClick={() => void linkGitHub()}>
              {busy ? "Please wait…" : "Link GitHub"}
            </button>
          </>
        ) : (
          <>
            <div className="github-repos-toolbar">
              <label className="github-repos-search">
                <span className="visually-hidden">Filter repositories</span>
                <input
                  type="search"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  placeholder="Filter repositories…"
                  autoComplete="off"
                />
              </label>
              <span className="github-repos-count">
                {enabledCount} of {repos.length} enabled
              </span>
            </div>

            {visibleRepos.length === 0 ? (
              <p className="github-repo-empty">No repositories match “{filter.trim()}”.</p>
            ) : (
              <ul className="github-repo-list">
                {visibleRepos.map((repo) => (
                  <li className="github-repo-row" key={repo.repoFullName}>
                    <label className="github-repo-label">
                      <input
                        type="checkbox"
                        checked={repo.isEnabled}
                        disabled={pendingRepo === repo.repoFullName}
                        onChange={() => void toggleRepo(repo)}
                      />
                      <span className="github-repo-meta">
                        <strong>{repo.repoName}</strong>
                        <small>{repo.repoOwner}</small>
                      </span>
                    </label>
                    {repo.isEnabled && (
                      <>
                        <button
                          className="github-repo-reconcile"
                          type="button"
                          disabled={
                            pendingRepo === repo.repoFullName
                            || reconcilingRepo === repo.repoFullName
                            || busy
                          }
                          onClick={() => void reconcileRepo(repo)}
                        >
                          {reconcilingRepo === repo.repoFullName ? "Reconciling…" : "Reconcile now"}
                        </button>
                        <button
                          className={`github-repo-webhook${webhookStatus[repo.repoFullName] === "registered" ? " github-repo-webhook-registered" : ""}${webhookStatus[repo.repoFullName] === "registering" ? " github-repo-webhook-busy" : ""}`}
                          type="button"
                          disabled={
                            pendingRepo === repo.repoFullName
                            || webhookStatus[repo.repoFullName] === "registering"
                            || busy
                          }
                          onClick={() => void registerWebhook(repo)}
                          title="Register a GitHub push webhook so repository updates reconcile automatically on push."
                        >
                          {webhookStatus[repo.repoFullName] === "registered"
                            ? "Webhook registered"
                            : webhookStatus[repo.repoFullName] === "registering"
                              ? "Registering…"
                              : "Register webhook"}
                        </button>
                      </>
                    )}
                    <span className={repo.isEnabled ? "github-repo-badge enabled" : "github-repo-badge"}>
                      {repo.isEnabled ? "ENABLED" : "OFF"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {message && <p className="auth-feedback" role="status">{message}</p>}
        {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
        {reconcileError && <p className="auth-feedback auth-error" role="alert">{reconcileError}</p>}
        {webhookError && <p className="auth-feedback auth-error" role="alert">{webhookError}</p>}

        <Link className="auth-secondary auth-signout" href="/account/settings">Back to account settings</Link>
      </section>
    </main>
  );
}
