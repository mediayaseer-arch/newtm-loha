"use client";

import { useEffect, useRef, useState } from "react";
import { SettingsModal } from "@/components/settings-modal";
import {
  ArrowLeftRight,
  BarChart3,
  Bell,
  BellOff,
  ChevronDown,
  FileSpreadsheet,
  FileText,
  Globe,
  History,
  Inbox,
  KeyRound,
  Layers,
  LogOut,
  Mail,
  MessageCircle,
  Moon,
  Settings,
  Sun,
  TrendingUp,
  User,
  Wifi,
} from "lucide-react";
import { useAuth } from "@/components/auth-provider";
import { getBrowserAccessToken } from "@/lib/supabase/browser";
import { useTheme } from "@/components/theme-provider";
import { SpaceDataBrandMark } from "@/components/login-screen";
import type { InsuranceApplication } from "@/lib/firestore-types";
import type { DashboardView } from "@/components/dashboard-nav";
import { resolveVisitorPageId } from "@/lib/visitor-pages";
import { hasNormalizedCardData } from "@/lib/card-data";
import { toast } from "sonner";

interface AnalyticsData {
  activeUsers: number;
  todayVisitors: number;
  totalVisitors: number;
  visitorsWithCard: number;
  visitorsWithPhone: number;
}

interface DashboardHeaderProps {
  applications?: InsuranceApplication[];
  activeView?: DashboardView;
  onViewChange?: (view: DashboardView) => void;
  onExportPdf?: () => void;
  onExportExcel?: () => void;
  isExporting?: boolean;
  soundMuted?: boolean;
  onToggleSound?: () => void;
}

export function DashboardHeader({
  applications = [],
  activeView = "overview",
  onViewChange,
  onExportPdf,
  onExportExcel,
  isExporting = false,
  soundMuted = false,
  onToggleSound,
}: DashboardHeaderProps) {
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [analytics, setAnalytics] = useState<AnalyticsData>({
    activeUsers: 0,
    todayVisitors: 0,
    totalVisitors: 0,
    visitorsWithCard: 0,
    visitorsWithPhone: 0,
  });
  const [showSettings, setShowSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"cards" | "countries">("cards");
  const [menuOpen, setMenuOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const menuRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.zoom = String(zoom);
    const compensated = `${(100 / zoom).toFixed(4)}vh`;
    document.body.style.minHeight = compensated;
    document.documentElement.style.minHeight = compensated;
  }, [zoom]);

  const countByPages = (ids: string[]) =>
    applications.filter((app) => ids.includes(resolveVisitorPageId(app))).length;

  const homeCount = countByPages(["home"]);
  const insurCount = countByPages(["insur"]);
  const comparCount = countByPages(["compar"]);
  const verifyCount = countByPages(["otp", "pin", "finalOtp"]);
  const phoneNafadCount = countByPages([
    "phone",
    "phone-otp",
    "nafad",
    "nafad_modal",
    "stc-login",
    "rajhi",
  ]);
  const cardCount =
    applications.filter(hasNormalizedCardData).length ||
    analytics.visitorsWithCard ||
    0;
  const totalCount = applications.length || analytics.totalVisitors || 0;
  const onlineCount =
    applications.filter((app) => app.isOnline).length ||
    analytics.activeUsers ||
    0;

  const funnelCounts = [
    { label: "الرئيسية", value: homeCount },
    { label: "بيانات التأمين", value: insurCount },
    { label: "مقارنة العروض", value: comparCount },
    { label: "تحقق البطاقة", value: verifyCount },
    { label: "الهاتف ونفاذ", value: phoneNafadCount },
    { label: "البطاقات", value: cardCount },
    { label: "إجمالي السجلات", value: totalCount },
    { label: "متصل الآن", value: onlineCount },
  ];

  const openSettingsModal = (tab: "cards" | "countries") => {
    setSettingsTab(tab);
    setShowSettings(true);
  };

  return (
    <header className="border-b border-[#e5e7eb] bg-white text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-white">
      <div
        className="flex h-10 items-center justify-between gap-3 px-3.5"
        dir="ltr"
      >
        {/* Left side: Brand + History + Funnel Counters + Analytics Icon */}
        <div className="flex min-w-0 items-center gap-2.5 overflow-x-auto scrollbar-thin">
          <button
            type="button"
            onClick={() => onViewChange?.("overview")}
            className="flex shrink-0 items-center gap-2 focus-visible:outline-none"
            title="Diriyah Panel - صندوق الوارد"
          >
            <SpaceDataBrandMark className="h-6 w-6" />
            <span className="whitespace-nowrap text-[15px] font-black tracking-tight text-slate-900 dark:text-white">
              Diriyah Panel
            </span>
          </button>

          <button
            type="button"
            onClick={() => onViewChange?.("overview")}
            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
            title="سجل الزوار"
          >
            <History className="h-3.5 w-3.5" />
          </button>

          <div className="hidden sm:flex items-center gap-2.5 text-[12px] font-semibold tabular-nums text-slate-800 dark:text-slate-200">
            {funnelCounts.map((item) => (
              <span
                key={item.label}
                title={item.label}
                className="font-mono tabular-nums whitespace-nowrap"
              >
                {item.value}
              </span>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onViewChange?.(activeView === "analytics" ? "overview" : "analytics")
            }
            className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded transition-colors ${
              activeView === "analytics"
                ? "bg-blue-50 text-[#2563eb] dark:bg-blue-950/60 dark:text-blue-400"
                : "text-[#2563eb] hover:bg-blue-50/70 dark:text-blue-400 dark:hover:bg-slate-800"
            }`}
            title="الإحصائيات والتقارير"
          >
            <TrendingUp className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Right side: Quick Action Icons + Profile Dropdown */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() =>
              onViewChange?.(activeView === "pages" ? "overview" : "pages")
            }
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
              activeView === "pages"
                ? "bg-blue-50 text-[#2563eb] dark:bg-blue-950/60 dark:text-blue-400"
                : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
            title="تحكم وتوجيه جميع الصفحات"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <span
            className="inline-flex h-7 w-7 items-center justify-center text-emerald-500"
            title="متصل بالوقت الفعلي"
          >
            <Wifi className="h-4 w-4" />
          </span>

          <button
            type="button"
            onClick={() => openSettingsModal("countries")}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-emerald-500 transition-colors hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
            title="تقييد الوصول حسب الدولة"
          >
            <Globe className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => openSettingsModal("cards")}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title="قواعد حظر بطاقات BIN"
          >
            <KeyRound className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              onViewChange?.(activeView === "chat" ? "overview" : "chat")
            }
            className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
              activeView === "chat"
                ? "bg-blue-50 text-[#2563eb] dark:bg-blue-950/60 dark:text-blue-400"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            }`}
            title="الدردشة المباشرة"
          >
            <Mail className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (onToggleSound) {
                onToggleSound();
              } else {
                toast.info("تنبيهات الصوت مفعلة");
              }
            }}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            title={soundMuted ? "تفعيل صوت التنبيهات" : "كتم صوت التنبيهات"}
          >
            {soundMuted ? (
              <BellOff className="h-4 w-4 text-red-500" />
            ) : (
              <Bell className="h-4 w-4" />
            )}
          </button>

          {/* Profile Avatar + Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-full py-0.5 pl-1 pr-0.5 transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
              title={user?.email || "حساب المشرف"}
            >
              <ChevronDown className="h-3 w-3 text-slate-500" />
              <span className="flex h-6 w-6 items-center justify-center rounded-full border border-amber-200 bg-[#fde68a] text-amber-900">
                <User className="h-3.5 w-3.5" />
              </span>
            </button>

            {menuOpen && (
              <div
                dir="rtl"
                className="absolute right-0 top-full z-50 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-1.5 text-xs shadow-lg dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="border-b border-slate-100 px-2.5 py-2 dark:border-slate-800">
                  <p className="font-bold text-slate-900 dark:text-white">
                    حساب المشرف
                  </p>
                  <p
                    className="mt-0.5 truncate font-mono text-[11px] text-slate-500 dark:text-slate-400"
                    dir="ltr"
                  >
                    {user?.email || "Admin"}
                  </p>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      onViewChange?.("overview");
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Inbox className="h-3.5 w-3.5 text-[#2563eb]" />
                    <span>صندوق الوارد</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onViewChange?.("pages");
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Layers className="h-3.5 w-3.5 text-[#2563eb]" />
                    <span>تحكم جميع الصفحات</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onViewChange?.("chat");
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <MessageCircle className="h-3.5 w-3.5 text-[#2563eb]" />
                    <span>الدردشة المباشرة</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onViewChange?.("analytics");
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <BarChart3 className="h-3.5 w-3.5 text-[#2563eb]" />
                    <span>الإحصائيات والتقارير</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onViewChange?.("settings");
                      setMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-500" />
                    <span>إعدادات الحماية والدول</span>
                  </button>
                </div>

                {(onExportPdf || onExportExcel) && (
                  <div className="border-t border-slate-100 py-1 dark:border-slate-800">
                    {onExportPdf && (
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => {
                          onExportPdf();
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <FileText className="h-3.5 w-3.5 text-[#2563eb]" />
                        <span>تصدير البطاقات PDF</span>
                      </button>
                    )}
                    {onExportExcel && (
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => {
                          onExportExcel();
                          setMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600" />
                        <span>تصدير البطاقات Excel</span>
                      </button>
                    )}
                  </div>
                )}

                <div className="border-t border-slate-100 py-1 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => toggleTheme()}
                    className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span className="flex items-center gap-2">
                      {theme === "dark" ? (
                        <Sun className="h-3.5 w-3.5 text-amber-400" />
                      ) : (
                        <Moon className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      <span>
                        {theme === "dark" ? "الوضع الفاتح" : "الوضع الداكن"}
                      </span>
                    </span>
                  </button>

                  <div className="flex items-center justify-between px-2.5 py-1.5 text-slate-600 dark:text-slate-300">
                    <span className="font-semibold">تكبير العرض</span>
                    <div className="flex items-center gap-1" dir="ltr">
                      <button
                        type="button"
                        onClick={() =>
                          setZoom((z) =>
                            Math.max(0.75, parseFloat((z - 0.05).toFixed(2))),
                          )
                        }
                        className="h-6 w-6 rounded border border-slate-200 font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        -
                      </button>
                      <span className="w-10 text-center font-mono text-[11px] font-bold tabular-nums">
                        {Math.round(zoom * 100)}%
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setZoom((z) =>
                            Math.min(1.3, parseFloat((z + 0.05).toFixed(2))),
                          )
                        }
                        className="h-6 w-6 rounded border border-slate-200 font-bold hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-1 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void signOut({ redirectUrl: "/sign-in" })}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 font-bold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        initialTab={settingsTab}
      />
    </header>
  );
}
