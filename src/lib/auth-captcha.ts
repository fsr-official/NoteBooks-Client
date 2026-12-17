"use client";

import { useEffect, useState } from "react";
import { apiClient } from "@/lib/api-client";

export interface AuthCaptchaConfig {
  siteKey: string;
  isProduction: boolean;
}

let cachedConfig: AuthCaptchaConfig | null = null;
let pendingConfig: Promise<AuthCaptchaConfig> | null = null;

async function fetchAuthCaptchaConfig(): Promise<AuthCaptchaConfig> {
  const result = await apiClient.getAuthCaptchaConfig();
  return {
    siteKey: typeof result.siteKey === "string" ? result.siteKey.trim() : "",
    isProduction: Boolean(result.isProduction),
  };
}

/** Fetch the Backend-served captcha configuration once and reuse it. */
export async function loadAuthCaptchaConfig(): Promise<AuthCaptchaConfig> {
  if (cachedConfig) return cachedConfig;
  if (!pendingConfig) {
    pendingConfig = fetchAuthCaptchaConfig()
      .then((config) => {
        cachedConfig = config;
        return config;
      })
      .finally(() => {
        pendingConfig = null;
      });
  }
  return pendingConfig;
}

export function useAuthCaptchaConfig(): { config: AuthCaptchaConfig | null; error: string } {
  const [config, setConfig] = useState<AuthCaptchaConfig | null>(cachedConfig);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void loadAuthCaptchaConfig()
      .then((loaded) => {
        if (active) setConfig(loaded);
      })
      .catch(() => {
        if (active) {
          setError("Security verification is unavailable right now. Please refresh the page and try again.");
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return { config, error };
}

export function getAuthCaptchaToken(
  token: string,
  config: AuthCaptchaConfig | null,
): string | undefined {
  if (!config) {
    throw new Error("Security verification is unavailable right now. Please try again in a moment.");
  }
  if (!config.siteKey) {
    if (config.isProduction) {
      throw new Error("Security verification is not configured for this deployment. Please try again later.");
    }
    return undefined;
  }
  if (!token) {
    throw new Error("Complete the security check before continuing.");
  }
  return token;
}
