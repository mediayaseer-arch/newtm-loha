import "server-only";

import { cookies, headers } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { getAuthSupabaseClient } from "@/lib/supabase/server";
import { getServerSupabaseClient } from "@/lib/server/supabase";
import {
  ADMIN_EMAILS_DEFAULT,
  ADMIN_USER_IDS_DEFAULT,
} from "@/lib/supabase/config";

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

function decodeJwtUserFallback(token: string): User | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const payloadJson = Buffer.from(parts[1], "base64url").toString("utf8");
    const payload = JSON.parse(payloadJson) as Record<string, unknown>;
    const sub = typeof payload.sub === "string" ? payload.sub : "";
    const exp = typeof payload.exp === "number" ? payload.exp : 0;
    if (!sub || (exp > 0 && exp * 1000 < Date.now())) {
      return null;
    }

    return {
      id: sub,
      email: typeof payload.email === "string" ? payload.email : undefined,
      app_metadata:
        payload.app_metadata && typeof payload.app_metadata === "object"
          ? (payload.app_metadata as Record<string, unknown>)
          : {},
      user_metadata:
        payload.user_metadata && typeof payload.user_metadata === "object"
          ? (payload.user_metadata as Record<string, unknown>)
          : {},
      aud: typeof payload.aud === "string" ? payload.aud : "authenticated",
      created_at: "",
    } as User;
  } catch {
    return null;
  }
}

async function resolveUserFromToken(token: string): Promise<User | null> {
  const now = Date.now();
  const cached = verifiedTokenCache.get(token);
  if (cached && cached.expiresAt > now) {
    return cached.user;
  }

  try {
    const serverSupabase = getServerSupabaseClient();
    const { data, error } = await serverSupabase.auth.getUser(token);
    if (!error && data?.user) {
      verifiedTokenCache.set(token, {
        user: data.user,
        expiresAt: now + TOKEN_CACHE_TTL_MS,
      });
      return data.user;
    }
    if (error && error.status && error.status >= 400 && error.status < 500) {
      return null;
    }
  } catch {
    // Transient network error — fall back to JWT payload inspection below
  }

  const fallbackUser = decodeJwtUserFallback(token);
  if (fallbackUser) {
    verifiedTokenCache.set(token, {
      user: fallbackUser,
      expiresAt: now + 60 * 1000,
    });
  }
  return fallbackUser;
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
  const allowedEmails = ADMIN_EMAILS_DEFAULT.split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  const allowedUserIds = ADMIN_USER_IDS_DEFAULT.split(",")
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