"use client";

import { apiClient, type BoundAccountSession } from "@/lib/api-client";
import {
  bindAuthenticatedClientSession,
  getOrCreateClientSessionId,
  setAuthenticatedClientIdentity,
  clearAuthenticatedClientIdentity,
  type AuthenticatedClientIdentity,
} from "@/lib/client-session";

/**
 * Backend-native session auth for the client.
 *
 * Replaces the direct Supabase browser client. The client holds no Supabase
 * credentials; all authentication is mediated through the Backend /api/v1
 * endpoints using a single access token obtained from the Backend login flow.
 * Session identity is persisted in localStorage (same shape as before) so the
 * rest of the app keeps working unchanged.
 */

const ACCESS_TOKEN_STORAGE_KEY = "notebooks:v2:access-token";
const REFRESH_TOKEN_STORAGE_KEY = "notebooks:v2:refresh-token";

export interface AuthSession {
  authUserId: string;
  userId: string;
  userName: string;
  githubUserId: string | null;
  githubUsername: string | null;
  needsSetup: boolean;
}

/** Read the currently bound client session from localStorage, if any. */
export function getStoredClientSession(): AuthenticatedClientIdentity | null {
  const sessionId = getOrCreateClientSessionId();
  const stored = localStorage.getItem("notebooks:v2:client-session");
  if (!stored) return null;
  let candidate: unknown;
  try {
    candidate = JSON.parse(stored);
  } catch {
    return null;
  }
  if (!candidate || typeof candidate !== "object") return null;
  const session = candidate as { id?: unknown; identity?: unknown };
  return session.identity && typeof session.identity === "object"
    ? (session.identity as AuthenticatedClientIdentity)
    : null;
}

/** Read the stored Backend access token from localStorage, if any. */
export function getStoredAccessToken(): string | null {
  return localStorage.getItem(ACCESS_TOKEN_STORAGE_KEY);
}

/** Store the Backend access token in localStorage. */
export function setStoredAccessToken(token: string | null): void {
  if (token === null) {
    localStorage.removeItem(ACCESS_TOKEN_STORAGE_KEY);
  } else {
    localStorage.setItem(ACCESS_TOKEN_STORAGE_KEY, token);
  }
}

/** Read the stored Backend refresh token from localStorage, if any. */
export function getStoredRefreshToken(): string | null {
  return localStorage.getItem(REFRESH_TOKEN_STORAGE_KEY);
}

/** Store the Backend refresh token in localStorage. */
export function setStoredRefreshToken(token: string | null): void {
  if (token === null) {
    localStorage.removeItem(REFRESH_TOKEN_STORAGE_KEY);
  } else {
    localStorage.setItem(REFRESH_TOKEN_STORAGE_KEY, token);
  }
}

/** Log in with email and password via the Backend /api/v1/auth/login endpoint. */
export async function login(email: string, password: string): Promise<AuthSession> {
  const result = await apiClient.postAuthLogin({ email, password });
  setStoredAccessToken(result.access_token);
  setStoredRefreshToken(result.refresh_token ?? null);
  return bindAuthenticatedClientSession(result.access_token);
}

/** Sign up with email, password, and captcha token via the Backend /api/v1/auth/signup endpoint. */
export async function signup(
  email: string,
  password: string,
  captchaToken: string,
): Promise<AuthSession> {
  const result = await apiClient.postAuthSignup({ email, password, captchaToken });
  setStoredAccessToken(result.access_token);
  setStoredRefreshToken(result.refresh_token ?? null);
  return bindAuthenticatedClientSession(result.access_token);
}

/** Refresh the access token via the Backend /api/v1/auth/refresh endpoint. */
export async function refresh(): Promise<AuthSession> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) {
    throw new Error("No refresh token available.");
  }
  const result = await apiClient.postAuthRefresh({ refreshToken });
  setStoredAccessToken(result.access_token);
  setStoredRefreshToken(result.refresh_token ?? null);
  return bindAuthenticatedClientSession(result.access_token);
}

/** Sign out via the Backend /api/v1/auth/signout endpoint. */
export async function signOut(): Promise<void> {
  const token = getStoredAccessToken();
  if (token) {
    try {
      await apiClient.postAuthSignout(token);
    } catch {
      // Ignore signout errors — we clear local state regardless.
    }
  }
  clearAuthenticatedClientIdentity();
  setStoredAccessToken(null);
  setStoredRefreshToken(null);
}

/** Clear the bound client identity and sign out of the Backend session. */
export async function clearSession(): Promise<void> {
  clearAuthenticatedClientIdentity();
  setStoredAccessToken(null);
  setStoredRefreshToken(null);
}

/** Check whether a client identity is currently bound. */
export function hasClientIdentity(): boolean {
  return getStoredClientSession() !== null;
}

/** Get the currently stored access token (for use in Authorization headers). */
export function getAccessToken(): string | null {
  return getStoredAccessToken();
}

export type { BoundAccountSession };
