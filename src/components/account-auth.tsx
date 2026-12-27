"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { clearReaderChatHistory } from "@/lib/reader-chat-storage";
import { AuthCaptcha } from "@/components/auth-captcha";
import { getAuthCaptchaToken, useAuthCaptchaConfig } from "@/lib/auth-captcha";
import {
  bindAuthenticatedClientSession,
  updateAuthenticatedClientProfile,
} from "@/lib/client-session";
import { apiClient, type AuthRateLimitAction } from "@/lib/api-client";
import { login, signup, signOut as authSignOut, getStoredAccessToken } from "@/lib/auth-client";

type AuthMode = "login" | "register" | "account";

interface AccountAuthProps {
  mode: AuthMode;
}

interface BackendUser {
  id: string;
  email: string | null;
  user_metadata: Record<string, unknown> | null;
  app_metadata: Record<string, unknown> | null;
  needs_setup: boolean;
}

async function saveUserName(event: FormEvent<HTMLFormElement>, state: {
  accountLabel: string;
  accountUserName: string;
  setAccountUserName: (value: string) => void;
  setBusy: (value: boolean) => void;
  setError: (value: string) => void;
  setMessage: (value: string) => void;
}) {
  const { accountLabel, accountUserName, setAccountUserName, setBusy, setError, setMessage } = state;
  event.preventDefault();
  setBusy(true);
  setMessage("");
  setError("");
  try {
    const accessToken = getStoredAccessToken();
    if (!accessToken) throw new Error("Your session expired. Sign in again to continue.");

    const result = await apiClient.patchMyProfile(
      { userName: accountUserName },
      accessToken,
    );
    if (result.userName) {
      setAccountUserName(result.userName);
      updateAuthenticatedClientProfile(result.accountId || accountLabel, result.userName);
    }
    setMessage("Your User Name was updated.");
  } catch (authError) {
    setError(authError instanceof Error ? authError.message : "Unable to update your User Name.");
  } finally {
    setBusy(false);
  }
}

function GitHubMark() {
  return (
    <svg aria-hidden="true" className="github-mark" viewBox="0 0 16 16">
      <path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38l-.01-1.49c-2.23.48-2.7-.95-2.7-.95-.36-.92-.89-1.16-.89-1.16-.73-.5.06-.49.06-.49.8.06 1.22.82 1.22.82.72 1.22 1.88.87 2.34.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.96 0-.88.31-1.6.82-2.17-.08-.2-.36-1.03.08-2.14 0 0 .67-.21 2.2.83A7.65 7.65 0 0 1 8 4.32c.68 0 1.36.09 2 .27 1.53-1.04 2.2-.83 2.2-.83.44 1.11.16 1.94.08 2.14.51.57.82 1.29.82 2.17 0 3.08-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48l-.01 2.2c0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

function DiscordMark() {
  return <span aria-hidden="true" className="auth-provider-mark">D</span>;
}


function safeReturnPath(value: string | null): string {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

type AiUsageSummary = {
  month_requests: number;
  month_prompt_tokens: number;
  month_completion_tokens: number;
  all_time_requests: number;
  all_time_prompt_tokens: number;
  all_time_completion_tokens: number;
};

function AuthContent({ mode }: AccountAuthProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [accountId, setAccountId] = useState("");
  const [userName, setUserName] = useState("");
  const [signupOtp, setSignupOtp] = useState("");
  const [pendingSignupOtp, setPendingSignupOtp] = useState(false);
  const [forgotPassword, setForgotPassword] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [user, setUser] = useState<BackendUser | null>(null);
  const [identities, setIdentities] = useState<Array<{ provider: string }>>([]);
  const [accountLabel, setAccountLabel] = useState("");
  const [accountUserName, setAccountUserName] = useState("");
  const [aiUsage, setAiUsage] = useState<AiUsageSummary | null>(null);
  const [aiUsageUserId, setAiUsageUserId] = useState("");
  const [aiUsageError, setAiUsageError] = useState("");
  const [chatHistoryNotice, setChatHistoryNotice] = useState("");
  const [authLoading, setAuthLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { config: captchaConfig } = useAuthCaptchaConfig();
  const nextPath = safeReturnPath(searchParams.get("next"));
  const nextQuery = nextPath === "/" ? "" : `?next=${encodeURIComponent(nextPath)}`;

  function authCaptchaToken(): string | undefined {
    return getAuthCaptchaToken(captchaToken, captchaConfig);
  }

  function resetCaptcha() {
    setCaptchaToken("");
    setCaptchaResetKey((current) => current + 1);
  }

  async function checkAuthRateLimit(action: AuthRateLimitAction) {
    await apiClient.checkAuthRateLimit(action);
  }

  function clearSavedChatHistory() {
    if (!window.confirm("Clear all saved NoteBooks AI chat history from this browser? This cannot be undone.")) return;
    try {
      const count = clearReaderChatHistory();
      setChatHistoryNotice(count
        ? `Cleared ${count} saved ${count === 1 ? "chat" : "chats"} from this browser.`
        : "There are no saved AI chats in this browser.");
    } catch (clearError) {
      console.error("Could not clear saved reader chat history", clearError);
      setChatHistoryNotice("Saved chat history could not be cleared. Check your browser storage settings.");
    }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const accessToken = getStoredAccessToken();
        if (!accessToken) {
          if (active) setUser(null);
          if (active) setAuthLoading(false);
          return;
        }
        const me = await apiClient.getAuthMe(accessToken);
        if (!active) return;
        setUser({
          id: me.id,
          email: me.email,
          user_metadata: me.user_metadata,
          app_metadata: me.app_metadata,
          needs_setup: me.needs_setup,
        });
        // Identities are not yet exposed by the Backend /auth/me endpoint.
        setIdentities([]);
        if (mode === "account") {
          await bindAuthenticatedClientSession(accessToken);
          if (!active) return;
          setAccountLabel(me.id);
          const displayName = me.user_metadata?.display_name ?? me.user_metadata?.user_name;
          setAccountUserName(typeof displayName === "string" ? displayName : "");
        }
      } catch (authError) {
        if (!active) return;
        setError(authError instanceof Error ? authError.message : "Unable to check your sign-in status.");
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => { active = false; };
  }, [mode]);

  useEffect(() => {
    if (mode !== "account" || !user) return;
    let active = true;
    void (async () => {
      const accessToken = getStoredAccessToken();
      if (!accessToken) {
        if (active) setAiUsageError("No access token available.");
        return;
      }
      try {
        const summary = await apiClient.getMyAiUsage(accessToken);
        const counts = [
          summary.month_requests,
          summary.month_prompt_tokens,
          summary.month_completion_tokens,
          summary.all_time_requests,
          summary.all_time_prompt_tokens,
          summary.all_time_completion_tokens,
        ];
        if (counts.some((count) => !Number.isSafeInteger(count) || count < 0)) {
          throw new Error("AI usage returned an invalid summary.");
        }
        if (active) {
          setAiUsage(summary);
          setAiUsageUserId(user.id);
          setAiUsageError("");
        }
      } catch (usageError: unknown) {
        if (active) setAiUsageError(usageError instanceof Error ? usageError.message : "AI usage is unavailable.");
      }
    })();
    return () => { active = false; };
  }, [mode, user]);

  const linkedProvider = searchParams.get("linked");
  const queryMessage = linkedProvider === "github"
    ? "GitHub is linked to your account."
    : linkedProvider === "discord"
      ? "Discord is linked to your account."
      : "";
  const queryError = searchParams.get("error") ?? "";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      if (mode === "register") {
        if (pendingSignupOtp) {
          await checkAuthRateLimit("signup-code-verify");
          setError("Email confirmation code verification is not yet available via the Backend auth flow. Please sign in with email and password instead.");
          return;
        }
        await checkAuthRateLimit("email-signup");
        const captchaToken = authCaptchaToken();
        const result = await signup(email.trim(), password, captchaToken);
        setAccountLabel(result.userId);
        setAccountUserName(result.userName);
        router.replace(nextPath);
        return;
      } else {
        await checkAuthRateLimit("password-login");
        authCaptchaToken();
        await login(email.trim(), password);
        router.replace(nextPath);
      }
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Unable to complete the request.");
    } finally {
      if (mode !== "account" && !pendingSignupOtp) resetCaptcha();
      setBusy(false);
    }
  }

  async function resendSignupOtp() {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      setError("Resending confirmation codes is not yet available via the Backend auth flow.");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Unable to resend the confirmation code.");
    } finally {
      resetCaptcha();
      setBusy(false);
    }
  }

  async function requestPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      setError("Password reset is not yet available via the Backend auth flow.");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Unable to request a password reset.");
    } finally {
      resetCaptcha();
      setBusy(false);
    }
  }

  async function changeEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      setError("Email change is not yet available via the Backend auth flow.");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Unable to change your email address.");
    } finally {
      resetCaptcha();
      setBusy(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const accessToken = getStoredAccessToken();
      if (!accessToken) throw new Error("Your session expired. Sign in again to continue.");
      await apiClient.postAuthSetPassword({ password: newPassword }, accessToken);
      setNewPassword("");
      setMessage("Your password was updated.");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Unable to update your password.");
    } finally {
      setBusy(false);
    }
  }

  async function signInWithProvider(provider: "github" | "discord", link: boolean) {
    setBusy(true);
    setMessage("");
    setError("");
    try {
      if (provider !== "github") {
        throw new Error("Discord sign-in is not yet available via the Backend auth flow.");
      }
      const accessToken = getStoredAccessToken();
      if (!accessToken && !link) {
        throw new Error("Please sign in with email and password before linking GitHub.");
      }
      const next = link ? `/account/settings?linked=${provider}` : nextPath;
      const { url } = await apiClient.getGithubOAuthUrl(next, accessToken ?? "");
      window.location.href = url;
    } catch (authError) {
      const providerName = provider === "github" ? "GitHub" : "Discord";
      setError(authError instanceof Error ? authError.message : `Unable to start ${providerName} authentication.`);
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    try {
      await authSignOut();
      setUser(null);
      setIdentities([]);
      setAccountLabel("");
      setAccountUserName("");
      setMessage("You are signed out.");
    } catch (authError) {
      setError(authError instanceof Error ? authError.message : "Unable to sign out.");
    } finally {
      setBusy(false);
    }
  }

  if (mode === "account") {
    if (authLoading) {
      return (
        <AuthShell eyebrow="YOUR ACCOUNT" title="Checking your sign-in." description="Please wait while we verify your account session.">
          <span className="loading-spinner" />
        </AuthShell>
      );
    }
    if (!user) {
      return (
        <AuthShell eyebrow="YOUR ACCOUNT" title="Sign in to manage linking." description="GitHub linking is optional and can be added after you sign in.">
          <div className="account-auth-actions">
            <Link className="auth-submit" href="/login">Sign in</Link>
            <Link className="auth-secondary" href="/register">Create an account</Link>
          </div>
          <AuthFeedback message={message || queryMessage} error={error || queryError} />
        </AuthShell>
      );
    }
    const githubLinked = identities.some((identity) => identity.provider === "github");
    const recoveringPassword = searchParams.get("recovery") === "1";
    return (
      <AuthShell eyebrow="ACCOUNT SETTINGS" title="Your account." description="Connect GitHub for convenient sign-in, or keep using email and password. Linking is optional.">
        <div className="auth-account-summary">
          <span>EMAIL</span><strong>{user.email}</strong>
          <span>USER ID</span><strong>{accountLabel || "Loading…"}</strong>
        </div>
        <section className="account-ai-usage" aria-labelledby="account-ai-usage-title">
          <h2 id="account-ai-usage-title">AI chat usage</h2>
          {aiUsageUserId !== user.id && !aiUsageError && <p>Loading usage…</p>}
          {aiUsageError && <p role="alert">{aiUsageError}</p>}
          {aiUsage && aiUsageUserId === user.id && (
            <div className="account-ai-usage-grid">
              <div>
                <span>This month</span>
                <strong>{aiUsage.month_requests.toLocaleString()} requests</strong>
                <small>{(aiUsage.month_prompt_tokens + aiUsage.month_completion_tokens).toLocaleString()} tokens</small>
              </div>
              <div>
                <span>All time</span>
                <strong>{aiUsage.all_time_requests.toLocaleString()} requests</strong>
                <small>{(aiUsage.all_time_prompt_tokens + aiUsage.all_time_completion_tokens).toLocaleString()} tokens</small>
              </div>
            </div>
          )}
          <div className="account-ai-history-controls">
            <p>Chat history is stored in this browser, not in your account.</p>
            <button type="button" onClick={clearSavedChatHistory}>
              Clear saved AI chats
            </button>
            {chatHistoryNotice && <p role="status">{chatHistoryNotice}</p>}
          </div>
        </section>
        <form className="auth-form" onSubmit={(event) => void saveUserName(event, {
          accountLabel,
          accountUserName,
          setAccountUserName,
          setBusy,
          setError,
          setMessage,
        })}>
          <label>
            User Name
            <input
              autoComplete="nickname"
              maxLength={40}
              required
              value={accountUserName}
              onChange={(event) => setAccountUserName(event.target.value)}
              placeholder="Your display name"
            />
            <small>Editable and not unique; your User ID remains permanent.</small>
          </label>
          <button className="auth-submit" type="submit" disabled={busy || authLoading || !accountLabel}>
            {busy ? "Saving…" : "Save User Name"}
          </button>
        </form>
        <form className="auth-form auth-account-form" onSubmit={(event) => void changeEmail(event)}>
          <label>
            Change email address
            <input
              autoComplete="email"
              type="email"
              required
              value={newEmail}
              onChange={(event) => setNewEmail(event.target.value)}
              placeholder="new-address@example.com"
            />
          </label>
          <AuthCaptcha
            action="email-change"
            key={`email-${captchaResetKey}`}
            onVerify={setCaptchaToken}
            onError={setError}
          />
          <button className="auth-submit" type="submit" disabled={busy || authLoading}>
            {busy ? "Please wait…" : "Send email change link"}
          </button>
        </form>
        <form className="auth-form auth-account-form" onSubmit={(event) => void changePassword(event)}>
          {recoveringPassword && <p className="auth-description">Choose a new password to complete your reset.</p>}
          <label>
            {recoveringPassword ? "New password" : "Set or change password"}
            <input
              autoComplete="new-password"
              type="password"
              minLength={8}
              required
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              placeholder="At least 8 characters"
            />
          </label>
          <button className="auth-submit" type="submit" disabled={busy || authLoading}>
            {busy ? "Please wait…" : "Update password"}
          </button>
        </form>
        <section className="account-connected-logins" aria-label="Connected logins">
          <h2>Connected logins</h2>
          <div className="auth-provider-status">
          <span className="auth-provider-mark"><GitHubMark /></span>
          <span><strong>GitHub</strong><small>{githubLinked ? "Linked to this account" : "Not linked"}</small></span>
          {githubLinked
            ? <Link className="auth-link-button" href="/account/github">Choose repos</Link>
            : <button className="auth-link-button" type="button" disabled={busy} onClick={() => void signInWithProvider("github", true)}>Link GitHub</button>}
          </div>
          <div className="auth-provider-status">
            <span className="auth-provider-mark">A</span>
            <span><strong>Admin</strong><small>Repository reconciliation queue</small></span>
            <Link className="auth-link-button" href="/admin/enqueue">Enqueue updates</Link>
          </div>
          <div className="auth-provider-status">
            <DiscordMark />
            <span><strong>Discord</strong><small>Not linked</small></span>
            <button className="auth-link-button" type="button" disabled>Coming soon</button>
          </div>
        </section>
        <AuthFeedback message={message || queryMessage} error={error || queryError} />
        <button className="auth-secondary auth-signout" type="button" disabled={busy} onClick={() => void signOut()}>Sign out</button>
      </AuthShell>
    );
  }

  const registering = mode === "register";
  return (
    <AuthShell
      eyebrow={registering ? "JOIN NOTEBOOKS" : "WELCOME BACK"}
      title={pendingSignupOtp ? "Check your email." : registering ? "Create your account." : "Sign in to your study space."}
      description={pendingSignupOtp
        ? `Enter the confirmation code sent to ${email}.`
        : registering
          ? "Create an account with email and password."
          : "Continue with email and password."}
    >
      {pendingSignupOtp ? (
        <>
          <form className="auth-form" onSubmit={(event) => void submit(event)}>
            <label>
              Confirmation code
              <input
                autoComplete="one-time-code"
                autoFocus
                inputMode="numeric"
                maxLength={8}
                minLength={8}
                pattern="[0-9]{8}"
                required
                value={signupOtp}
                onChange={(event) => setSignupOtp(event.target.value.replace(/\D/g, "").slice(0, 8))}
                placeholder="8-digit code"
              />
              <small>Email confirmation via the Backend is not yet configured.</small>
            </label>
            <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Verifying…" : "Verify email"}</button>
          </form>
          <div className="account-auth-actions">
            <button className="auth-secondary" type="button" disabled={busy} onClick={() => void resendSignupOtp()}>Resend code</button>
            <button className="auth-secondary" type="button" disabled={busy} onClick={() => { setPendingSignupOtp(false); setSignupOtp(""); setMessage(""); setError(""); }}>Change email</button>
          </div>
        </>
      ) : (
        <>
          {forgotPassword ? (
            <>
              <form className="auth-form" onSubmit={(event) => void requestPasswordReset(event)}>
                <label>
                  Email
                  <input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
                </label>
                <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : "Send password reset link"}</button>
              </form>
              <button className="auth-secondary" type="button" onClick={() => { setForgotPassword(false); setMessage(""); setError(""); }}>Back to sign in</button>
            </>
          ) : (
            <>
              <button className="auth-github" type="button" disabled={busy} onClick={() => void signInWithProvider("github", false)}>
                <span className="auth-provider-mark"><GitHubMark /></span>
                Continue with GitHub
              </button>
              <div className="auth-divider"><span>OR WITH EMAIL</span></div>
              <form className="auth-form" onSubmit={(event) => void submit(event)}>
                {registering && (
                  <label>
                    User ID
                    <input
                      autoComplete="username"
                      minLength={3}
                      maxLength={32}
                      pattern="[a-zA-Z0-9](?:[a-zA-Z0-9_]|-){2,31}"
                      required
                      value={accountId}
                      onChange={(event) => setAccountId(event.target.value)}
                      placeholder="e.g. alex_studies"
                    />
                    <small>3–32 characters; letters, numbers, underscores, and hyphens.</small>
                  </label>
                )}
                {registering && (
                  <label>
                    User Name
                    <input
                      autoComplete="nickname"
                      maxLength={40}
                      required
                      value={userName}
                      onChange={(event) => setUserName(event.target.value)}
                      placeholder="Your display name"
                    />
                    <small>Editable later and not required to be unique.</small>
                  </label>
                )}
                <label>
                  Email
                  <input autoComplete="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
                </label>
                <label>
                  Password
                  <input autoComplete={registering ? "new-password" : "current-password"} minLength={registering ? 8 : undefined} type="password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={registering ? "At least 8 characters" : "Your password"} />
                </label>
                {(registering || mode === "login") && (
                  <AuthCaptcha
                    action={registering ? "signup" : "password-login"}
                    key={`${registering ? "signup" : "login"}-${captchaResetKey}`}
                    onVerify={setCaptchaToken}
                    onError={setError}
                  />
                )}
                <button className="auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : registering ? "Create account" : "Sign in"}</button>
              </form>
              {!registering && (
                <button className="auth-secondary" type="button" disabled={busy} onClick={() => { setForgotPassword(true); setMessage(""); setError(""); }}>
                  Forgot password?
                </button>
              )}
            </>
          )}
        </>
      )}
      <AuthFeedback message={message || queryMessage} error={error || queryError} />
      {!pendingSignupOtp && (
        <p className="auth-switch">
          {registering ? "Already have an account?" : "New to NoteBooks?"}{" "}
          <Link href={`${registering ? "/login" : "/register"}${nextQuery}`}>{registering ? "Sign in" : "Create an account"}</Link>
        </p>
      )}
    </AuthShell>
  );
}

function AuthShell({ eyebrow, title, description, children }: {
  eyebrow: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand auth-brand" href="/" aria-label="NoteBooks home">
          <span className="brand-mark">n</span><span>NoteBooks</span>
        </Link>
        <span className="eyebrow"><span className="eyebrow-line" /> {eyebrow}</span>
        <h1>{title}</h1>
        <p className="auth-description">{description}</p>
        {children}
        <footer className="auth-footer"><Link href="/">← Back to NoteBooks</Link><Link href="/account">Anonymous dashboard</Link></footer>
      </section>
    </main>
  );
}

function AuthFeedback({ message, error }: { message: string; error: string }) {
  return (
    <>
      {message && <p className="auth-feedback auth-success" role="status">{message}</p>}
      {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
    </>
  );
}

function AccountAuthPage({ mode }: AccountAuthProps) {
  return <Suspense fallback={<div className="auth-page"><div className="auth-card">Loading account…</div></div>}><AuthContent mode={mode} /></Suspense>;
}

export function LoginPage() {
  return <AccountAuthPage mode="login" />;
}

export function RegisterPage() {
  return <AccountAuthPage mode="register" />;
}

export function AccountPage() {
  return <AccountAuthPage mode="account" />;
}
