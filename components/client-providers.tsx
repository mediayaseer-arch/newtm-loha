"use client";

import { ThemeProvider } from "@/components/theme-provider";
import { AuthProvider } from "@/components/auth-provider";
import { setRuntimeSupabasePublicConfig } from "@/lib/supabase/browser";

export function ClientProviders({
  children,
  supabasePublicConfig,
}: {
  children: React.ReactNode;
  supabasePublicConfig?: {
    url: string;
    anonKey: string;
  };
}) {
  if (supabasePublicConfig) {
    setRuntimeSupabasePublicConfig(supabasePublicConfig);
  }

  return (
    <AuthProvider>
      <ThemeProvider>{children}</ThemeProvider>
    </AuthProvider>
  );
}
