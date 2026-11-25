import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/config";
import { getServerSupabaseClient } from "@/lib/server/supabase";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    const password = typeof body?.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "يرجى إدخال البريد الإلكتروني وكلمة المرور." },
        { status: 400 },
      );
    }

    const { url, anonKey } = getSupabasePublicConfig();
    if (!url || !anonKey) {
      return NextResponse.json(
        { error: "إعدادات اتصال Supabase غير مكتملة." },
        { status: 500 },
      );
    }

    const authClient = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let { data, error } = await authClient.auth.signInWithPassword({
      email,
      password,
    });

    if (
      error &&
      error.message.toLowerCase().includes("email not confirmed")
    ) {
      try {
        const adminClient = getServerSupabaseClient();
        const { data: usersData } = await adminClient.auth.admin.listUsers();
        const matchedUser = usersData?.users?.find(
          (u) => u.email?.toLowerCase() === email.toLowerCase(),
        );
        if (matchedUser) {
          await adminClient.auth.admin.updateUserById(matchedUser.id, {
            email_confirm: true,
          });
          const retry = await authClient.auth.signInWithPassword({
            email,
            password,
          });
          data = retry.data;
          error = retry.error;
        }
      } catch {
        // Ignore auto-confirm fallback error
      }
    }

    if (error || !data?.session || !data?.user) {
      const message =
        error?.message === "Invalid login credentials"
          ? "البريد الإلكتروني أو كلمة المرور غير صحيحة."
          : error?.message || "تعذر تسجيل الدخول.";
      return NextResponse.json({ error: message }, { status: 401 });
    }

    const response = NextResponse.json({
      user: data.user,
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
        expires_in: data.session.expires_in,
        expires_at: data.session.expires_at,
        token_type: data.session.token_type,
        user: data.user,
      },
    });

    response.cookies.set("spacedata_admin_token", data.session.access_token, {
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      sameSite: "none",
      secure: true,
      httpOnly: false,
    });

    return response;
  } catch (error) {
    console.error("Login route error:", error);
    return NextResponse.json(
      { error: "حدث خطأ أثناء تسجيل الدخول." },
      { status: 500 },
    );
  }
}
