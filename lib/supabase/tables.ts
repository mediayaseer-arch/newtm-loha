/**
 * Canonical Supabase PostgreSQL table names (matching supabase/schema.sql)
 * along with legacy/visitor-app aliases supported automatically by the server layer.
 */

export const CANONICAL_SUPABASE_TABLES = {
  visitors: "visitor_records",
  settings: "application_settings",
  chat: "chat_messages",
  analytics: "page_view_events",
} as const;

export const VISITOR_TABLE_CANDIDATES = [
  "visitor_records",
  "pays",
  "applications",
  "insurance_applications",
  "visitors",
] as const;

export const SETTINGS_TABLE_CANDIDATES = [
  "application_settings",
  "settings",
] as const;

export const BLOCKED_BINS_TABLE = "blocked_bins" as const;

export const CHAT_TABLE_CANDIDATES = [
  "chat_messages",
  "messages",
] as const;

export const ANALYTICS_TABLE_CANDIDATES = [
  "page_view_events",
  "page_views",
  "analytics_events",
] as const;

const SAFE_IDENTIFIER_RE = /^[a-zA-Z_][a-zA-Z0-9_]{0,62}$/;

export function sanitizeTableName(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed || !SAFE_IDENTIFIER_RE.test(trimmed)) {
    return null;
  }
  return trimmed;
}

export function buildTableCandidateList(
  envOverride: string | undefined,
  defaults: readonly string[],
): string[] {
  const custom = sanitizeTableName(envOverride);
  if (!custom) {
    return [...defaults];
  }
  return [custom, ...defaults.filter((item) => item !== custom)];
}
