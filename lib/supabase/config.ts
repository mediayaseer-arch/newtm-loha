export const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://pwesjxgoretnbfekhkps.supabase.co";

export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB3ZXNqeGdvcmV0bmJmZWtoa3BzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODg1ODYzMjAsImV4cCI6MjEwNDE2MjMyMH0.U5gMF0YDMofkH-r1Y99Vpa9AISYfqR3c1c_XGwvkjAY";

export const SUPABASE_SERVICE_ROLE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InB3ZXNqeGdvcmV0bmJmZWtoa3BzIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc4ODU4NjMyMCwiZXhwIjoyMTA0MTYyMzIwfQ.v90CfIQ7YOtvzJhQTjL0qAPH8HiPtMHL4sWE-zsKDSA";

export const ADMIN_EMAILS_DEFAULT =
  process.env.ADMIN_EMAILS || "mohmadaki296@gmail.com,mediayaseer@gmail.com";

export const ADMIN_USER_IDS_DEFAULT =
  process.env.ADMIN_SUPABASE_USER_IDS || "mohmadaki296@gmail.com";
