import "server-only";

import { apiClient } from "@/lib/api-client";

export interface AuthenticatedAccount {
  accountId: string;
  userName: string;
  role: "admin" | "user";
}

/** Verify the Backend session from an Authorization header and return the bound account.
 *
 *  Role mapping: the Backend's /auth/me response carries no account record, so the
 *  role is read from app_metadata.role ("admin" grants admin access); anything else
 *  is treated as a regular user (fail-closed). Until the Backend exposes the
 *  account role directly, admin access depends on that claim being set.
 */
export async function getAuthenticatedAccount(request: Request): Promise<AuthenticatedAccount | null> {
  const authorization = request.headers.get("authorization");
  const match = authorization && /^Bearer\s+([A-Za-z0-9._~-]+)$/.exec(authorization);
  if (!match) return null;

  try {
    const me = await apiClient.getAuthMe(match[1]);
    const userMetadata = (me.user_metadata ?? {}) as Record<string, unknown>;
    const appMetadata = (me.app_metadata ?? {}) as Record<string, unknown>;
    const userName =
      (typeof userMetadata.user_name === "string" && userMetadata.user_name) ||
      (typeof userMetadata.display_name === "string" && userMetadata.display_name) ||
      me.id;
    return {
      accountId: me.id,
      userName,
      role: appMetadata.role === "admin" ? "admin" : "user",
    };
  } catch (error) {
    console.error("Failed to verify Backend session", error);
    return null;
  }
}
