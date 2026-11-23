import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

let client: SupabaseClient | null = null;
let cachedAccessToken: string | null = null;
const memoryStorage = new Map<string, string>();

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

function readTokenFromStorage(): string | null {
  try {
    if (typeof window !== "undefined") {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) {
          const raw = window.localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw) as Partial<Session>;
            if (typeof parsed?.access_token === "string" && parsed.access_token) {
              return parsed.access_token;
            }
          }
        }
      }
    }
  } catch {
    // Ignore storage read errors
  }

  for (const [key, raw] of memoryStorage.entries()) {
    if (key.startsWith("sb-") && key.endsWith("-auth-token")) {
      try {
        const parsed = JSON.parse(raw) as Partial<Session>;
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
  if (client) return client;

  const url = SUPABASE_URL;
  const anonKey = SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase Auth is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  client = createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: hybridStorage,
      lock: async <R>(_name: string, _acquireTimeout: number, fn: () => Promise<R>): Promise<R> => {
        return await fn();
      },
    },
  });

  client.auth.onAuthStateChange((_event, session) => {
    setCachedAccessToken(session?.access_token ?? null);
  });

  return client;
}