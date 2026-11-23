"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Moon,
  Sun,
} from "lucide-react";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";
import { SpaceDataBrandMark } from "@/components/login-screen";
import { useTheme } from "@/components/theme-provider";

export default function SignUpPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password.length < 6) {
      setError("يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.");
      return;
    }
    if (password !== confirmPassword) {
      setError("كلمتا المرور غير متطابقتين.");
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await getBrowserSupabaseClient().auth.signUp({
      email: email.trim(),
      password,
    });

    if (signUpError) {
      setError(signUpError.message);
      setLoading(false);
      return;
    }

    if (data.session) {
      router.push("/dashboard");
      router.refresh();
      return;
    }

    setMessage("تم إنشاء الحساب. تحقق من بريدك الإلكتروني لتأكيد الحساب ثم سجّل الدخول.");
    setLoading(false);
  };

  return (
    <main
      dir="rtl"
      className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-[#f7f8fa] px-4 py-6 text-slate-900 sm:px-8 sm:py-8 dark:bg-slate-950 dark:text-slate-100"
    >
      {/* Subtle architectural grid lines */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.35] dark:opacity-[0.07]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #cbd5e1 1px, transparent 1px), linear-gradient(to bottom, #cbd5e1 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Top Bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <SpaceDataBrandMark className="h-8 w-8" />
          <span className="text-lg font-black tracking-tight" dir="ltr">
            <span className="text-slate-900 dark:text-white">space</span>{" "}
            <span className="text-[#0b72ce] dark:text-blue-400">data</span>
          </span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b72ce] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          aria-label={theme === "dark" ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}
        >
          {theme === "dark" ? (
            <>
              <Sun className="h-4 w-4 text-amber-400" />
              <span>الوضع الفاتح</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-slate-500" />
              <span>الوضع الداكن</span>
            </>
          )}
        </button>
      </header>

      {/* Centered Sign-Up Card */}
      <section className="relative z-10 mx-auto my-auto w-full max-w-[430px] py-8">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-7 shadow-sm sm:p-9 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-7">
            <p className="text-xs font-bold text-[#0b72ce] dark:text-blue-400">
              بوابة إدارة النظام
            </p>
            <h1 className="mt-1.5 text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              إنشاء حساب جديد
            </h1>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              إنشاء حساب مشرف للوحة تحكم <span dir="ltr" className="font-semibold">space data</span>
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="signup-email"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                البريد الإلكتروني
              </label>
              <div className="relative mt-2">
                <Mail className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="signup-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="admin@domain.com"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  dir="ltr"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-10 pl-4 text-left text-sm font-medium text-slate-900 outline-none transition focus:border-[#0b72ce] focus:bg-white focus:ring-4 focus:ring-[#0b72ce]/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-950"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-password"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                كلمة المرور
              </label>
              <div className="relative mt-2">
                <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="signup-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="6 أحرف على الأقل"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  dir="ltr"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-10 pl-11 text-left text-sm font-medium text-slate-900 outline-none transition focus:border-[#0b72ce] focus:bg-white focus:ring-4 focus:ring-[#0b72ce]/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-950"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b72ce] dark:hover:text-slate-200"
                  aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="signup-confirm"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                تأكيد كلمة المرور
              </label>
              <div className="relative mt-2">
                <Lock className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="signup-confirm"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="أعد إدخال كلمة المرور"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  dir="ltr"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 pr-10 pl-4 text-left text-sm font-medium text-slate-900 outline-none transition focus:border-[#0b72ce] focus:bg-white focus:ring-4 focus:ring-[#0b72ce]/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-500 dark:focus:bg-slate-950"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-xs font-semibold text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {message && (
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs font-semibold text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-300"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{message}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0b72ce] px-4 text-sm font-bold text-white transition-colors hover:bg-[#095ea9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b72ce] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  <span>جارٍ إنشاء الحساب...</span>
                </>
              ) : (
                <>
                  <span>إنشاء الحساب</span>
                  <ArrowLeft className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 border-t border-slate-100 pt-5 text-center dark:border-slate-800">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              لديك حساب بالفعل؟{" "}
              <Link
                href="/sign-in"
                className="font-bold text-[#0b72ce] hover:underline dark:text-blue-400"
              >
                تسجيل الدخول
              </Link>
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative z-10 text-center text-xs text-slate-400 dark:text-slate-600">
        <span dir="ltr">space data</span> · لوحة التحكم
      </footer>
    </main>
  );
}