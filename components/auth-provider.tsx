"use client";

import type { User } from "@supabase/supabase-js";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  getBrowserAccessToken,
  getBrowserSupabaseClient,
  setCachedAccessToken,
} from "@/lib/supabase/browser";

type AuthContextValue = {
  user: User | null;
  isLoaded: boolean;
  isSignedIn: boolean;
  signInWithPassword: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: (options?: { redirectUrl?: string }) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function decodeStoredUserFromJwt(token: string): User | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = atob(base64);
    const payload = JSON.parse(json) as Record<string, unknown>;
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    const timeout = window.setTimeout(() => {
      if (mounted) setIsLoaded(true);
    }, 2000);

    try {
      const supabase = getBrowserSupabaseClient();

      void getBrowserAccessToken().then((token) => {
        if (!mounted || !token) return;
        const decoded = decodeStoredUserFromJwt(token);
        if (decoded) {
          setCachedAccessToken(token);
          setUser((prev) => prev ?? decoded);
          setIsLoaded(true);
        }
      });

      void supabase.auth
        .getSession()
        .then(({ data }) => {
          if (!mounted) return;
          if (data.session?.access_token) {
            setCachedAccessToken(data.session.access_token);
          }
          if (data.session?.user) {
            setUser(data.session.user);
          }
          setIsLoaded(true);
        })
        .catch(() => {
          if (mounted) setIsLoaded(true);
        });

      const {
        data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
        if (!mounted) return;
        setCachedAccessToken(session?.access_token ?? null);
        setUser(session?.user ?? null);
        setIsLoaded(true);
      });

      return () => {
        mounted = false;
        window.clearTimeout(timeout);
        subscription.unsubscribe();
      };
    } catch {
      queueMicrotask(() => {
        if (mounted) setIsLoaded(true);
      });
      return () => {
        mounted = false;
        window.clearTimeout(timeout);
      };
    }
  }, []);

  const signInWithPassword = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      const normalizedEmail = email.trim();
      if (!normalizedEmail || !password) {
        return { error: "يرجى إدخال البريد الإلكتروني وكلمة المرور." };
      }

      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ email: normalizedEmail, password }),
        });

        const payload = await response.json().catch(() => ({}));

        if (response.ok && payload?.session?.access_token && payload?.user) {
          setCachedAccessToken(payload.session.access_token);
          setUser(payload.user as User);
          setIsLoaded(true);

          try {
            const supabase = getBrowserSupabaseClient();
            if (payload.session.refresh_token) {
              void supabase.auth.setSession({
                access_token: payload.session.access_token,
                refresh_token: payload.session.refresh_token,
              });
            }
          } catch {
            // Ignore browser storage sync error
          }

          return {};
        }

        if (response.status === 401 || response.status === 400) {
          return {
            error:
              payload?.error || "البريد الإلكتروني أو كلمة المرور غير صحيحة.",
          };
        }
      } catch {
        // Fall back to direct browser Supabase Auth if server route failed
      }

      try {
        const supabase = getBrowserSupabaseClient();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (error) {
          return {
            error:
              error.message === "Invalid login credentials"
                ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
                : `تعذر تسجيل الدخول: ${error.message}`,
          };
        }

        if (data.session?.access_token && data.user) {
          setCachedAccessToken(data.session.access_token);
          setUser(data.user);
          setIsLoaded(true);
          return {};
        }

        return { error: "تم تسجيل الدخول لكن لم يتم تثبيت الجلسة. أعد المحاولة." };
      } catch (err) {
        return {
          error:
            err instanceof Error
              ? `حدث خطأ أثناء تسجيل الدخول: ${err.message}`
              : "حدث خطأ غير متوقع أثناء تسجيل الدخول.",
        };
      }
    },
    [],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoaded,
      isSignedIn: Boolean(user),
      signInWithPassword,
      signOut: async ({ redirectUrl = "/sign-in" } = {}) => {
        setCachedAccessToken(null);
        setUser(null);
        try {
          await getBrowserSupabaseClient().auth.signOut();
        } catch {
          // Ignore signOut error
        }
        window.location.assign(redirectUrl);
      },
    }),
    [isLoaded, signInWithPassword, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}