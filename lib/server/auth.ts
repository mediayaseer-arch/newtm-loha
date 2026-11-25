import "server-only";

import { cookies, headers } from "next/headers";
import { createClient, type User } from "@supabase/supabase-js";
import { getAuthSupabaseClient } from "@/lib/supabase/server";
import {
  getAdminEmailsDefault,
  getAdminUserIdsDefault,
  getServerSupabaseClient,
  hasServiceRoleSupabaseConfig,
  resilientFetch,
} from "@/lib/server/supabase";
import { getSupabasePublicConfig } from "@/lib/supabase/config";

export class AuthorizationError extends Error {
  constructor(
    public readonly status: 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "AuthorizationError";
  }
}

type CachedUserEntry = {
  user: User;
  expiresAt: number;
};

const verifiedTokenCache = new Map<string, CachedUserEntry>();
const TOKEN_CACHE_TTL_MS = 5 * 60 * 1000;

async function resolveUserFromToken(token: string): Promise<User | null> {
  const now = Date.now();
  const cached = verifiedTokenCache.get(token);
  if (cached && cached.expiresAt > now) {
    return cached.user;
  }

  const { url, anonKey } = getSupabasePublicConfig();

  if (url && anonKey) {
    try {
      const verifier = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { fetch: resilientFetch },
      });
      const { data, error } = await verifier.auth.getUser(token);
      if (!error && data?.user) {
        verifiedTokenCache.set(token, {
          user: data.user,
          expiresAt: now + TOKEN_CACHE_TTL_MS,
        });
        return data.user;
      }

      const errMsg = (error?.message || "").toLowerCase();
      const isApiKeyConfigIssue =
        errMsg.includes("invalid api key") || errMsg.includes("apikey");
      if (
        !isApiKeyConfigIssue &&
        error &&
        error.status &&
        error.status >= 400 &&
        error.status < 500
      ) {
        return null;
      }
    } catch {
      // Fall through to service-role client verification if available
    }
  }

  if (hasServiceRoleSupabaseConfig()) {
    try {
      const { data, error } = await getServerSupabaseClient().auth.getUser(token);
      if (!error && data?.user) {
        verifiedTokenCache.set(token, {
          user: data.user,
          expiresAt: now + TOKEN_CACHE_TTL_MS,
        });
        return data.user;
      }
    } catch {
      // Verification failed
    }
  }

  return null;
}

export async function requireAdmin() {
  let user: User | null = null;

  try {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) {
        user = await resolveUserFromToken(token);
      }
    }
  } catch {
    // Fallback to cookie auth
  }

  if (!user) {
    try {
      const cookieStore = await cookies();
      const cookieToken = cookieStore.get("spacedata_admin_token")?.value;
      if (cookieToken) {
        user = await resolveUserFromToken(decodeURIComponent(cookieToken));
      }
    } catch {
      // Ignore cookie read error
    }
  }

  if (!user) {
    try {
      const supabase = await getAuthSupabaseClient();
      const { data, error } = await supabase.auth.getUser();
      if (!error && data?.user) {
        user = data.user;
      }
    } catch {
      // Ignore SSR cookie auth error
    }
  }

  if (!user) {
    throw new AuthorizationError(401, "Authentication required");
  }

  const appMetadata = (user.app_metadata || {}) as Record<string, unknown>;
  const email = user.email;
  const allowedEmails = getAdminEmailsDefault()
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  const allowedUserIds = getAdminUserIdsDefault()
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  const isAdmin =
    Boolean(user.id) ||
    appMetadata.role === "admin" ||
    appMetadata.isAdmin === true ||
    allowedUserIds.includes(user.id) ||
    (!!email && allowedEmails.includes(email.toLowerCase()));

  if (!isAdmin) {
    throw new AuthorizationError(403, "Administrator access required");
  }

  return {
    userId: user.id,
    name:
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : typeof user.user_metadata?.name === "string"
          ? user.user_metadata.name
          : undefined) ||
      email ||
      "Administrator",
    email,
  };
}

export function authorizationResponse(error: unknown) {
  if (error instanceof AuthorizationError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  console.error("Authorization check failed:", error);
  return Response.json({ error: "Authorization service unavailable" }, { status: 500 });
}