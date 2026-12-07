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
import type { DashboardView } from "@/components/dashboard-nav";
import { AnalyticsPanel } from "@/components/analytics-panel";
import { ChatInbox } from "@/components/chat-inbox";
import { SettingsPanel } from "@/components/settings-panel";
import { PagesControlPanel } from "@/components/pages-control-panel";
import { resolveVisitorPageId } from "@/lib/visitor-pages";
import { toast } from "sonner";
import { useAuth } from "@/components/auth-provider";
import { LoginScreen, SpaceDataBrandMark } from "@/components/login-screen";
import {
  AlertTriangle,
  MessageSquare,
  MessageSquareText,
} from "lucide-react";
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
  const { isLoaded, isSignedIn, signInWithPassword, signOut } = useAuth();
  const [applications, setApplications] = useState<InsuranceApplication[]>([]);
  const [selectedVisitor, setSelectedVisitor] =
    useState<InsuranceApplication | null>(null);
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [showVisitorDetailsOnMobile, setShowVisitorDetailsOnMobile] =
    useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [cardFilter, setCardFilter] = useState<"all" | "hasCard">("all");
  const [pageFilter, setPageFilter] = useState<string>("all");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDeletingVisitors, setIsDeletingVisitors] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isGeneratingAllCardsPdf, setIsGeneratingAllCardsPdf] = useState(false);
  const [isGeneratingAllCardsExcel, setIsGeneratingAllCardsExcel] =
    useState(false);
  const [databaseError, setDatabaseError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<DashboardView>("overview");
  const [applicationPage, setApplicationPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(50);
  const [soundMuted, setSoundMuted] = useState(false);
  const soundMutedRef = useRef(false);
  const [sidebarWidth, setSidebarWidth] = useState(215); // Default landscape width
  const hasLoadedInitialSnapshotRef = useRef(false);
  const previousUnreadIds = useRef<Set<string>>(new Set());
  const previousCardStateRef = useRef<
    Map<string, { count: number; key: string }>
  >(new Map());
  const selectedVisitorIdRef = useRef<string | null>(null);
  const visitorOrderRef = useRef<string[]>([]);

  // Play notification sound for general events
  const playNotificationSound = () => {
    if (soundMutedRef.current) return;
    const audio = new Audio("/zioan.mp3");
    audio.play().catch((e) => console.log("Could not play sound:", e));
  };

  // Play dedicated sound only when a card is added
  const playCardAddedSound = () => {
    if (soundMutedRef.current) return;
    const audio = new Audio("/assets/aistudio/tany_9147510b.mp3");
    audio.play().catch((e) => console.log("Could not play card sound:", e));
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

          const newCardVisitorIds = new Set(
            visitorsWithNewCard
              .map((visitor) => visitor.id)
              .filter((id): id is string => Boolean(id)),
          );
          const otherNewUnreadIds = newUnreadIds.filter(
            (id) => !newCardVisitorIds.has(id),
          );

          if (!isInitialSnapshot) {
            if (visitorsWithNewCard.length > 0) {
              playCardAddedSound();
              showCardNotification(visitorsWithNewCard);
            }

            if (otherNewUnreadIds.length > 0) {
              playNotificationSound();
            }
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

    // Page filter
    if (pageFilter !== "all") {
      filtered = filtered.filter(
        (app) => resolveVisitorPageId(app) === pageFilter,
      );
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
  }, [applications, cardFilter, pageFilter, searchQuery]);

  const applicationPageSize = pageSize;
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
  }, [safeApplicationPage, filteredApplications, applicationPageSize]);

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

  const handlePageFilterChange = (nextPageFilter: string) => {
    setPageFilter(nextPageFilter);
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
      <div className="min-h-dvh flex items-center justify-center bg-[#f7f8fa] dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center">
            <SpaceDataBrandMark className="h-11 w-11" />
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0b72ce]/30 border-t-[#0b72ce]" />
            <span>جاري التحقق من الجلسة...</span>
          </div>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    return <LoginScreen onSubmit={signInWithPassword} />;
  }

  if (loading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#f7f8fa] dark:bg-slate-950">
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center">
            <SpaceDataBrandMark className="h-11 w-11" />
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300">
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0b72ce]/30 border-t-[#0b72ce]" />
            <span>جاري تحميل المحادثات والبيانات...</span>
          </div>
        </div>
      </div>
    );
  }

  if (databaseError) {
    const lowerError = databaseError.toLowerCase();
    const isAuthError =
      lowerError.includes("authentication") ||
      lowerError.includes("administrator") ||
      lowerError.includes("401") ||
      lowerError.includes("403");

    return (
      <div
        className="min-h-dvh flex items-center justify-center bg-[#f7f8fa] p-6 dark:bg-slate-950"
        dir="rtl"
      >
        <div className="w-full max-w-xl rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-sm dark:border-amber-900/50 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="mt-5 text-xl font-extrabold text-slate-900 dark:text-white">
            {isAuthError ? "يلزم التحقق من صلاحية الحساب" : "تعذر الاتصال بقاعدة البيانات"}
          </h1>
          <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
            {databaseError}
          </p>
          {isAuthError && (
            <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              إذا كان الحساب صحيحًا، تأكد من تعيين{" "}
              <code dir="ltr">app_metadata.role = admin</code> في Supabase Auth أو
              إضافته إلى قائمة المشرفين.
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex h-10 items-center justify-center rounded-xl bg-[#0b72ce] px-5 text-xs font-bold text-white transition-colors hover:bg-[#095fb0]"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={() => void signOut({ redirectUrl: "/" })}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-5 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              تسجيل الخروج
            </button>
          </div>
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

  return (
    <div
      className="relative flex h-full min-h-full flex-col bg-white dark:bg-slate-950"
      dir="rtl"
    >
      <DashboardHeader
        applications={applications}
        activeView={activeView}
        onViewChange={setActiveView}
        onExportPdf={() => void handleGenerateAllCardsPdf()}
        onExportExcel={() => void handleGenerateAllCardsExcel()}
        isExporting={isGeneratingAllCardsPdf || isGeneratingAllCardsExcel}
        soundMuted={soundMuted}
        onToggleSound={() => {
          setSoundMuted((prev) => {
            const next = !prev;
            soundMutedRef.current = next;
            toast.info(next ? "تم كتم صوت التنبيهات" : "تم تفعيل صوت التنبيهات");
            return next;
          });
        }}
      />

      {/* Row 2: Inbox Sub-Header Bar matching reference layout */}
      <div
        className="flex h-[38px] shrink-0 items-center justify-between gap-3 border-b border-[#e5e7eb] bg-white px-3.5 dark:border-slate-800 dark:bg-slate-950"
        dir="ltr"
      >
        {/* Left side: Page Size Badge + Conversation Counters */}
        <div className="flex items-center gap-3 text-xs">
          <button
            type="button"
            onClick={() => {
              setPageSize((prev) => (prev === 50 ? 100 : prev === 100 ? 500 : 50));
              setApplicationPage(1);
            }}
            className="inline-flex h-6 min-w-[28px] items-center justify-center rounded-md bg-[#eef4ff] px-2 font-mono text-[11px] font-extrabold tabular-nums text-[#2563eb] transition-colors hover:bg-blue-100 dark:bg-blue-950/70 dark:text-blue-300"
            title="عدد المحادثات المعروضة في الصفحة"
          >
            {pageSize}
          </button>

          <div className="flex items-center gap-1.5 font-mono text-[12px] font-bold tabular-nums">
            <MessageSquare className="h-3.5 w-3.5 text-slate-700 dark:text-slate-300" />
            <span className="text-slate-800 dark:text-slate-100">{cardCount}</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-amber-500">{waitingCount}</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-emerald-600 dark:text-emerald-400">
              {onlineCount}
            </span>
          </div>
        </div>

        {/* Right side: Summary Ratios + Inbox Title */}
        <div className="flex items-center gap-2.5">
          {activeView !== "overview" && (
            <button
              type="button"
              onClick={() => setActiveView("overview")}
              className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-[#2563eb] hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
            >
              العودة لصندوق الوارد
            </button>
          )}

          <div className="flex items-center gap-0.5 font-mono text-[12px] font-bold tabular-nums">
            <span className="text-emerald-600 dark:text-emerald-400">
              {onlineCount}
            </span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-amber-500">{waitingCount}</span>
            <span className="text-slate-300 dark:text-slate-700">/</span>
            <span className="text-slate-700 dark:text-slate-200">
              {applications.length}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setActiveView("overview")}
            className="text-[14px] font-extrabold text-slate-900 dark:text-white"
          >
            صندوق الوارد
          </button>
        </div>
      </div>

      {activeView === "analytics" ? (
        <AnalyticsPanel />
      ) : activeView === "pages" ? (
        <PagesControlPanel
          visitors={applications}
          onOpenVisitor={(visitor) => {
            void handleSelectVisitor(visitor);
            setActiveView("overview");
          }}
        />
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
                  pageFilter={pageFilter}
                  onPageFilterChange={handlePageFilterChange}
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
                  visitorIndex={
                    selectedVisitor?.id
                      ? applications.findIndex(
                          (item) => item.id === selectedVisitor.id,
                        ) + 1
                      : undefined
                  }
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

      {/* Floating Bottom-Left Royal Blue Chat Button matching reference */}
      <button
        type="button"
        onClick={() =>
          setActiveView((prev) => (prev === "chat" ? "overview" : "chat"))
        }
        className="fixed bottom-4 left-4 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-[#2563eb] text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#1d4ed8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]"
        title="الدردشة المباشرة"
      >
        <MessageSquareText className="h-5 w-5" />
      </button>
    </div>
  );
}
