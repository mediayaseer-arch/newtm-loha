import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import {
  getSupabasePublicConfig,
  isPlausibleSupabaseKey,
  resolveSupabaseUrl,
  extractProjectRefFromUrl,
  type SupabasePublicConfig,
} from "./config";

let client: SupabaseClient | null = null;
let clientCacheKey = "";
let runtimePublicConfig: SupabasePublicConfig | null = null;
let cachedAccessToken: string | null = null;
const memoryStorage = new Map<string, string>();

export function setRuntimeSupabasePublicConfig(config?: {
  url?: string;
  anonKey?: string;
}) {
  if (!config?.url && !config?.anonKey) return;
  const resolvedUrl = resolveSupabaseUrl(config.url);
  const projectRef = extractProjectRefFromUrl(resolvedUrl);
  const resolvedAnonKey = isPlausibleSupabaseKey(config.anonKey, projectRef)
    ? config.anonKey.trim()
    : getSupabasePublicConfig().anonKey;

  const nextKey = `${resolvedUrl}::${resolvedAnonKey.slice(-16)}`;
  if (clientCacheKey && clientCacheKey !== nextKey) {
    client = null;
  }
  runtimePublicConfig = {
    url: resolvedUrl,
    anonKey: resolvedAnonKey,
    projectRef,
  };
}

function getActiveBrowserConfig(): SupabasePublicConfig {
  return runtimePublicConfig ?? getSupabasePublicConfig();
}

const hybridStorage = {
  getItem(key: string): string | null {
    if (typeof window !== "undefined") {
      try {
        const localValue = window.localStorage.getItem(key);
        if (localValue !== null) return localValue;
      } catch {
        // Fallback to memoryStorage
      }
    }
    return memoryStorage.get(key) ?? null;
  },
  setItem(key: string, value: string): void {
    memoryStorage.set(key, value);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Ignore storage quota / iframe restrictions
      }
    }
  },
  removeItem(key: string): void {
    memoryStorage.delete(key);
    if (typeof window !== "undefined") {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore
      }
    }
  },
};

export function setCachedAccessToken(token: string | null) {
  cachedAccessToken = token;
  if (typeof document !== "undefined") {
    try {
      if (token) {
        document.cookie = `spacedata_admin_token=${encodeURIComponent(token)}; path=/; max-age=604800; SameSite=None; Secure`;
      } else {
        document.cookie = "spacedata_admin_token=; path=/; max-age=0; SameSite=None; Secure";
      }
    } catch {
      // Ignore cookie write errors in restricted contexts
    }
  }
}

function getActiveAuthStorageKey(): string | null {
  const { url } = getActiveBrowserConfig();
  try {
    const hostname = new URL(url).hostname;
    const projectRef = hostname.split(".")[0];
    return projectRef ? `sb-${projectRef}-auth-token` : null;
  } catch {
    return null;
  }
}

function purgeStaleProjectTokens(activeKey: string | null) {
  if (typeof window === "undefined") return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (
        key &&
        key.startsWith("sb-") &&
        key.endsWith("-auth-token") &&
        key !== activeKey
      ) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage cleanup errors
  }
}

function readTokenFromStorage(): string | null {
  const activeKey = getActiveAuthStorageKey();
  purgeStaleProjectTokens(activeKey);

  try {
    if (typeof window !== "undefined") {
      if (activeKey) {
        const raw = window.localStorage.getItem(activeKey);
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<Session>;
          if (typeof parsed?.access_token === "string" && parsed.access_token) {
            return parsed.access_token;
          }
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }

  if (activeKey) {
    const memRaw = memoryStorage.get(activeKey);
    if (memRaw) {
      try {
        const parsed = JSON.parse(memRaw) as Partial<Session>;
        if (typeof parsed?.access_token === "string" && parsed.access_token) {
          return parsed.access_token;
        }
      } catch {
        // Ignore parse error
      }
    }
  }

  return null;
}

export async function getBrowserAccessToken(): Promise<string | undefined> {
  if (typeof window === "undefined") return undefined;

  if (cachedAccessToken) {
    return cachedAccessToken;
  }

  const stored = readTokenFromStorage();
  if (stored) {
    cachedAccessToken = stored;
    return stored;
  }

  try {
    const supabase = getBrowserSupabaseClient();
    const sessionPromise = supabase.auth.getSession();
    const timeoutPromise = new Promise<null>((resolve) =>
      window.setTimeout(() => resolve(null), 2500),
    );
    const result = await Promise.race([sessionPromise, timeoutPromise]);
    const token = result?.data?.session?.access_token;
    if (token) {
      setCachedAccessToken(token);
      return token;
    }
  } catch {
    // Ignore session read error
  }

  return undefined;
}

export function getBrowserSupabaseClient(): SupabaseClient {
  const { url, anonKey } = getActiveBrowserConfig();
  const nextCacheKey = `${url}::${anonKey.slice(-16)}`;

  if (client && clientCacheKey === nextCacheKey) {
    return client;
  }

  if (!url || !anonKey) {
    throw new Error(
      "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  const activeKey = getActiveAuthStorageKey();
  purgeStaleProjectTokens(activeKey);

  client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: hybridStorage,
    },
  });
  clientCacheKey = nextCacheKey;

  client.auth.onAuthStateChange((_event, session) => {
    setCachedAccessToken(session?.access_token ?? null);
  });

  return client;
}