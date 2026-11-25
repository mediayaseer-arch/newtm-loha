"use client";

import { useMemo, useState } from "react";
import type { InsuranceApplication } from "@/lib/firestore-types";
import { updateApplication } from "@/lib/firebase-services";
import {
  VISITOR_PAGES,
  SAUDI_BANKS,
  buildPageRedirectUpdates,
  getStepArabicName,
  resolveVisitorPageId,
  type SaudiBankDefinition,
} from "@/lib/visitor-pages";
import { getTimeAgo } from "@/lib/time-utils";
import { VisitorBankSelect } from "./visitor-redirect-control";
import {
  Layers,
  Users,
  CheckSquare,
  Square,
  Search,
  Building2,
  ExternalLink,
  MessageSquare,
  Check,
  Filter,
} from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";

interface PagesControlPanelProps {
  visitors: InsuranceApplication[];
  onOpenVisitor: (visitor: InsuranceApplication) => void;
}

const getVisitorLabel = (visitor: InsuranceApplication) =>
  visitor.ownerName?.trim() ||
  (visitor as unknown as { name?: string }).name?.trim() ||
  visitor.buyerName?.trim() ||
  visitor.phoneNumber?.trim() ||
  visitor.stcPhone?.trim() ||
  visitor.identityNumber?.trim() ||
  (visitor.id
    ? `زائر #${visitor.id.replace(/[^a-zA-Z0-9]/g, "").slice(-6).toUpperCase()}`
    : "زائر");

export function PagesControlPanel({
  visitors,
  onOpenVisitor,
}: PagesControlPanelProps) {
  const [selectedPageFilter, setSelectedPageFilter] = useState<string>("all");
  const [selectedBankFilter, setSelectedBankFilter] = useState<string>("all");
  const [onlyOnline, setOnlyOnline] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedVisitorIds, setSelectedVisitorIds] = useState<Set<string>>(
    new Set(),
  );
  const [isUpdating, setIsUpdating] = useState(false);
  const [lastRedirectedKey, setLastRedirectedKey] = useState<string | null>(
    null,
  );

  // Count visitors per page
  const pageStats = useMemo(() => {
    const counts = new Map<string, { total: number; online: number }>();
    for (const page of VISITOR_PAGES) {
      counts.set(page.id, { total: 0, online: 0 });
    }
    for (const visitor of visitors) {
      const pageId = resolveVisitorPageId(visitor);
      const stat = counts.get(pageId) || { total: 0, online: 0 };
      stat.total += 1;
      if (visitor.isOnline) stat.online += 1;
      counts.set(pageId, stat);
    }
    return counts;
  }, [visitors]);

  const filteredVisitors = useMemo(() => {
    return visitors.filter((visitor) => {
      if (onlyOnline && !visitor.isOnline) return false;
      const pageId = resolveVisitorPageId(visitor);
      if (selectedPageFilter !== "all" && pageId !== selectedPageFilter) {
        return false;
      }
      if (selectedBankFilter !== "all") {
        const bank = SAUDI_BANKS.find((b) => b.id === selectedBankFilter);
        const matchesBank =
          visitor.selectedBankId === selectedBankFilter ||
          (bank &&
            (visitor.selectedBankName === bank.nameAr ||
              visitor.bankName === bank.nameAr));
        if (!matchesBank) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matches =
          visitor.id?.toLowerCase().includes(q) ||
          visitor.ownerName?.toLowerCase().includes(q) ||
          visitor.identityNumber?.includes(q) ||
          visitor.phoneNumber?.includes(q) ||
          visitor.stcPhone?.includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [visitors, onlyOnline, selectedPageFilter, selectedBankFilter, searchQuery]);

  const selectableIds = useMemo(
    () =>
      filteredVisitors
        .map((v) => v.id)
        .filter((id): id is string => Boolean(id)),
    [filteredVisitors],
  );

  const allSelected =
    selectableIds.length > 0 &&
    selectableIds.every((id) => selectedVisitorIds.has(id));

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedVisitorIds(new Set());
    } else {
      setSelectedVisitorIds(new Set(selectableIds));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedVisitorIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllOnline = () => {
    const onlineIds = visitors
      .filter((v) => v.isOnline && v.id)
      .map((v) => v.id!);
    setSelectedVisitorIds(new Set(onlineIds));
    if (onlineIds.length === 0) {
      toast.info("لا يوجد زوار متصلون حالياً");
    } else {
      toast.success(`تم تحديد ${onlineIds.length} زائر متصل`);
    }
  };

  const redirectVisitorsToPage = async (
    targetVisitorIds: string[],
    pageId: string,
  ) => {
    if (targetVisitorIds.length === 0 || isUpdating) {
      if (targetVisitorIds.length === 0) {
        toast.error("يرجى تحديد زائر واحد على الأقل أولاً");
      }
      return;
    }

    setIsUpdating(true);
    try {
      const updates = buildPageRedirectUpdates(pageId);
      await Promise.all(
        targetVisitorIds.map((id) => updateApplication(id, updates)),
      );
      const feedbackKey = `${targetVisitorIds.join(",")}:${pageId}`;
      setLastRedirectedKey(feedbackKey);
      window.setTimeout(() => {
        setLastRedirectedKey((prev) => (prev === feedbackKey ? null : prev));
      }, 1800);

      toast.success(
        targetVisitorIds.length === 1
          ? `تم توجيه الزائر إلى: ${getStepArabicName(pageId)}`
          : `تم توجيه ${targetVisitorIds.length} زوار إلى: ${getStepArabicName(pageId)}`,
      );
    } catch (error) {
      console.error("Failed to redirect visitors:", error);
      toast.error("حدث خطأ أثناء إرسال التوجيه");
    } finally {
      setIsUpdating(false);
    }
  };

  const redirectVisitorsToBank = async (
    targetVisitorIds: string[],
    bank: SaudiBankDefinition,
  ) => {
    if (targetVisitorIds.length === 0 || isUpdating) {
      if (targetVisitorIds.length === 0) {
        toast.error("يرجى تحديد زائر واحد على الأقل أولاً");
      }
      return;
    }

    setIsUpdating(true);
    try {
      const routeUpdates = buildPageRedirectUpdates(bank.defaultRoute);
      const payload = {
        ...routeUpdates,
        selectedBankId: bank.id,
        selectedBankName: bank.nameAr,
        bankName: bank.nameAr,
        bankNameEn: bank.nameEn,
        bankLogo: bank.logo,
        bankUpdatedAt: new Date().toISOString(),
      };
      await Promise.all(
        targetVisitorIds.map((id) => updateApplication(id, payload)),
      );
      toast.success(
        `تم توجيه ${targetVisitorIds.length} زائر إلى: ${bank.nameAr}`,
      );
    } catch (error) {
      console.error("Failed to route visitors to bank:", error);
      toast.error("حدث خطأ أثناء توجيه البنك");
    } finally {
      setIsUpdating(false);
    }
  };

  const selectedArray = Array.from(selectedVisitorIds);

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-5 scrollbar-thin" dir="rtl">
      <div className="mx-auto max-w-[1550px] space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-[#0b72ce] dark:text-blue-400">
              التحكم المركزي بالمسار
            </p>
            <h2 className="mt-1 text-xl font-black text-slate-900 sm:text-2xl dark:text-white">
              لوحة التحكم بجميع الصفحات ({VISITOR_PAGES.length} صفحة)
            </h2>
            <p className="mt-1 text-xs text-slate-500 sm:text-sm dark:text-slate-400">
              مراقبة توزيع الزوار على جميع صفحات الموقع وتوجيههم بشكل فردي أو جماعي في الوقت الفعلي.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectAllOnline}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300"
            >
              <Users className="h-3.5 w-3.5" />
              <span>تحديد المتصلين الآن</span>
            </button>

            {selectedPageFilter !== "all" && (
              <button
                type="button"
                onClick={() => setSelectedPageFilter("all")}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:border-[#0b72ce] hover:text-[#0b72ce] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <Filter className="h-3.5 w-3.5" />
                <span>عرض كل الصفحات</span>
              </button>
            )}
          </div>
        </div>

        {/* All 13 Pages Overview & Filter Cards */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-[#0b72ce] dark:text-blue-400" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                جميع صفحات النظام وتوزيع الزوار
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              انقر على بطاقة الصفحة لتصفية الزوار المتواجدين فيها، أو حدد زواراً بالأسفل لتوجيههم إليها
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7">
            {VISITOR_PAGES.map((page) => {
              const Icon = page.icon;
              const stats = pageStats.get(page.id) || { total: 0, online: 0 };
              const isFilterActive = selectedPageFilter === page.id;

              return (
                <div
                  key={page.id}
                  className={`flex flex-col justify-between rounded-xl border p-3 transition-colors ${
                    isFilterActive
                      ? "border-[#0b72ce] bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/40"
                      : "border-slate-200 bg-slate-50/50 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950/60"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPageFilter((prev) =>
                        prev === page.id ? "all" : page.id,
                      )
                    }
                    className="w-full text-right"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-white text-[#0b72ce] border border-slate-200/80 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <span className="font-mono text-[10px] font-bold tabular-nums text-slate-400">
                        #{page.step}
                      </span>
                    </div>

                    <p className="mt-2 truncate text-xs font-extrabold text-slate-900 dark:text-white">
                      {page.name}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">
                        الزوار:{" "}
                        <strong className="font-mono text-slate-800 dark:text-slate-200">
                          {stats.total}
                        </strong>
                      </span>
                      {stats.online > 0 && (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          {stats.online}
                        </span>
                      )}
                    </div>
                  </button>

                  {selectedArray.length > 0 && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() =>
                        void redirectVisitorsToPage(selectedArray, page.id)
                      }
                      className="mt-2.5 inline-flex w-full items-center justify-center gap-1 rounded-lg bg-[#0b72ce] px-2 py-1 text-[10px] font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                    >
                      <ExternalLink className="h-2.5 w-2.5" />
                      <span>توجيه المحددين ({selectedArray.length})</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bulk Redirect Bar when visitors are selected */}
        {selectedArray.length > 0 && (
          <section className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900/70 dark:bg-blue-950/30">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-extrabold text-blue-950 dark:text-blue-100">
                <CheckSquare className="h-4 w-4 text-[#0b72ce] dark:text-blue-400" />
                <span>
                  تم تحديد {selectedArray.length} زائر — اختر صفحة أو بنكاً لتوجيههم جميعاً دفعة واحدة:
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedVisitorIds(new Set())}
                className="text-xs font-bold text-slate-600 hover:text-slate-900 dark:text-slate-300"
              >
                إلغاء التحديد
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {VISITOR_PAGES.map((page) => {
                const Icon = page.icon;
                return (
                  <button
                    key={page.id}
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      void redirectVisitorsToPage(selectedArray, page.id)
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-800 hover:border-[#0b72ce] hover:bg-[#0b72ce] hover:text-white disabled:opacity-50 transition-colors dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{page.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-3 border-t border-blue-200/60 pt-3 dark:border-blue-900/50">
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-blue-900 dark:text-blue-200">
                <Building2 className="h-3.5 w-3.5" />
                <span>أو توجيه المحددين إلى بنك محدد:</span>
              </p>
              <div className="flex flex-wrap gap-1.5">
                {SAUDI_BANKS.map((bank) => (
                  <button
                    key={bank.id}
                    type="button"
                    disabled={isUpdating}
                    onClick={() =>
                      void redirectVisitorsToBank(selectedArray, bank)
                    }
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-800 hover:border-[#0b72ce] hover:text-[#0b72ce] disabled:opacity-50 transition-colors dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <span className="relative h-5 w-6 overflow-hidden rounded bg-white">
                      <Image
                        src={bank.logo}
                        alt={bank.nameAr}
                        fill
                        sizes="24px"
                        className="object-contain"
                        referrerPolicy="no-referrer"
                      />
                    </span>
                    <span>{bank.nameAr}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Visitors Table with Individual All-Pages Controls */}
        <section className="rounded-2xl border border-[#e4e7ec] bg-white shadow-2xs overflow-hidden dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4e7ec] p-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={toggleSelectAll}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-700 hover:text-[#0b72ce] dark:text-slate-200"
              >
                {allSelected ? (
                  <CheckSquare className="h-4 w-4 text-[#0b72ce]" />
                ) : (
                  <Square className="h-4 w-4 text-slate-400" />
                )}
                <span>تحديد الكل ({filteredVisitors.length})</span>
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={onlyOnline}
                  onChange={(e) => setOnlyOnline(e.target.checked)}
                  className="rounded border-slate-300 text-[#0b72ce]"
                />
                <span>المتصلون فقط</span>
              </label>

              <select
                value={selectedPageFilter}
                onChange={(e) => setSelectedPageFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:border-[#0b72ce] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="all">جميع الصفحات ({visitors.length})</option>
                {VISITOR_PAGES.map((page) => (
                  <option key={page.id} value={page.id}>
                    {page.step}. {page.name} (
                    {pageStats.get(page.id)?.total || 0})
                  </option>
                ))}
              </select>

              <select
                value={selectedBankFilter}
                onChange={(e) => setSelectedBankFilter(e.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 focus:border-[#0b72ce] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              >
                <option value="all">جميع البنوك</option>
                {SAUDI_BANKS.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم، الهوية، أو الجوال..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-3 text-xs text-slate-700 focus:border-[#0b72ce] focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
            </div>
          </div>

          {filteredVisitors.length === 0 ? (
            <div className="p-12 text-center text-sm text-slate-400 dark:text-slate-500">
              لا يوجد زوار مطابقون لعوامل التصفية المحددة
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredVisitors.slice(0, 150).map((visitor) => {
                if (!visitor.id) return null;
                const visitorId = visitor.id;
                const currentPageId = resolveVisitorPageId(visitor);
                const isSelected = selectedVisitorIds.has(visitorId);

                return (
                  <div
                    key={visitorId}
                    className={`flex flex-col gap-3 p-3.5 transition-colors lg:flex-row lg:items-center lg:justify-between ${
                      isSelected
                        ? "bg-blue-50/50 dark:bg-blue-950/20"
                        : "hover:bg-slate-50/70 dark:hover:bg-slate-950/50"
                    }`}
                  >
                    {/* Right: Visitor Identity & Current Page */}
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleSelectOne(visitorId)}
                        className="shrink-0 text-slate-400 hover:text-[#0b72ce]"
                      >
                        {isSelected ? (
                          <CheckSquare className="h-4 w-4 text-[#0b72ce]" />
                        ) : (
                          <Square className="h-4 w-4" />
                        )}
                      </button>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
                            {getVisitorLabel(visitor)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              visitor.isOnline
                                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                visitor.isOnline
                                  ? "bg-emerald-500"
                                  : "bg-slate-400"
                              }`}
                            />
                            {visitor.isOnline ? "متصل" : "غير متصل"}
                          </span>

                          <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#0b72ce] dark:bg-blue-950/60 dark:text-blue-300">
                            {getStepArabicName(currentPageId)}
                          </span>

                          {visitor.selectedBankName && (
                            <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {visitor.selectedBankName}
                            </span>
                          )}
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2.5 text-[11px] text-slate-400 tabular-nums">
                          {visitor.identityNumber && (
                            <span className="font-mono">
                              الهوية: {visitor.identityNumber}
                            </span>
                          )}
                          {(visitor.phoneNumber || visitor.stcPhone) && (
                            <span className="font-mono">
                              الجوال: {visitor.phoneNumber || visitor.stcPhone}
                            </span>
                          )}
                          <span>
                            آخر نشاط:{" "}
                            {getTimeAgo(
                              visitor.updatedAt ||
                                visitor.lastActiveAt ||
                                visitor.lastSeen ||
                                visitor.createdAt,
                            )}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Left: All 13 Page Buttons for Direct 1-Click Routing + Open Chat */}
                    <div className="flex flex-wrap items-center gap-1">
                      {VISITOR_PAGES.map((page) => {
                        const isCurrent = currentPageId === page.id;
                        const feedbackKey = `${visitorId}:${page.id}`;
                        const isJustSent = lastRedirectedKey === feedbackKey;

                        return (
                          <button
                            key={page.id}
                            type="button"
                            disabled={isUpdating}
                            onClick={() =>
                              void redirectVisitorsToPage([visitorId], page.id)
                            }
                            title={`توجيه إلى: ${page.name}`}
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10px] font-bold transition-colors disabled:opacity-50 ${
                              isJustSent
                                ? "border-emerald-600 bg-emerald-600 text-white"
                                : isCurrent
                                  ? "border-[#0b72ce] bg-[#0b72ce] text-white"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-[#0b72ce] hover:text-[#0b72ce] dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                            }`}
                          >
                            {isJustSent && <Check className="h-2.5 w-2.5" />}
                            <span>{page.shortName}</span>
                          </button>
                        );
                      })}

                      <VisitorBankSelect
                        visitorId={visitorId}
                        selectedBankId={visitor.selectedBankId}
                        selectedBankName={
                          visitor.selectedBankName || visitor.bankName
                        }
                        disabled={isUpdating}
                      />

                      <button
                        type="button"
                        onClick={() => onOpenVisitor(visitor)}
                        className="mr-1 inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2.5 py-1 text-[10px] font-bold text-[#0b72ce] hover:bg-[#0b72ce] hover:text-white transition-colors dark:border-blue-900 dark:bg-blue-950/60 dark:text-blue-300"
                        title="فتح محادثة الزائر"
                      >
                        <MessageSquare className="h-3 w-3" />
                        <span>التفاصيل</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
