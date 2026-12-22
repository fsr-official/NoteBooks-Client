"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function ConsentContent() {
  const searchParams = useSearchParams();
  const authorizationId = searchParams.get("authorization_id");
  const error = authorizationId
    ? "Third-party OAuth authorization is handled by the Backend and is not yet configured."
    : "The authorization request is missing its ID.";

  return (
    <main className="auth-page">
      <section className="auth-card oauth-consent-card">
        <Link className="brand auth-brand" href="/" aria-label="NoteBooks home">
          <span className="brand-mark">n</span><span>NoteBooks</span>
        </Link>
        <span className="eyebrow"><span className="eyebrow-line" /> AUTHORIZATION REQUEST</span>
        <h1>OAuth consent is not yet available via the Backend.</h1>
        <p className="auth-feedback auth-error" role="alert">{error}</p>
        <Link className="auth-secondary oauth-back-link" href="/">Back to NoteBooks</Link>
      </section>
    </main>
  );
}

export function OAuthConsent() {
  return <Suspense fallback={<div className="auth-page"><div className="auth-card">Loading authorization…</div></div>}><ConsentContent /></Suspense>;
}
