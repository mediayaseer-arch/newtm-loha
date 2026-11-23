"use client";

import { useEffect, useState } from "react";
import { SettingsModal } from "@/components/settings-modal";
import {
  LogOut,
  Moon,
  Shield,
  Sun,
  UserCircle2,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { getBrowserAccessToken } from "@/lib/supabase/browser";
import { useTheme } from "@/components/theme-provider";
import { SpaceDataBrandMark } from "@/components/login-screen";

interface AnalyticsData {
  activeUsers: number;
  todayVisitors: number;
  totalVisitors: number;
  visitorsWithCard: number;
  visitorsWithPhone: number;
  devices: Array<{ device: string; users: number }>;
  countries: Array<{ country: string; users: number }>;
}

export function DashboardHeader() {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [analytics, setAnalytics] = useState<AnalyticsData>({
    activeUsers: 0,
    todayVisitors: 0,
    totalVisitors: 0,
    visitorsWithCard: 0,
    visitorsWithPhone: 0,
    devices: [],
    countries: [],
  });
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const token = await getBrowserAccessToken();

        const response = await fetch("/api/analytics", {
          credentials: "same-origin",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (response.ok) {
          const data = await response.json();
          setAnalytics((prev) => ({ ...prev, ...data }));
        }
      } catch {
        // Ignore transient analytics fetch error
      }
    };

    queueMicrotask(() => {
      void fetchAnalytics();
    });
    const interval = setInterval(fetchAnalytics, 30000);
    return () => clearInterval(interval);
  }, []);

  const funnelStats = [
    { label: "نشط", value: analytics.activeUsers || 0, tone: "text-emerald-600 dark:text-emerald-400" },
    { label: "جوال", value: analytics.visitorsWithPhone || 0, tone: "text-slate-700 dark:text-slate-200" },
    { label: "بطاقات", value: analytics.visitorsWithCard || 0, tone: "text-[#0b72ce] dark:text-blue-400" },
    { label: "اليوم", value: analytics.todayVisitors || 0, tone: "text-slate-700 dark:text-slate-200" },
    { label: "الإجمالي", value: analytics.totalVisitors || 0, tone: "text-slate-900 dark:text-white" },
  ];

  return (
    <header className="border-b border-slate-200 bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white">
      <div
        className="flex h-12 items-center justify-between gap-4 px-3 md:px-5"
        dir="ltr"
      >
        {/* Left zone: space data brand lockup */}
        <div className="flex shrink-0 items-center gap-2.5">
          <SpaceDataBrandMark className="h-7 w-7" />
          <div className="flex items-center gap-1 text-[17px] font-black tracking-tight whitespace-nowrap shrink-0">
            <span className="text-slate-900 dark:text-white">space</span>
            <span className="text-[#0b72ce] dark:text-blue-400">data</span>
          </div>
        </div>

        {/* Center zone: Live funnel counters (tabular numerals, clean separators) */}
        <div
          className="hidden md:flex items-center gap-3 overflow-x-auto text-xs"
          dir="rtl"
        >
          {funnelStats.map((stat, index) => (
            <div key={stat.label} className="flex items-center gap-3 shrink-0">
              {index > 0 && (
                <span className="text-slate-200 dark:text-slate-800" aria-hidden="true">
                  /
                </span>
              )}
              <div className="flex items-center gap-1.5 whitespace-nowrap">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {stat.label}
                </span>
                <span className={`font-mono text-xs font-bold tabular-nums ${stat.tone}`}>
                  {stat.value}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Right zone: Functional actions & account */}
        <div className="flex shrink-0 items-center gap-2" dir="rtl">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b72ce] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title={theme === "dark" ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}
            aria-label={theme === "dark" ? "تفعيل الوضع الفاتح" : "تفعيل الوضع الداكن"}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-bold text-slate-700 transition-colors hover:border-[#0b72ce] hover:text-[#0b72ce] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b72ce] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-blue-500 dark:hover:text-blue-400 whitespace-nowrap shrink-0"
            title="إعدادات الحظر والدول (BIN)"
          >
            <Shield className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">قواعد BIN والدول</span>
          </button>

          <div className="flex items-center gap-2 border-r border-slate-200 pr-2.5 dark:border-slate-800">
            <div className="hidden lg:flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
              <UserCircle2 className="h-4 w-4 text-[#0b72ce] dark:text-blue-400" />
              <span className="max-w-[160px] truncate font-mono text-[11px]" dir="ltr">
                {user?.email || "Admin"}
              </span>
            </div>

            <button
              type="button"
              onClick={() => signOut({ redirectUrl: "/sign-in" })}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-bold text-slate-600 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 dark:text-slate-300 dark:hover:bg-red-950/40 dark:hover:text-red-400 whitespace-nowrap shrink-0"
              title="تسجيل الخروج"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">خروج</span>
            </button>
          </div>
        </div>
      </div>

      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
      />
    </header>
  );
}
