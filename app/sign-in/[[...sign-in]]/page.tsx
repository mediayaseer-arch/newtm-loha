"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/auth-provider";
import { LoginScreen } from "@/components/login-screen";

function getSafeRedirectUrl() {
  if (typeof window === "undefined") return "/dashboard";
  const redirectUrl = new URLSearchParams(window.location.search).get("redirect_url");
  return redirectUrl?.startsWith("/") && !redirectUrl.startsWith("//")
    ? redirectUrl
    : "/dashboard";
}

export default function SignInPage() {
  const router = useRouter();
  const { isLoaded, isSignedIn, signInWithPassword } = useAuth();

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      router.replace(getSafeRedirectUrl());
    }
  }, [isLoaded, isSignedIn, router]);

  const handleLogin = async (email: string, password: string) => {
    const result = await signInWithPassword(email, password);
    if (!result.error) {
      router.replace(getSafeRedirectUrl());
    }
    return result;
  };

  return <LoginScreen onSubmit={handleLogin} />;
}