"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { bindAuthenticatedClientSession } from "@/lib/client-session";
import { getStoredAccessToken } from "@/lib/auth-client";

function safeNextPath(value: string | null): string {
  return value?.startsWith("/") && !value.startsWith("//") ? value : "/";
}

function CallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackStarted = useRef(false);
  const [error, setError] = useState("");
  const nextPath = safeNextPath(searchParams.get("next"));

  useEffect(() => {
    if (callbackStarted.current) return;
    callbackStarted.current = true;

    void (async () => {
      try {
        const accessToken = getStoredAccessToken();
        if (!accessToken) {
          router.replace("/login");
          return;
        }
        const boundAccount = await bindAuthenticatedClientSession(accessToken);
        if (boundAccount.needsSetup) {
          const setupParams = new URLSearchParams({ next: nextPath });
          if (boundAccount.githubUsername) setupParams.set("suggested", boundAccount.githubUsername);
          router.replace(`/account/setup?${setupParams.toString()}`);
          return;
        }
        router.replace(nextPath);
      } catch (authError) {
        setError(authError instanceof Error ? authError.message : "Unable to complete sign-in.");
      }
    })();
  }, [nextPath, router]);

  return (
    <main className="auth-page">
      <section className="auth-card auth-callback-card">
        <Link className="brand auth-brand" href="/"><span className="brand-mark">n</span><span>NoteBooks</span></Link>
        {error ? (
          <>
            <h1>We couldn’t complete sign-in.</h1>
            <p className="auth-feedback auth-error" role="alert">{error}</p>
            <Link className="auth-submit" href="/login">Return to sign in</Link>
          </>
        ) : (
          <>
            <span className="loading-spinner" />
            <h1>Finishing sign-in…</h1>
            <p className="auth-description">You’ll be redirected when your account is ready.</p>
          </>
        )}
      </section>
    </main>
  );
}

export function AuthCallback() {
  return <Suspense fallback={<div className="auth-page"><div className="auth-card">Finishing sign-in…</div></div>}><CallbackContent /></Suspense>;
}
