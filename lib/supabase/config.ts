const envOrFallback = (value: string | undefined, fallback: string): string => {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
};

export const SUPABASE_URL = envOrFallback(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  "https://fhgbeaaklgsoginftfcf.supabase.co",
);

export const SUPABASE_ANON_KEY = envOrFallback(
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoZ2JlYWFrbGdzb2dpbmZ0ZmNmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5MTY3MTcsImV4cCI6MjEwOTQ5MjcxN30.JkGByYisJ_kIOCYoB3-_B6pn5AfkZnfb-Pa0akmi7ik",
);

export const SUPABASE_SERVICE_ROLE_KEY = envOrFallback(
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZoZ2JlYWFrbGdzb2dpbmZ0ZmNmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc5MzkxNjcxNywiZXhwIjoyMTA5NDkyNzE3fQ.1O6YLHSne2MEcO_zMZiZG9woiKqS9Z_a2mVekE6Z6Rk",
);

export const ADMIN_EMAILS_DEFAULT = envOrFallback(
  process.env.ADMIN_EMAILS,
  "jdjek999@gmail.com",
);

export const ADMIN_USER_IDS_DEFAULT = envOrFallback(
  process.env.ADMIN_SUPABASE_USER_IDS,
  "jdjek999@gmail.com",
);