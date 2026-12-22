"use client";

import { Turnstile } from "@marsidev/react-turnstile";
import { useAuthCaptchaConfig } from "@/lib/auth-captcha";

/** Turnstile is a Backend-mediated feature.
 *
 *  The site key is fetched at runtime from `GET /api/v1/auth/captcha`, so the
 *  client bundle carries no captcha configuration of its own.
 */
export function AuthCaptcha({
  action,
  onVerify,
  onError,
}: {
  action: string;
  onVerify: (token: string) => void;
  onError: (message: string) => void;
}) {
  const { config, error } = useAuthCaptchaConfig();

  if (error) {
    return (
      <p className="auth-captcha-message" role="alert">
        {error}
      </p>
    );
  }

  if (!config) {
    return (
      <p className="auth-captcha-message">
        Loading security verification…
      </p>
    );
  }

  if (!config.siteKey) {
    return (
      <p className="auth-captcha-message" role="alert">
        Security verification is not configured for this deployment. Please use the Backend-mediated flow.
      </p>
    );
  }

  return (
    <div className="auth-captcha">
      <Turnstile
        siteKey={config.siteKey}
        options={{ action }}
        onSuccess={onVerify}
        onExpire={() => onVerify("")}
        onError={() => {
          onVerify("");
          onError("Security verification failed to load. Please refresh the page and try again.");
        }}
      />
    </div>
  );
}
