"use client";

import { useEffect, useState } from "react";
import { SettingsModal } from "@/components/settings-modal";
import {
  Globe,
  Wifi,
  Mail,
  KeyRound,
  Volume2,
  UserCircle2,
  Clock,
  TrendingUp,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { getBrowserSupabaseClient } from "@/lib/supabase/browser";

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
        let token: string | undefined;
        try {
          const { data } = await getBrowserSupabaseClient().auth.getSession();
          token = data.session?.access_token;
        } catch {
          // ignore
        }

        const response = await fetch("/api/analytics", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });
        if (response.ok) {
          const data = await response.json();
          setAnalytics((prev) => ({ ...prev, ...data }));
        }
      } catch (error) {
        console.error("Error fetching analytics:", error);
      }
    };

    queueMicrotask(() => {
      void fetchAnalytics();
    });
    const interval = setInterval(fetchAnalytics, 30000);
    return () => clearInterval(interval);
  }, []);

  const stepNumbers = [
    analytics.activeUsers || 0,
    analytics.visitorsWithPhone || 0,
    analytics.visitorsWithCard || 0,
    analytics.todayVisitors || 0,
    analytics.totalVisitors || 0,
  ];

  return (
    <header className="border-b border-[#e4e7ec] bg-white text-[#1e293b] dark:border-slate-800 dark:bg-slate-950 dark:text-white">
      <div
        className="flex h-10 items-center justify-between gap-3 px-3 md:px-4"
        dir="ltr"
      >
        {/* Left side: Nexa Flow brand + Step/Funnel Counters */}
        <div className="flex items-center gap-3 overflow-x-auto scrollbar-thin">
          <div className="flex shrink-0 items-center gap-1 text-[17px] font-black tracking-tight">
            <span className="text-slate-900 dark:text-white">Nexa</span>
            <span className="text-[#0b72ce]">Flow</span>
          </div>

          <span className="text-slate-300 dark:text-slate-700">|</span>

          <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-slate-600 dark:text-slate-300">
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            {stepNumbers.map((num, idx) => (
              <span key={idx} className="flex items-center gap-1.5">
                {idx > 0 && (
                  <span className="text-slate-300 dark:text-slate-700">/</span>
                )}
                <span>{num}</span>
              </span>
            ))}
            <TrendingUp className="ml-1 h-3.5 w-3.5 text-[#0b72ce]" />
          </div>
        </div>

        {/* Right side: Status & Quick Action Icons */}
        <div className="flex shrink-0 items-center gap-3">
          <span
            className="flex items-center text-emerald-500"
            title="متصل بالخادم"
          >
            <Globe className="h-4 w-4" />
          </span>
          <span
            className="flex items-center text-emerald-500"
            title="مزامنة لحظية"
          >
            <Wifi className="h-4 w-4" />
          </span>
          <span className="flex items-center text-slate-400">
            <Mail className="h-4 w-4" />
          </span>
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="flex items-center text-slate-500 transition hover:text-[#0b72ce]"
            title="إعدادات الحظر والدول (BIN)"
          >
            <KeyRound className="h-4 w-4" />
          </button>
          <span
            className="flex items-center text-slate-400"
            title="التنبيهات الصوتية مفعلة"
          >
            <Volume2 className="h-4 w-4" />
          </span>

          <div className="flex items-center gap-1.5 border-l border-slate-200 pl-2.5 dark:border-slate-800">
            <div
              className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-[#0b72ce] dark:bg-blue-950 dark:text-blue-400"
              title={user?.email || "المشرف"}
            >
              <UserCircle2 className="h-4 w-4" />
            </div>
            <button
              type="button"
              onClick={() => signOut({ redirectUrl: "/sign-in" })}
              className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-950/40"
              title="تسجيل الخروج"
            >
              <LogOut className="h-3 w-3" />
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
