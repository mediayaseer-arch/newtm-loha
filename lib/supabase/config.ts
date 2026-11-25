const LEGACY_PROJECT_REF = "pwesjxgoretnbfekhkps";
const DEFAULT_SUPABASE_URL = "https://fhgbeaaklgsoginftfcf.supabase.co";
export const DEFAULT_PROJECT_REF = "fhgbeaaklgsoginftfcf";
const DEFAULT_SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoZ2JlYWFrbGdzb2dpbmZ0ZmNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5MTY3MTcsImV4cCI6MjEwOTQ5MjcxN30.JkGByYisJ_kIOCYoB3-_B6pn5AfkZnfb-Pa0akmi7ik";

const PLACEHOLDER_PATTERNS = [
  LEGACY_PROJECT_REF,
  "your-project-ref",
  "your-supabase-anon-key",
  "your-supabase-service-role-key",
  "your_supabase",
  "admin@example.com",
  "example.com",
];

export interface SupabasePublicConfig {
  url: string;
  anonKey: string;
  projectRef: string | null;
}

function readRuntimeServerEnv(name: string): string | undefined {
  if (
    typeof window === "undefined" &&
    typeof process !== "undefined" &&
    process.env
  ) {
    return process.env[name];
  }
  return undefined;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  if (!token.startsWith("eyJ")) return null;
  try {
    const parts = token.split(".");
    if (parts.length !== 3 || !parts[1]) return null;
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const json =
      typeof atob === "function"
        ? atob(padded)
        : Buffer.from(padded, "base64").toString("utf8");
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function extractProjectRefFromUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.endsWith(".supabase.co")) return null;
    const ref = parsed.hostname.split(".")[0]?.trim();
    return ref || null;
  } catch {
    return null;
  }
}

export function extractProjectRefFromKey(key: string): string | null {
  const payload = decodeJwtPayload(key);
  return typeof payload?.ref === "string" && payload.ref.trim()
    ? payload.ref.trim()
    : null;
}

export function hasPlaceholderValue(value: string): boolean {
  const lower = value.toLowerCase();
  if (
    lower === "undefined" ||
    lower === "null" ||
    lower === "false" ||
    lower.includes("<") ||
    lower.includes(">")
  ) {
    return true;
  }
  if (PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern))) {
    return true;
  }
  const payload = decodeJwtPayload(value);
  if (payload && typeof payload.ref === "string") {
    if (payload.ref.includes(LEGACY_PROJECT_REF)) return true;
  }
  return false;
}

export function resolveSupabaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed || hasPlaceholderValue(trimmed)) {
    return DEFAULT_SUPABASE_URL;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return DEFAULT_SUPABASE_URL;
    }
    return trimmed.replace(/\/+$/, "");
  } catch {
    return DEFAULT_SUPABASE_URL;
  }
}

export function isPlausibleSupabaseKey(
  value: string | undefined,
  expectedRef: string | null,
): value is string {
  const trimmed = value?.trim();
  if (!trimmed || hasPlaceholderValue(trimmed)) return false;

  const isModernKey =
    trimmed.startsWith("sb_publishable_") || trimmed.startsWith("sb_secret_");
  const isJwtKey = trimmed.startsWith("eyJ") && trimmed.split(".").length === 3;

  if (!isModernKey && !isJwtKey) return false;

  if (isJwtKey && expectedRef) {
    const keyRef = extractProjectRefFromKey(trimmed);
    if (keyRef && keyRef !== expectedRef) {
      return false;
    }
  }

  return true;
}

export function getSupabasePublicConfig(): SupabasePublicConfig {
  const rawUrl =
    readRuntimeServerEnv("NEXT_PUBLIC_SUPABASE_URL") ||
    readRuntimeServerEnv("SUPABASE_URL") ||
    process.env.NEXT_PUBLIC_SUPABASE_URL;

  const url = resolveSupabaseUrl(rawUrl);
  const projectRef = extractProjectRefFromUrl(url);

  const rawAnonKey =
    readRuntimeServerEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY") ||
    readRuntimeServerEnv("SUPABASE_ANON_KEY") ||
    readRuntimeServerEnv("SUPABASE_PUBLISHABLE_KEY") ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const anonKey = isPlausibleSupabaseKey(rawAnonKey, projectRef)
    ? rawAnonKey.trim()
    : projectRef === DEFAULT_PROJECT_REF
      ? DEFAULT_SUPABASE_ANON_KEY
      : "";

  return { url, anonKey, projectRef };
}

const initialPublicConfig = getSupabasePublicConfig();

export const SUPABASE_URL = initialPublicConfig.url;
export const ACTIVE_PROJECT_REF = initialPublicConfig.projectRef;
export const SUPABASE_ANON_KEY = initialPublicConfig.anonKey;