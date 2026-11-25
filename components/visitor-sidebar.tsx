"use client";

import {
  Search,
  Trash2,
  CheckSquare,
  Square,
  Ban,
  ShieldCheck,
  UserRound,
  ChevronDown,
  Inbox,
  X,
  MoreHorizontal,
} from "lucide-react";
import type { InsuranceApplication } from "@/lib/firestore-types";
import { hasNormalizedCardData } from "@/lib/card-data";
import { getTimeAgo } from "@/lib/time-utils";
import { updateApplication } from "@/lib/firebase-services";
import {
  VISITOR_PAGES,
  findVisitorPage,
  getStepArabicName,
  resolveVisitorPageId,
} from "@/lib/visitor-pages";
import Image from "next/image";
import { useState } from "react";

interface VisitorSidebarProps {
  visitors: InsuranceApplication[];
  selectedVisitor: InsuranceApplication | null;
  onSelectVisitor: (visitor: InsuranceApplication) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  cardFilter: "all" | "hasCard";
  onCardFilterChange: (filter: "all" | "hasCard") => void;
  pageFilter?: string;
  onPageFilterChange?: (pageId: string) => void;
  selectedIds: Set<string>;
  allSelected: boolean;
  isDeleting: boolean;
  onToggleSelect: (id: string) => void;
  onSelectAll: () => void;
  onDeleteSelected: () => void;
  sidebarWidth: number;
  onSidebarWidthChange: (width: number) => void;
  pagination?: {
    page: number;
    totalPages: number;
    totalItems: number;
    onPageChange: (page: number) => void;
  };
}

const isWaitingForAdmin = (visitor: InsuranceApplication): boolean => {
  return (
    visitor.cardStatus === "waiting" ||
    visitor.cardStatus === "message" ||
    visitor.otpStatus === "waiting" ||
    visitor._v5Status === "message" ||
    visitor.pinStatus === "waiting" ||
    visitor.pinStatus === "message" ||
    visitor.finalOtpStatus === "message" ||
    visitor.nafadConfirmationStatus === "waiting"
  );
};

const getCountryFlagBadge = (
  country?: string,
): { icon: string; label: string; isUnknown: boolean } => {
  const raw = (country || "").trim();
  if (!raw || raw.toLowerCase() === "unknown") {
    return { icon: "?", label: "Unknown", isUnknown: true };
  }
  const lower = raw.toLowerCase();
  if (
    lower === "sa" ||
    lower === "sau" ||
    lower.includes("saudi") ||
    raw.includes("السعودية")
  ) {
    return { icon: "🇸🇦", label: raw, isUnknown: false };
  }
  if (
    lower === "ae" ||
    lower === "are" ||
    lower.includes("emirates") ||
    lower === "uae" ||
    raw.includes("الإمارات")
  ) {
    return { icon: "🇦🇪", label: raw, isUnknown: false };
  }
  if (lower === "kw" || lower === "kwt" || lower.includes("kuwait") || raw.includes("الكويت")) {
    return { icon: "🇰🇼", label: raw, isUnknown: false };
  }
  if (lower === "bh" || lower === "bhr" || lower.includes("bahrain") || raw.includes("البحرين")) {
    return { icon: "🇧🇭", label: raw, isUnknown: false };
  }
  if (lower === "om" || lower === "omn" || lower.includes("oman") || raw.includes("عمان")) {
    return { icon: "🇴🇲", label: raw, isUnknown: false };
  }
  if (lower === "qa" || lower === "qat" || lower.includes("qatar") || raw.includes("قطر")) {
    return { icon: "🇶🇦", label: raw, isUnknown: false };
  }
  if (lower === "eg" || lower === "egy" || lower.includes("egypt") || raw.includes("مصر")) {
    return { icon: "🇪🇬", label: raw, isUnknown: false };
  }
  if (lower === "jo" || lower === "jor" || lower.includes("jordan") || raw.includes("الأردن")) {
    return { icon: "🇯🇴", label: raw, isUnknown: false };
  }
  if (lower === "us" || lower === "usa" || lower.includes("united states")) {
    return { icon: "🇺🇸", label: raw, isUnknown: false };
  }
  if (lower === "gb" || lower === "uk" || lower.includes("united kingdom")) {
    return { icon: "🇬🇧", label: raw, isUnknown: false };
  }
  return { icon: "🌐", label: raw, isUnknown: false };
};

const getPageName = (visitor: InsuranceApplication): string => {
  const candidates = [
    visitor.redirectPage,
    visitor.currentPage,
    visitor.currentStep,
  ];
  for (const candidate of candidates) {
    if (candidate && findVisitorPage(candidate)) {
      return getStepArabicName(resolveVisitorPageId(visitor));
    }
  }
  if (typeof visitor.currentPage === "string" && visitor.currentPage.trim()) {
    return visitor.currentPage.trim();
  }
  return getStepArabicName(resolveVisitorPageId(visitor));
};

const getVisitorDisplayName = (visitor: InsuranceApplication) =>
  visitor.ownerName?.trim() ||
  (visitor as any).name?.trim() ||
  visitor.buyerName?.trim() ||
  visitor.phoneNumber?.trim() ||
  visitor.stcPhone?.trim() ||
  visitor.identityNumber?.trim() ||
  visitor.serialNumber?.trim() ||
  (visitor.id
    ? `زائر #${visitor.id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase()}`
    : "زائر جديد");

const hasCardData = (visitor: InsuranceApplication): boolean => {
  return hasNormalizedCardData(visitor);
};

function BlockButton({ visitor }: { visitor: InsuranceApplication }) {
  const [loading, setLoading] = useState(false);

  const handleToggle = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!visitor.id || loading) return;
    setLoading(true);
    try {
      await updateApplication(visitor.id, { isBlocked: !visitor.isBlocked });
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleToggle}
      disabled={loading}
      title={visitor.isBlocked ? "إلغاء الحظر" : "حظر الزائر"}
      className={`flex items-center justify-center w-5 h-5 rounded transition-all duration-150 disabled:opacity-40 ${
        visitor.isBlocked
          ? "bg-red-100 text-red-600"
          : "text-slate-300 opacity-0 group-hover:opacity-100 hover:bg-red-50 hover:text-red-500"
      }`}
    >
      {visitor.isBlocked ? (
        <ShieldCheck className="w-3 h-3" />
      ) : (
        <Ban className="w-3 h-3" />
      )}
    </button>
  );
}

export function VisitorSidebar({
  visitors,
  selectedVisitor,
  onSelectVisitor,
  searchQuery,
  onSearchChange,
  cardFilter,
  onCardFilterChange,
  pageFilter = "all",
  onPageFilterChange,
  selectedIds,
  allSelected,
  isDeleting,
  onToggleSelect,
  onSelectAll,
  onDeleteSelected,
  sidebarWidth,
  onSidebarWidthChange: _onSidebarWidthChange,
  pagination,
}: VisitorSidebarProps) {
  void _onSidebarWidthChange;
  const [showSearchInput, setShowSearchInput] = useState(false);
  const isLandscape =
    typeof window !== "undefined" &&
    window.matchMedia("(orientation: landscape) and (max-width: 1024px)")
      .matches;

  const combinedFilterValue =
    cardFilter === "hasCard"
      ? "hasCard"
      : pageFilter && pageFilter !== "all"
        ? `page:${pageFilter}`
        : "all";

  return (
    <div
      className="relative flex h-full w-full flex-col border-l border-[#e5e7eb] bg-white dark:border-slate-800 dark:bg-slate-950 md:w-[295px]"
      style={{
        fontFamily: '"Firjar", Tajawal, sans-serif',
        width: isLandscape ? `${sidebarWidth}px` : undefined,
      }}
    >
      {/* Single-Row Inbox Filter Header matching reference */}
      <div className="border-b border-[#e5e7eb] bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex h-6 items-center justify-between gap-2">
          {/* Right: Select All Checkbox + Optional Bulk Delete */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onSelectAll}
              title={allSelected ? "إلغاء تحديد الكل" : "تحديد الكل"}
              className="text-slate-400 transition-colors hover:text-[#2563eb]"
            >
              {allSelected ? (
                <CheckSquare className="h-4 w-4 text-[#2563eb]" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>

            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={onDeleteSelected}
                disabled={isDeleting}
                className="inline-flex items-center gap-1 rounded bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white hover:bg-red-600 disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                {isDeleting ? "..." : selectedIds.size}
              </button>
            )}
          </div>

          {/* Center: Clean Filter Select ("كل المحادثات ⌄") */}
          <div className="relative flex items-center">
            <select
              value={combinedFilterValue}
              onChange={(e) => {
                const val = e.target.value;
                if (val === "hasCard") {
                  onCardFilterChange("hasCard");
                  onPageFilterChange?.("all");
                } else if (val.startsWith("page:")) {
                  onCardFilterChange("all");
                  onPageFilterChange?.(val.slice(5));
                } else {
                  onCardFilterChange("all");
                  onPageFilterChange?.("all");
                }
              }}
              className="cursor-pointer appearance-none bg-transparent py-0.5 pl-4 pr-1 text-xs font-bold text-slate-800 focus:outline-none dark:text-slate-200"
            >
              <option value="all">كل المحادثات</option>
              <option value="hasCard">لديهم بطاقة دفع</option>
              {VISITOR_PAGES.map((page) => (
                <option key={page.id} value={`page:${page.id}`}>
                  {page.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute left-0 h-3.5 w-3.5 text-slate-600 dark:text-slate-400" />
          </div>

          {/* Left: Blue Search Toggle Icon */}
          <button
            type="button"
            onClick={() => setShowSearchInput((v) => !v)}
            className={`rounded p-1 transition-colors ${
              showSearchInput || searchQuery
                ? "bg-blue-50 text-[#2563eb] dark:bg-blue-950/50"
                : "text-[#2563eb] hover:bg-slate-100 dark:text-blue-400 dark:hover:bg-slate-800"
            }`}
            title="بحث"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>

        {(showSearchInput || searchQuery) && (
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="بحث بالاسم، الهوية، الجوال..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#f7f8fa] py-1.5 pl-7 pr-8 text-xs text-slate-700 placeholder:text-slate-400 focus:border-[#2563eb] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:focus:bg-slate-950"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                title="مسح البحث"
                className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Chat Conversation List */}
      <div className="flex-1 divide-y divide-[#f1f3f5] overflow-y-auto scrollbar-thin dark:divide-slate-800/80">
        {visitors.length === 0 ? (
          <div className="space-y-2.5 p-8 text-center text-slate-400 dark:text-slate-500">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-900">
              <Inbox className="h-6 w-6 text-slate-400 dark:text-slate-500" />
            </div>
            <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
              لا توجد محادثات مطابقة
            </p>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">
              ستظهر جلسات الزوار هنا فور بدء النشاط
            </p>
          </div>
        ) : (
          visitors.map((visitor) => {
            const hasCard = hasCardData(visitor);
            const isSelected = selectedVisitor?.id === visitor.id;
            const waiting = isWaitingForAdmin(visitor);
            const pageLabel = getPageName(visitor);
            const isChecked = Boolean(
              visitor.id && selectedIds.has(visitor.id),
            );
            const showAmberDot = Boolean(visitor.isUnread || waiting);
            const countryBadge = getCountryFlagBadge(visitor.country);

            return (
              <div
                key={visitor.id}
                onClick={() => onSelectVisitor(visitor)}
                className={`group relative flex cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 transition-colors ${
                  isSelected
                    ? "bg-[#eef5ff] dark:bg-blue-950/45"
                    : visitor.isBlocked
                      ? "bg-red-50/40 dark:bg-red-950/20"
                      : "bg-white hover:bg-slate-50/80 dark:bg-slate-950 dark:hover:bg-slate-900/60"
                }`}
              >
                {/* Right Side: Mint-Green Avatar with Country / Unknown Badge */}
                <div className="relative shrink-0">
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      if (visitor.id) onToggleSelect(visitor.id);
                    }}
                    className={`relative flex h-9 w-9 items-center justify-center rounded-full bg-[#d1fae5] text-[#059669] dark:bg-emerald-950/70 dark:text-emerald-400 ${
                      isChecked ? "ring-2 ring-[#2563eb]" : ""
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="h-4 w-4 text-[#2563eb]" />
                    ) : (
                      <UserRound className="h-4 w-4" />
                    )}

                    {/* Bottom-right Country Badge (shows ? with title="Unknown" if undetected) */}
                    <span
                      title={countryBadge.label}
                      className={`absolute -bottom-0.5 -right-0.5 flex h-3 w-4 items-center justify-center rounded-[2px] border border-white text-[7px] font-bold leading-none text-white dark:border-slate-950 ${
                        countryBadge.isUnknown
                          ? "bg-slate-400 dark:bg-slate-600"
                          : "bg-[#065f46]"
                      }`}
                    >
                      {countryBadge.icon}
                    </span>
                    {visitor.isOnline && (
                      <span className="absolute -top-0.5 -left-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-950" />
                    )}
                  </div>
                </div>

                {/* Middle: Visitor Name (with optional amber unread dot) + Page Label */}
                <div className="min-w-0 flex-1 text-right">
                  <div className="flex items-center justify-start gap-1">
                    {showAmberDot && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    )}
                    <h3 className="truncate text-[12.5px] font-bold text-slate-800 dark:text-slate-100">
                      {getVisitorDisplayName(visitor)}
                    </h3>
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-400 dark:text-slate-500">
                    {pageLabel}
                  </p>
                </div>

                {/* Left Side: Time Ago on top + Ellipsis & Card Badge below */}
                <div className="flex shrink-0 flex-col items-end justify-between self-stretch py-0.5">
                  <span className="whitespace-nowrap text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                    {getTimeAgo(
                      visitor.updatedAt ||
                        visitor.lastActiveAt ||
                        visitor.lastSeen ||
                        visitor.createdAt,
                    )}
                  </span>

                  <div className="mt-1 flex items-center gap-1">
                    <BlockButton visitor={visitor} />
                    {hasCard && (
                      <span className="inline-flex items-center rounded border border-sky-200/80 bg-white px-0.5 py-0.5 dark:border-sky-800 dark:bg-slate-900">
                        <Image
                          src="/logo-mada.png"
                          width={20}
                          height={8}
                          alt="Mada"
                          className="h-auto w-[20px] object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </span>
                    )}
                    <MoreHorizontal className="h-3.5 w-3.5 text-slate-400" />
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {pagination && pagination.totalPages > 1 && (
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#e4e7ec] bg-white px-3 py-1.5 text-[11px] dark:border-slate-800 dark:bg-[#0d1424]">
          <span className="text-slate-400 dark:text-slate-500 tabular-nums">
            {pagination.totalItems} محادثة · {pagination.page}/
            {pagination.totalPages}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={(event) => {
                event.stopPropagation();
                pagination.onPageChange(pagination.page - 1);
              }}
              className="rounded border border-slate-200 px-2 py-0.5 font-bold text-slate-600 hover:border-[#0b72ce] hover:text-[#0b72ce] disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
            >
              السابق
            </button>
            <button
              type="button"
              disabled={pagination.page >= pagination.totalPages}
              onClick={(event) => {
                event.stopPropagation();
                pagination.onPageChange(pagination.page + 1);
              }}
              className="rounded border border-slate-200 px-2 py-0.5 font-bold text-slate-600 hover:border-[#0b72ce] hover:text-[#0b72ce] disabled:opacity-40 dark:border-slate-700 dark:text-slate-300"
            >
              التالي
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
