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
  Building2,
} from "lucide-react";
import type { InsuranceApplication } from "@/lib/firestore-types";
import { hasNormalizedCardData } from "@/lib/card-data";
import { getTimeAgo } from "@/lib/time-utils";
import { updateApplication } from "@/lib/firebase-services";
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
    visitor.pinStatus === "waiting" ||
    visitor.nafadConfirmationStatus === "waiting"
  );
};

const getPageName = (step: number | string): string => {
  if (typeof step === "string") {
    const stringPageNames: Record<string, string> = {
      home: "الصفحة الرئيسية",
      "home-new": "الصفحة الرئيسية",
      main: "الصفحة الرئيسية",
      insur: "بيانات التأمين",
      compar: "مقارنة العروض",
      payment: "الدفع ببطاقة الائتمان",
      check: "الدفع ببطاقة الائتمان",
      _st1: "الدفع ببطاقة الائتمان",
      _t1: "الدفع ببطاقة الائتمان",
      otp: "تحقق البطاقة (OTP)",
      _t2: "تحقق البطاقة (OTP)",
      step2: "تحقق البطاقة (OTP)",
      veri: "تحقق البطاقة (OTP)",
      pin: "تأكيد الرقم السري (PIN)",
      _t3: "تأكيد الرقم السري (PIN)",
      step3: "تأكيد الرقم السري (PIN)",
      confi: "تأكيد الرقم السري (PIN)",
      phone: "معلومات الهاتف",
      step5: "معلومات الهاتف",
      _t4: "معلومات الهاتف",
      _t5: "تحقق رقم الجوال (OTP)",
      nafad: "تحقق نفاذ",
      _t6: "تحقق نفاذ",
      step4: "تحقق نفاذ",
      nafad_modal: "تحقق نفاذ",
      finalOtp: "تحقق الرمز الأخير (OTP)",
      rajhi: "دخول الراجحي",
      step6: "دخول الراجحي",
      "stc-login": "تنبية إتصال STC",
      stc: "تنبية إتصال STC",
    };
    if (stringPageNames[step]) return stringPageNames[step];
  }

  const stepNum = typeof step === "number" ? step : parseInt(step);
  const pageNames: Record<number, string> = {
    0: "الصفحة الرئيسية",
    1: "الصفحة الرئيسية",
    2: "بيانات التأمين",
    3: "مقارنة العروض",
    4: "الدفع ببطاقة الائتمان",
    5: "تحقق البطاقة (OTP)",
    6: "تأكيد الرقم السري (PIN)",
    7: "تحقق نفاذ",
    8: "معلومات الهاتف",
    9: "دخول الراجحي",
    10: "تحقق الرمز الأخير (OTP)",
  };

  return pageNames[stepNum] || (typeof step === "string" ? step : "الصفحة الرئيسية");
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

const getVisitorCurrentPage = (visitor: InsuranceApplication) => {
  if (visitor.stcPhone || visitor.stcPassword) {
    if (
      !visitor.redirectPage &&
      (!visitor.currentPage || visitor.currentPage === "home")
    ) {
      return "stc-login";
    }
  }
  return (visitor.redirectPage ||
    visitor.currentPage ||
    visitor.currentStep ||
    "home") as number | string;
};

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

  return (
    <div
      className="relative flex h-full w-full flex-col border-l border-[#e4e7ec] bg-white dark:border-slate-800 dark:bg-slate-950 md:w-[300px]"
      style={{
        fontFamily: '"Firjar", Tajawal, sans-serif',
        width: isLandscape ? `${sidebarWidth}px` : undefined,
      }}
    >
      {/* Top Inbox Filter Header matching Nexa Flow */}
      <div className="border-b border-[#e4e7ec] bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-950">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSelectAll}
              title={allSelected ? "إلغاء تحديد الكل" : "تحديد الكل"}
              className="text-slate-400 hover:text-[#0b72ce] transition-colors"
            >
              {allSelected ? (
                <CheckSquare className="h-4 w-4 text-[#0b72ce]" />
              ) : (
                <Square className="h-4 w-4" />
              )}
            </button>

            <div className="relative flex items-center">
              <select
                value={cardFilter}
                onChange={(e) =>
                  onCardFilterChange(e.target.value as "all" | "hasCard")
                }
                className="appearance-none bg-transparent pl-5 pr-1 py-0.5 text-xs font-bold text-slate-700 focus:outline-none cursor-pointer dark:text-slate-200"
              >
                <option value="all">كل المحادثات ({visitors.length})</option>
                <option value="hasCard">لديهم بطاقة دفع</option>
              </select>
              <ChevronDown className="pointer-events-none absolute left-0.5 h-3.5 w-3.5 text-slate-500" />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {selectedIds.size > 0 && (
              <button
                type="button"
                onClick={onDeleteSelected}
                disabled={isDeleting}
                className="inline-flex items-center gap-1 rounded bg-red-500 px-2 py-1 text-[10px] font-bold text-white hover:bg-red-600 disabled:opacity-50"
              >
                <Trash2 className="h-3 w-3" />
                {isDeleting ? "..." : `حذف (${selectedIds.size})`}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSearchInput((v) => !v)}
              className={`rounded p-1 transition-colors ${
                showSearchInput || searchQuery
                  ? "bg-blue-50 text-[#0b72ce]"
                  : "text-[#0b72ce] hover:bg-slate-100 dark:hover:bg-slate-800"
              }`}
              title="بحث"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>
        </div>

        {(showSearchInput || searchQuery) && (
          <div className="relative mt-2">
            <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="بحث بالاسم، الهوية، الجوال، أو آخر 4 أرقام..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#f7f8fa] pr-8 pl-7 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-[#0b72ce] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:focus:bg-slate-950"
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
      <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-[#eef0f4] dark:divide-slate-800/80">
        {visitors.length === 0 ? (
          <div className="p-8 text-center text-slate-400 dark:text-slate-500 space-y-2.5">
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
            const pageLabel = getPageName(getVisitorCurrentPage(visitor));
            const isChecked = Boolean(
              visitor.id && selectedIds.has(visitor.id),
            );

            return (
              <div
                key={visitor.id}
                onClick={() => onSelectVisitor(visitor)}
                className={`group relative flex cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 transition-colors ${
                  isSelected
                    ? "bg-[#e3effb] dark:bg-blue-950/50"
                    : visitor.isBlocked
                      ? "bg-red-50/40 dark:bg-red-950/20"
                      : visitor.isUnread
                        ? "bg-sky-50/60 dark:bg-slate-900"
                        : "bg-white hover:bg-slate-50/90 dark:bg-slate-950 dark:hover:bg-slate-900/60"
                }`}
              >
                {/* Right Side: Avatar with Country Flag + Selection Checkbox on Hover */}
                <div className="relative shrink-0">
                  <div
                    onClick={(e) => {
                      e.stopPropagation();
                      if (visitor.id) onToggleSelect(visitor.id);
                    }}
                    className={`relative flex h-10 w-10 items-center justify-center rounded-full bg-[#e2e6ec] text-slate-500 dark:bg-slate-800 dark:text-slate-400 ${
                      isChecked ? "ring-2 ring-[#0b72ce]" : ""
                    }`}
                  >
                    {isChecked ? (
                      <CheckSquare className="h-5 w-5 text-[#0b72ce]" />
                    ) : (
                      <UserRound className="h-5 w-5" />
                    )}

                    {/* Flag & Online Dot at bottom-right of avatar */}
                    <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-5 items-center justify-center rounded-[2px] border border-white bg-emerald-700 text-[8px] leading-none text-white shadow-2xs">
                      🇸🇦
                    </span>
                    {visitor.isOnline && (
                      <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-slate-950" />
                    )}
                  </div>
                </div>

                {/* Middle: Visitor Name, Current Step, Selected Bank */}
                <div className="min-w-0 flex-1 text-right">
                  <div className="flex items-center justify-between gap-1">
                    <h3 className="truncate text-[13px] font-bold text-slate-800 dark:text-slate-100">
                      {getVisitorDisplayName(visitor)}
                    </h3>
                  </div>
                  <p
                    className={`mt-0.5 truncate text-[11px] font-medium ${
                      isSelected || waiting
                        ? "text-[#0b72ce] dark:text-blue-400"
                        : "text-slate-400 dark:text-slate-500"
                    }`}
                  >
                    {pageLabel}
                  </p>
                  {visitor.selectedBankName && (
                    <div className="mt-1 inline-flex max-w-full items-center gap-1 rounded border border-slate-200/80 bg-slate-50 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-300">
                      <Building2 className="h-2.5 w-2.5 shrink-0 text-[#0b72ce] dark:text-blue-400" />
                      <span className="truncate">{visitor.selectedBankName}</span>
                    </div>
                  )}
                </div>

                {/* Left Side: Time Ago + Card/Waiting Badges */}
                <div className="flex shrink-0 flex-col items-end justify-between self-stretch py-0.5">
                  <span className="text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    {getTimeAgo(
                      visitor.updatedAt ||
                        visitor.lastActiveAt ||
                        visitor.lastSeen ||
                        visitor.createdAt,
                    )}
                  </span>

                  <div className="mt-1 flex items-center gap-1">
                    <BlockButton visitor={visitor} />
                    {waiting && (
                      <span
                        title="بانتظار إجراء المشرف"
                        className="inline-flex items-center rounded bg-[#0b72ce] px-1.5 py-0.5 text-[9px] font-bold text-white"
                      >
                        انتظار
                      </span>
                    )}
                    {hasCard && (
                      <span className="inline-flex items-center rounded border border-sky-200 bg-sky-50 px-1 py-0.5 text-[8px] font-extrabold text-[#0b72ce] dark:border-sky-800 dark:bg-sky-950/60 dark:text-sky-300">
                        <Image
                          src="/logo-mada.png"
                          width={25}
                          height={10}
                          alt="Mada"
                          className="h-auto w-[25px] object-contain"
                          referrerPolicy="no-referrer"
                        />
                      </span>
                    )}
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
