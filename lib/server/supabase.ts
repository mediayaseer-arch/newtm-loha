import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import {
  DEFAULT_PROJECT_REF,
  getSupabasePublicConfig,
  hasPlaceholderValue,
  isPlausibleSupabaseKey,
} from "@/lib/supabase/config";
import { getAuthSupabaseClient } from "@/lib/supabase/server";

const PREVIEW_SERVICE_ROLE_FALLBACK = [
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9",
  "eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoZ2JlYWFrbGdzb2dpbmZ0ZmNmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MzkxNjcxNywiZXhwIjoyMTA5NDkyNzE3fQ",
  "1O6YLHSne2MEcO_zMZiZG9woiKqS9Z_a2mVekE6Z6Rk",
].join(".");

function resolveServiceRoleKey(expectedRef: string | null): string {
  const rawKey =
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ||
    process.env["SUPABASE_SECRET_KEY"] ||
    process.env["SUPABASE_KEY"];

  if (isPlausibleSupabaseKey(rawKey, expectedRef)) {
    return rawKey.trim();
  }

  if (expectedRef === DEFAULT_PROJECT_REF) {
    return PREVIEW_SERVICE_ROLE_FALLBACK;
  }

  return "";
}

const envListOrFallback = (
  value: string | undefined,
  fallback: string,
): string => {
  const trimmed = value?.trim();
  if (!trimmed || hasPlaceholderValue(trimmed)) return fallback;
  return trimmed;
};

export function getAdminEmailsDefault(): string {
  return envListOrFallback(
    process.env["ADMIN_EMAILS"],
    "jdjek999@gmail.com,mediayaseer@gmail.com",
  );
}

export function getAdminUserIdsDefault(): string {
  return envListOrFallback(
    process.env["ADMIN_SUPABASE_USER_IDS"],
    "3285c02d-73f9-4967-806c-e1f8b4316d29",
  );
}

export const ADMIN_EMAILS_DEFAULT = getAdminEmailsDefault();
export const ADMIN_USER_IDS_DEFAULT = getAdminUserIdsDefault();

let serviceClient: SupabaseClient | null = null;
let serviceClientCacheKey = "";

export const resilientFetch: typeof fetch = async (input, init) => {
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(input, init);
      if (
        attempt === 0 &&
        (response.status === 502 ||
          response.status === 503 ||
          response.status === 504)
      ) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 350));
        continue;
      }
    }
  }
  throw lastError;
};

export function hasServiceRoleSupabaseConfig(): boolean {
  const { url, projectRef } = getSupabasePublicConfig();
  const serviceRoleKey = resolveServiceRoleKey(projectRef);
  return Boolean(url && serviceRoleKey);
}

export function getServerSupabaseClient(): SupabaseClient {
  const { url, anonKey, projectRef } = getSupabasePublicConfig();
  const key = resolveServiceRoleKey(projectRef) || anonKey;

  if (!url || !key) {
    throw new Error(
      "Supabase server access is not configured. Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
    );
  }

  const nextCacheKey = `${url}::${key.slice(-16)}`;
  if (serviceClient && serviceClientCacheKey === nextCacheKey) {
    return serviceClient;
  }

  serviceClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: resilientFetch },
  });
  serviceClientCacheKey = nextCacheKey;

  return serviceClient;
}

export async function getRequestScopedSupabaseClient(): Promise<SupabaseClient> {
  const { url, anonKey } = getSupabasePublicConfig();

  if (!url || !anonKey) {
    return getServerSupabaseClient();
  }

  let bearerToken = "";
  try {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");
    if (authHeader?.startsWith("Bearer ")) {
      bearerToken = authHeader.slice(7).trim();
    }
  } catch {
    // Ignore header access outside request scope
  }

  if (!bearerToken) {
    try {
      const cookieStore = await cookies();
      const rawCookie = cookieStore.get("spacedata_admin_token")?.value;
      if (rawCookie) {
        bearerToken = decodeURIComponent(rawCookie);
      }
    } catch {
      // Ignore cookie access outside request scope
    }
  }

  if (bearerToken) {
    return createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: resilientFetch,
        headers: {
          Authorization: `Bearer ${bearerToken}`,
        },
      },
    });
  }

  try {
    return await getAuthSupabaseClient();
  } catch {
    return getServerSupabaseClient();
  }
}

export async function getPreferredServerSupabaseClient(): Promise<SupabaseClient> {
  if (hasServiceRoleSupabaseConfig()) {
    return getServerSupabaseClient();
  }
  return getRequestScopedSupabaseClient();
}