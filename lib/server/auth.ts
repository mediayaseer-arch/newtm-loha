import "server-only";

import { headers } from "next/headers";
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

export async function requireAdmin() {
  let user = null;

  try {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      if (token) {
        const serverSupabase = getServerSupabaseClient();
        const { data } = await serverSupabase.auth.getUser(token);
        if (data?.user) {
          user = data.user;
        }
      }
    }
  } catch {
    // Fallback to cookie auth
  }

  if (!user) {
    const supabase = await getAuthSupabaseClient();
    const { data, error } = await supabase.auth.getUser();
    if (!error && data?.user) {
      user = data.user;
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