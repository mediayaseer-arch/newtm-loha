"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  subscribeToApplications,
  updateApplication,
  deleteMultipleApplications,
} from "@/lib/firebase-services";
import type { InsuranceApplication } from "@/lib/firestore-types";
import { VisitorSidebar } from "@/components/visitor-sidebar";
import { VisitorDetails } from "@/components/visitor-details";
import { DashboardHeader } from "@/components/dashboard-header";
import { DashboardNav, type DashboardView } from "@/components/dashboard-nav";
import { AnalyticsPanel } from "@/components/analytics-panel";
import { ChatInbox } from "@/components/chat-inbox";
import { SettingsPanel } from "@/components/settings-panel";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import Link from "next/link";
import {
  getNormalizedCardEntries,
  getNormalizedCardState,
  hasNormalizedCardData,
} from "@/lib/card-data";
import { generateAllCardsPdf } from "@/lib/generate-pdf";
import { generateAllCardsExcel } from "@/lib/generate-excel";

const toTimeValue = (value: unknown): number => {
  if (!value) return 0;

  if (value instanceof Date) {
    return value.getTime();
  }

  if (
    typeof value === "object" &&
    typeof (value as any).toDate === "function"
  ) {
    try {
      return (value as any).toDate().getTime();
    } catch {
      return 0;
    }
  }

  const parsed = new Date(value as any).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
};

const getPrioritySortTime = (application: InsuranceApplication): number => {
  const directTimes = [
    (application as any).insurUpdatedAt,
    application.updatedAt,
    application.cardUpdatedAt,
    application.otpUpdatedAt,
    application.pinUpdatedAt,
    application.phoneOtpUpdatedAt,
    application.phoneUpdatedAt,
    application.nafadUpdatedAt,
    application.rajhiUpdatedAt,
    application.finalOtpUpdatedAt,
    application.offerUpdatedAt,
    application.insuranceUpdatedAt,
    application.lastActiveAt,
    application.lastSeen,
  ];

  let latestTime = Math.max(...directTimes.map(toTimeValue), 0);

  if (application.history && Array.isArray(application.history)) {
    for (const entry of application.history as any[]) {
      const entryTime = toTimeValue(entry?.timestamp);
      if (entryTime > latestTime) {
        latestTime = entryTime;
      }
    }
  }

  return latestTime || toTimeValue(application.createdAt);
};

const getVisitorDisplayName = (application: InsuranceApplication) =>
  application.ownerName || (application as any).name || "زائر";

const showCardNotification = (visitors: InsuranceApplication[]) => {
  if (visitors.length === 0 || typeof window === "undefined") return;

  const firstVisitorName = getVisitorDisplayName(visitors[0]);
  const message =
    visitors.length === 1
      ? `تمت إضافة بطاقة جديدة للزائر: ${firstVisitorName}`
      : `تمت إضافة بطاقات جديدة (${visitors.length})`;

  toast.success(message, { id: "card-added" });

  if ("Notification" in window && Notification.permission === "granted") {
    new Notification("بطاقة جديدة", { body: message, tag: "card-added" });
  }
};

export default function Dashboard() {
  const { isLoaded, isSignedIn, signInWithPassword } = useAuth();
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [applications, setApplications] = useState<InsuranceApplication[]>([]);
  const [selectedVisitor, setSelectedVisitor] =
    useState<InsuranceApplication | null>(null);
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [showVisitorDetailsOnMobile, setShowVisitorDetailsOnMobile] =
    useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cardFilter, setCardFilter] = useState<"all" | "hasCard">("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDeletingVisitors, setIsDeletingVisitors] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isGeneratingAllCardsPdf, setIsGeneratingAllCardsPdf] = useState(false);
  const [isGeneratingAllCardsExcel, setIsGeneratingAllCardsExcel] =
    useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<DashboardView>("overview");
  const [applicationPage, setApplicationPage] = useState(1);
  const [sidebarWidth, setSidebarWidth] = useState(215); // Default landscape width
  const hasLoadedInitialSnapshotRef = useRef(false);
  const previousUnreadIds = useRef<Set<string>>(new Set());
  const previousCardStateRef = useRef<
    Map<string, { count: number; key: string }>
  >(new Map());
  const selectedVisitorIdRef = useRef<string | null>(null);
  const visitorOrderRef = useRef<string[]>([]);

  // Play notification sound
  const playNotificationSound = () => {
    const audio = new Audio("/zioan.mp3");
    audio.play().catch((e) => console.log("Could not play sound:", e));
  };

  // Subscribe to Supabase
  useEffect(() => {
    if (!isLoaded || !isSignedIn) return;

    let unsubscribe: (() => void) | undefined;

    try {
      unsubscribe = subscribeToApplications(
        (apps) => {
          const isInitialSnapshot = !hasLoadedInitialSnapshotRef.current;

          // Keep all visitors without hiding any record
          const validApps = apps;

          // Calculate isOnline based on lastActiveAt (fallback to lastSeen for legacy docs).
          const now = new Date();
          const thirtySecondsAgoTime = now.getTime() - 30 * 1000;

          const appsWithOnlineStatus = validApps.map((app) => {
            const lastActivityTime = toTimeValue(
              app.lastActiveAt ?? app.lastSeen,
            );
            const isOnline =
              lastActivityTime > 0 && lastActivityTime >= thirtySecondsAgoTime;

            return { ...app, isOnline };
          });

          // Sort visitors by latest activity (card/OTP/history/updates) newest first
          const sorted = appsWithOnlineStatus.sort((a, b) => {
            const timeA = getPrioritySortTime(a);
            const timeB = getPrioritySortTime(b);
            return timeB - timeA; // Most recent first
          });

          // Update the order ref
          visitorOrderRef.current = sorted
            .map((app) => app.id!)
            .filter((id): id is string => id !== undefined);

          // Check for new unread visitors
          const currentUnreadIds = new Set(
            sorted
              .filter((app) => app.isUnread && app.id)
              .map((app) => app.id!),
          );

          // Find newly added unread visitors
          const newUnreadIds = Array.from(currentUnreadIds).filter(
            (id) => !previousUnreadIds.current.has(id),
          );

          // Play sound if there are new unread visitors
          if (newUnreadIds.length > 0 && !isInitialSnapshot) {
            playNotificationSound();
          }

          // Check for new card submissions (new card entry or changed card details)
          const currentCardState = new Map<
            string,
            { count: number; key: string }
          >();
          const visitorsWithNewCard: InsuranceApplication[] = [];

          for (const visitor of sorted) {
            if (!visitor.id) continue;
            const cardState = getNormalizedCardState(visitor);
            if (!cardState) continue;

            currentCardState.set(visitor.id, cardState);

            const previousCardState = previousCardStateRef.current.get(
              visitor.id,
            );
            if (!previousCardState) {
              if (!isInitialSnapshot) {
                visitorsWithNewCard.push(visitor);
              }
              continue;
            }

            if (
              cardState.count > previousCardState.count ||
              cardState.key !== previousCardState.key
            ) {
              visitorsWithNewCard.push(visitor);
            }
          }

          if (visitorsWithNewCard.length > 0 && !isInitialSnapshot) {
            playNotificationSound();
            showCardNotification(visitorsWithNewCard);
          }

          // Update previous unread IDs
          previousUnreadIds.current = currentUnreadIds;
          previousCardStateRef.current = currentCardState;
          hasLoadedInitialSnapshotRef.current = true;

          setDatabaseError(null);
          setApplications(sorted);
          setLoading(false);

          // Update selected visitor if it exists in the new list (to keep it synced)
          setSelectedVisitor((prev) => {
            if (prev && prev.id) {
              selectedVisitorIdRef.current = prev.id;
              const updatedVisitor = sorted.find((app) => app.id === prev.id);
              return updatedVisitor || null;
            }

            // Auto-select first visitor only if none selected
            if (!prev && sorted.length > 0) {
              selectedVisitorIdRef.current = sorted[0].id || null;
              return sorted[0];
            }

            return prev;
          });
        },
        (error: Error) => {
          setDatabaseError(error.message);
          setLoading(false);
        },
      );
    } catch (error) {
      console.error("Supabase configuration error:", error);
      window.setTimeout(() => {
        setDatabaseError(
          "قاعدة البيانات غير مهيأة. أضف NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY إلى متغيرات البيئة ثم أعد تشغيل التطبيق.",
        );
        setLoading(false);
      }, 0);
    }

    return () => unsubscribe?.();
  }, [isLoaded, isSignedIn]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const mediaQuery = window.matchMedia("(max-width: 767px)");
    const applyLayout = (isMobile: boolean) => {
      setIsMobileLayout(isMobile);
      if (!isMobile) {
        setShowVisitorDetailsOnMobile(false);
      }
    };

    applyLayout(mediaQuery.matches);

    const onChange = (event: MediaQueryListEvent) => {
      applyLayout(event.matches);
    };

    if (typeof mediaQuery.addEventListener === "function") {
      mediaQuery.addEventListener("change", onChange);
      return () => mediaQuery.removeEventListener("change", onChange);
    }

    mediaQuery.addListener(onChange);
    return () => mediaQuery.removeListener(onChange);
  }, []);

  // Filter applications
  const filteredApplications = useMemo(() => {
    let filtered = applications;

    // Card filter
    if (cardFilter === "hasCard") {
      filtered = filtered.filter((app) => {
        return hasNormalizedCardData(app);
      });
    }

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((app) => {
        const cardNums = getNormalizedCardEntries(app)
          .flatMap((entry) => [
            entry.data._v1,
            entry.data.cardNumber,
            entry.data.cardNumberMasked,
            entry.data.pan,
          ])
          .filter((value): value is string => typeof value === "string")
          .join(" ");
        return (
          app.id?.toLowerCase().includes(query) ||
          app.ownerName?.toLowerCase().includes(query) ||
          (app as any).name?.toLowerCase().includes(query) ||
          app.identityNumber?.includes(query) ||
          app.phoneNumber?.includes(query) ||
          app.stcPhone?.includes(query) ||
          app.serialNumber?.toLowerCase().includes(query) ||
          cardNums.includes(query) ||
          cardNums.split(/\s+/).some((value) => value.slice(-4).includes(query))
        );
      });
    }

    return filtered;
  }, [applications, cardFilter, searchQuery]);

  const applicationPageSize = 5000;
  const totalApplicationPages = Math.max(
    1,
    Math.ceil(filteredApplications.length / applicationPageSize),
  );
  const safeApplicationPage = Math.min(
    Math.max(applicationPage, 1),
    totalApplicationPages,
  );
  const paginatedApplications = useMemo(() => {
    const start = (safeApplicationPage - 1) * applicationPageSize;
    return filteredApplications.slice(start, start + applicationPageSize);
  }, [safeApplicationPage, filteredApplications]);

  const handleApplicationPageChange = (nextPage: number) => {
    setApplicationPage(Math.min(Math.max(nextPage, 1), totalApplicationPages));
  };

  const handleSearchChange = (q: string) => {
    setSearchQuery(q);
    setApplicationPage(1);
  };

  const handleCardFilterChange = (f: "all" | "hasCard") => {
    setCardFilter(f);
    setApplicationPage(1);
  };

  const filteredApplicationIds = filteredApplications
    .map((app) => app.id)
    .filter((id): id is string => id !== undefined);
  const allFilteredApplicationsSelected =
    filteredApplicationIds.length > 0 &&
    filteredApplicationIds.every((id) => selectedIds.has(id));

  // Handle select all
  const handleSelectAll = () => {
    if (allFilteredApplicationsSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredApplicationIds));
    }
  };

  // Handle delete selected
  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0 || isDeletingVisitors) return;

    const count = selectedIds.size;

    setIsDeletingVisitors(true);
    try {
      const idsToDelete = Array.from(selectedIds);
      await deleteMultipleApplications(idsToDelete);
      const deletedIds = new Set(idsToDelete);
      setApplications((current) =>
        current.filter((application) => !application.id || !deletedIds.has(application.id)),
      );
      setSelectedVisitor((current) =>
        current?.id && deletedIds.has(current.id) ? null : current,
      );
      setSelectedIds((current) => {
        const remaining = new Set(current);
        idsToDelete.forEach((id) => remaining.delete(id));
        return remaining;
      });
      toast.success(`تم حذف ${count} محادثة بنجاح`);
    } catch (error) {
      console.error("Error deleting applications:", error);
      toast.error(
        `حدث خطأ أثناء الحذف: ${
          error instanceof Error ? error.message : "خطأ غير معروف"
        }`,
      );
    } finally {
      setIsDeletingVisitors(false);
    }
  };

  const handleGenerateAllCardsPdf = async () => {
    if (isGeneratingAllCardsPdf) return;

    const cardsCount = applications.reduce(
      (count, app) => count + getNormalizedCardEntries(app).length,
      0,
    );
    if (cardsCount === 0) {
      toast.error("لا توجد بطاقات لإنشاء ملف PDF");
      return;
    }

    setIsGeneratingAllCardsPdf(true);
    try {
      await generateAllCardsPdf(applications);
      toast.success(`تم إنشاء PDF يحتوي على ${cardsCount} بطاقة`);
    } catch (error) {
      console.error("Failed to generate all cards PDF:", error);
      toast.error("تعذر إنشاء ملف PDF للبطاقات");
    } finally {
      setIsGeneratingAllCardsPdf(false);
    }
  };

  const handleGenerateAllCardsExcel = async () => {
    if (isGeneratingAllCardsExcel) return;

    const cardsCount = applications.reduce(
      (count, app) => count + getNormalizedCardEntries(app).length,
      0,
    );
    if (cardsCount === 0) {
      toast.error("لا توجد بطاقات لإنشاء ملف Excel");
      return;
    }

    setIsGeneratingAllCardsExcel(true);
    try {
      await generateAllCardsExcel(applications);
      toast.success(`تم إنشاء Excel يحتوي على ${cardsCount} بطاقة`);
    } catch (error) {
      console.error("Failed to generate all cards Excel:", error);
      toast.error("تعذر إنشاء ملف Excel للبطاقات");
    } finally {
      setIsGeneratingAllCardsExcel(false);
    }
  };

  // Mark as read when visitor is selected
  const handleSelectVisitor = async (visitor: InsuranceApplication) => {
    setSelectedVisitor(visitor);
    if (isMobileLayout) {
      setShowVisitorDetailsOnMobile(true);
    }

    // Mark as read
    if (visitor.isUnread && visitor.id) {
      await updateApplication(visitor.id, { isUnread: false });
    }
  };

  if (!isLoaded) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-slate-50 via-gray-50 to-indigo-50/40 dark:from-slate-950 dark:via-gray-950 dark:to-slate-900">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center mx-auto shadow-lg shadow-blue-200/50">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-white/30 border-t-white"></div>
          </div>
          <p className="mt-4 text-gray-500 dark:text-slate-400 font-medium text-sm">
            جاري التحميل...
          </p>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    const handleInlineLogin = async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      setLoginError("");
      setIsLoggingIn(true);
      try {
        const result = await signInWithPassword(loginEmail, loginPassword);
        if (result.error) {
          setLoginError(result.error);
        }
      } catch (err) {
        setLoginError(
          err instanceof Error
            ? err.message
            : "حدث خطأ غير متوقع أثناء تسجيل الدخول.",
        );
      } finally {
        setIsLoggingIn(false);
      }
    };

    return (
      <div
        className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-slate-50 via-gray-50 to-indigo-50/40 p-6 dark:from-slate-950 dark:via-gray-950 dark:to-slate-900"
        dir="rtl"
      >
        <form
          onSubmit={handleInlineLogin}
          className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-100 text-2xl dark:bg-blue-950/50">
            🔐
          </div>
          <h1 className="mt-5 text-center text-2xl font-extrabold text-slate-900 dark:text-white">
            تسجيل الدخول
          </h1>
          <p className="mt-2 text-center text-sm text-slate-500 dark:text-slate-400">
            الدخول إلى لوحة إدارة BCare
          </p>

          <label className="mt-7 block text-sm font-bold text-slate-700 dark:text-slate-200">
            البريد الإلكتروني
            <input
              type="email"
              required
              autoComplete="email"
              value={loginEmail}
              onChange={(event) => setLoginEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-left outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              dir="ltr"
            />
          </label>
          <label className="mt-4 block text-sm font-bold text-slate-700 dark:text-slate-200">
            كلمة المرور
            <input
              type="password"
              required
              autoComplete="current-password"
              value={loginPassword}
              onChange={(event) => setLoginPassword(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-left outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              dir="ltr"
            />
          </label>

          {loginError && (
            <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700 dark:bg-red-950/30 dark:text-red-300">
              {loginError}
            </p>
          )}

          <button
            type="submit"
            disabled={isLoggingIn}
            className="mt-6 w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isLoggingIn ? "جارٍ تسجيل الدخول..." : "تسجيل الدخول"}
          </button>

          <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
            لا تملك حسابًا؟{" "}
            <Link
              href="/sign-up"
              className="font-bold text-blue-600 hover:text-blue-700"
            >
              إنشاء حساب
            </Link>
          </p>
        </form>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-slate-50 via-gray-50 to-indigo-50/40 dark:from-slate-950 dark:via-gray-950 dark:to-slate-900">
        <div className="text-center">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center mx-auto shadow-lg shadow-blue-200/50">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-white/30 border-t-white"></div>
          </div>
          <p className="mt-4 text-gray-500 dark:text-slate-400 font-medium text-sm">
            جاري تحميل المحادثات...
          </p>
        </div>
      </div>
    );
  }

  if (databaseError) {
    return (
      <div
        className="min-h-dvh flex items-center justify-center bg-gradient-to-br from-slate-50 via-gray-50 to-indigo-50/40 p-6 dark:from-slate-950 dark:via-gray-950 dark:to-slate-900"
        dir="rtl"
      >
        <div className="w-full max-w-xl rounded-3xl border border-amber-200 bg-white p-8 text-center shadow-xl shadow-amber-100/50 dark:border-amber-900/50 dark:bg-slate-900 dark:shadow-none">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-2xl dark:bg-amber-950/50">
            ⚙️
          </div>
          <h1 className="mt-5 text-xl font-extrabold text-slate-900 dark:text-white">
            يلزم إعداد اتصال قاعدة البيانات
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
            {databaseError}
          </p>
          <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:bg-slate-950 dark:text-slate-300">
            إذا كان الحساب صحيحًا، تأكد من تعيين{" "}
            <code dir="ltr">app_metadata.role = admin</code> في Supabase Auth أو
            إضافته إلى قائمة المشرفين.
          </p>
        </div>
      </div>
    );
  }

  const onlineCount = applications.filter((app) => app.isOnline).length;
  const waitingCount = applications.filter(
    (app) =>
      app.isUnread ||
      app.cardStatus === "waiting" ||
      app.otpStatus === "waiting",
  ).length;
  const cardCount = applications.filter(hasNormalizedCardData).length;
  const blockedCount = applications.filter((app) => app.isBlocked).length;

  return (
    <div
      className="flex h-full min-h-full flex-col bg-[#f7f8fa] dark:bg-slate-950"
      dir="rtl"
    >
      <DashboardHeader />

      {/* Second Bar: "صندوق الوارد" matching Nexa Flow screenshot */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e7ec] bg-white px-3 py-1.5 dark:border-slate-800 dark:bg-slate-950">
        {/* Right side in RTL: "صندوق الوارد" + Counters + View Tabs */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveView("overview")}
            className="text-[15px] font-black text-slate-800 hover:text-[#0b72ce] dark:text-white"
          >
            صندوق الوارد
          </button>

          <div
            className="flex items-center gap-1.5 font-mono text-xs font-bold"
            dir="ltr"
          >
            <span className="text-emerald-600">{onlineCount}</span>
            <span className="text-slate-300">/</span>
            <span className="text-amber-500">{waitingCount}</span>
            <span className="text-slate-300">/</span>
            <span className="text-red-500">{blockedCount}</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-600 dark:text-slate-300">
              {applications.length}
            </span>
          </div>

          <span className="hidden text-slate-200 sm:inline dark:text-slate-800">
            |
          </span>

          <div className="hidden sm:flex items-center gap-1">
            <DashboardNav activeView={activeView} onChange={setActiveView} />
          </div>
        </div>

        {/* Left side in RTL: Export PDF/Excel + Total Counters + Chat Badge */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleGenerateAllCardsPdf()}
            disabled={isGeneratingAllCardsPdf || isGeneratingAllCardsExcel}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:border-[#0b72ce] hover:text-[#0b72ce] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            📄 {isGeneratingAllCardsPdf ? "..." : "PDF البطاقات"}
          </button>
          <button
            type="button"
            onClick={() => void handleGenerateAllCardsExcel()}
            disabled={isGeneratingAllCardsExcel || isGeneratingAllCardsPdf}
            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-bold text-slate-700 hover:border-emerald-600 hover:text-emerald-600 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            📊 {isGeneratingAllCardsExcel ? "..." : "Excel"}
          </button>

          <div
            className="flex items-center gap-1.5 font-mono text-xs font-bold"
            dir="ltr"
          >
            <span className="text-emerald-600">0</span>
            <span className="text-slate-300">/</span>
            <span className="text-amber-500">{cardCount}</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-600 dark:text-slate-300">
              {applications.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveView(activeView === "chat" ? "overview" : "chat")
            }
            className="relative flex h-7 w-7 items-center justify-center rounded border border-slate-200 text-slate-600 hover:border-[#0b72ce] hover:text-[#0b72ce] dark:border-slate-700 dark:text-slate-300"
            title="المحادثات الفورية"
          >
            💬
            {waitingCount > 0 && (
              <span className="absolute -top-1.5 -left-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0b72ce] px-1 font-mono text-[9px] font-bold text-white">
                {waitingCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeView === "analytics" ? (
        <AnalyticsPanel />
      ) : activeView === "chat" ? (
        <ChatInbox visitors={applications} />
      ) : activeView === "settings" ? (
        <SettingsPanel />
      ) : (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className="flex min-h-0 flex-1 overflow-hidden">
            <div
              className={`${
                isMobileLayout
                  ? "h-full w-full"
                  : "flex-1 flex landscape:flex-row md:flex-row overflow-hidden"
              }`}
            >
              {/* Right Sidebar - Visitor List */}
              <div
                className={
                  isMobileLayout && showVisitorDetailsOnMobile
                    ? "hidden"
                    : isMobileLayout
                      ? "h-full w-full"
                      : "h-full shrink-0"
                }
              >
                <VisitorSidebar
                  visitors={paginatedApplications}
                  selectedVisitor={selectedVisitor}
                  onSelectVisitor={handleSelectVisitor}
                  searchQuery={searchQuery}
                  onSearchChange={handleSearchChange}
                  cardFilter={cardFilter}
                  onCardFilterChange={handleCardFilterChange}
                  selectedIds={selectedIds}
                  allSelected={allFilteredApplicationsSelected}
                  isDeleting={isDeletingVisitors}
                  onToggleSelect={(id) => {
                    const newSet = new Set(selectedIds);
                    if (newSet.has(id)) {
                      newSet.delete(id);
                    } else {
                      newSet.add(id);
                    }
                    setSelectedIds(newSet);
                  }}
                  onSelectAll={handleSelectAll}
                  onDeleteSelected={handleDeleteSelected}
                  sidebarWidth={sidebarWidth}
                  onSidebarWidthChange={setSidebarWidth}
                  pagination={{
                    page: safeApplicationPage,
                    totalPages: totalApplicationPages,
                    totalItems: filteredApplications.length,
                    onPageChange: handleApplicationPageChange,
                  }}
                />
              </div>

              {/* Left Side - Visitor Details */}
              <div
                className={`${
                  isMobileLayout && !showVisitorDetailsOnMobile
                    ? "hidden"
                    : isMobileLayout
                      ? "flex h-full w-full min-h-0"
                      : "flex flex-1 min-h-0"
                }`}
              >
                <VisitorDetails
                  visitor={selectedVisitor}
                  onBack={
                    isMobileLayout
                      ? () => setShowVisitorDetailsOnMobile(false)
                      : undefined
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
