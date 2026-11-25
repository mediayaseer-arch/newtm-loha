"use client";

import { useState } from "react";
import { updateApplication } from "@/lib/firebase-services";
import {
  VISITOR_PAGES,
  SAUDI_BANKS,
  buildPageRedirectUpdates,
  findVisitorPage,
  type SaudiBankDefinition,
} from "@/lib/visitor-pages";
import {
  ArrowRight,
  Building2,
  ExternalLink,
  Info,
  Check,
  ChevronDown,
  Layers,
} from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";

interface VisitorRedirectControlProps {
  visitorId: string;
  currentPage?: string;
  selectedBankId?: string;
  selectedBankName?: string;
  initialMode?: "all" | "pages" | "banks";
}

export function VisitorRedirectControl({
  visitorId,
  currentPage,
  selectedBankId,
  selectedBankName,
  initialMode = "all",
}: VisitorRedirectControlProps) {
  const [loading, setLoading] = useState(false);
  const [selectedPage, setSelectedPage] = useState<string | null>(null);
  const [currentBankId, setCurrentBankId] = useState(selectedBankId || "");
  const [bankUpdating, setBankUpdating] = useState(false);
  const [mode, setMode] = useState<"all" | "pages" | "banks">(initialMode);

  const activePageDef = findVisitorPage(currentPage);

  const handleRedirect = async (targetPage: string) => {
    if (!visitorId) {
      toast.error("معرف الزائر غير موجود");
      return;
    }

    setLoading(true);
    setSelectedPage(targetPage);

    try {
      const updates = buildPageRedirectUpdates(targetPage);
      await updateApplication(visitorId, updates);

      const pageDef = VISITOR_PAGES.find((p) => p.id === targetPage);
      toast.success(
        `تم إرسال طلب التوجيه إلى ${pageDef?.name || targetPage}`,
      );

      setTimeout(() => {
        setSelectedPage(null);
      }, 2000);
    } catch (error) {
      console.error("Error setting redirect:", error);
      toast.error("حدث خطأ أثناء إرسال طلب التوجيه");
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAndRouteBank = async (bank: SaudiBankDefinition) => {
    if (!visitorId) {
      toast.error("معرف الزائر غير موجود");
      return;
    }
    setBankUpdating(true);
    setCurrentBankId(bank.id);
    try {
      const routeUpdates = buildPageRedirectUpdates(bank.defaultRoute);
      await updateApplication(visitorId, {
        ...routeUpdates,
        selectedBankId: bank.id,
        selectedBankName: bank.nameAr,
        bankName: bank.nameAr,
        bankNameEn: bank.nameEn,
        bankLogo: bank.logo,
        bankUpdatedAt: new Date().toISOString(),
      });
      toast.success(`تم تعيين وتوجيه الزائر إلى: ${bank.nameAr}`);
    } catch (error) {
      console.error("Error updating bank selection and routing:", error);
      toast.error("حدث خطأ أثناء حفظ اختيار البنك وتوجيهه");
    } finally {
      setBankUpdating(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#e4e7ec] bg-white p-1 dark:border-slate-800 dark:bg-[#0d1424]">
          <button
            type="button"
            onClick={() => setMode("all")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
              mode === "all"
                ? "bg-[#0b72ce] text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>الكل ({VISITOR_PAGES.length + SAUDI_BANKS.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("pages")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
              mode === "pages"
                ? "bg-[#0b72ce] text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>جميع الصفحات ({VISITOR_PAGES.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("banks")}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-bold transition-colors ${
              mode === "banks"
                ? "bg-[#0b72ce] text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>توجيه البنوك ({SAUDI_BANKS.length})</span>
          </button>
        </div>

        {currentPage && (
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200/80 bg-blue-50/80 px-2.5 py-1 text-xs text-blue-900 dark:border-blue-900/70 dark:bg-blue-950/40 dark:text-blue-200">
            <span className="h-2 w-2 rounded-full bg-[#0b72ce] dark:bg-blue-400" />
            <span className="font-bold">الصفحة الحالية:</span>
            <span>{activePageDef?.name || currentPage}</span>
          </div>
        )}
      </div>

      {/* All Pages Routing Control Card (Shown First) */}
      {(mode === "all" || mode === "pages") && (
        <div className="rounded-xl border border-[#e4e7ec] bg-white p-4 dark:border-slate-800 dark:bg-[#0d1424]">
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="flex items-center gap-2">
              <ArrowRight className="h-4 w-4 text-[#0b72ce] dark:text-blue-400" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                التحكم بجميع الصفحات وتوجيه المسار
              </h3>
            </div>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {VISITOR_PAGES.length} صفحة
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 tabular-nums">
            وجّه الزائر فوراً إلى أي صفحة من صفحات النظام ({VISITOR_PAGES.length} صفحات متاحة) بنقرة واحدة، مع إمكانية إعادة الإرسال للصفحة الحالية.
          </p>

          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
              {VISITOR_PAGES.map((page) => {
                const Icon = page.icon;
                const isCurrentPage =
                  activePageDef?.id === page.id || currentPage === page.id;
                const isSelected = selectedPage === page.id;

                return (
                  <button
                    type="button"
                    key={page.id}
                    onClick={() => void handleRedirect(page.id)}
                    disabled={loading}
                    className={`py-2.5 px-3 rounded-lg border flex flex-col items-start gap-1.5 transition-colors text-right font-medium ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : isCurrentPage
                          ? "border-[#0b72ce] bg-blue-50/80 text-blue-950 hover:bg-blue-100/70 dark:bg-blue-950/40 dark:border-blue-500 dark:text-blue-100"
                          : "border-[#e4e7ec] bg-white hover:border-[#0b72ce]/60 hover:bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-900"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1.5 w-full">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span className="font-bold text-xs truncate">
                          {page.name}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[10px] opacity-65 tabular-nums">
                        #{page.step}
                      </span>
                    </div>

                    <div className="flex items-center justify-between w-full gap-1">
                      <span className="text-[10px] opacity-75 tabular-nums">
                        الخطوة {page.step} من {VISITOR_PAGES.length}
                      </span>
                      {isSelected ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] bg-white/20 text-white px-1.5 py-0.5 rounded font-bold">
                          <Check className="h-2.5 w-2.5" />
                          تم التوجيه
                        </span>
                      ) : isCurrentPage ? (
                        <span className="text-[10px] bg-[#0b72ce] text-white px-1.5 py-0.5 rounded font-bold">
                          الحالية
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="p-2.5 bg-slate-50 border border-[#e4e7ec] rounded-lg dark:bg-slate-950/60 dark:border-slate-800 flex items-center gap-2">
              <Info className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                سيتم توجيه الزائر تلقائياً إلى الصفحة المحددة في الوقت الفعلي مع تهيئة حالة التحقق المطلوبة للصفحة.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Database-Driven Bank Selection & Individual Routing Card */}
      {(mode === "all" || mode === "banks") && (
        <div className="rounded-xl border border-[#e4e7ec] bg-white p-4 dark:border-slate-800 dark:bg-[#0d1424]">
          <div className="flex items-center justify-between mb-1.5">
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-[#0b72ce] dark:text-blue-400" />
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                توجيه كل بنك على حدة (اختيار وتوجيه فوري)
              </h3>
            </div>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {SAUDI_BANKS.length} بنوك
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
            النقر على أي بنك أدناه يحفظ الاختيار للزائر ويوجهه فوراً إلى صفحة الدفع أو صفحة البنك المخصصة له.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SAUDI_BANKS.map((bank) => {
              const isSelected =
                currentBankId === bank.id || selectedBankName === bank.nameAr;
              return (
                <div
                  key={bank.id}
                  className={`flex items-center justify-between p-2.5 rounded-lg border transition-colors ${
                    isSelected
                      ? "border-[#0b72ce] bg-blue-50/70 text-blue-950 dark:bg-blue-950/40 dark:text-blue-100 dark:border-blue-500"
                      : "border-[#e4e7ec] bg-white hover:bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="relative h-9 w-11 shrink-0 overflow-hidden rounded-md bg-white p-1 border border-slate-200 dark:border-slate-700 flex items-center justify-center">
                      <Image
                        src={bank.logo}
                        alt={bank.nameAr}
                        fill
                        sizes="44px"
                        className="object-contain p-0.5"
                        referrerPolicy="no-referrer"
                      />
                    </div>
                    <div className="min-w-0 flex-1 text-right">
                      <span className="font-bold text-xs block truncate">
                        {bank.nameAr}
                      </span>
                      <span
                        className="text-[10px] text-slate-500 dark:text-slate-400 block truncate"
                        dir="ltr"
                      >
                        {bank.nameEn}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSelectAndRouteBank(bank)}
                    disabled={bankUpdating}
                    className="shrink-0 mr-2 inline-flex items-center gap-1 rounded-md bg-[#0b72ce] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors"
                    title="تحديد وتوجيه فوري"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>توجيه</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

interface VisitorBankSelectProps {
  visitorId?: string;
  selectedBankId?: string;
  selectedBankName?: string;
  disabled?: boolean;
}

export function VisitorBankSelect({
  visitorId,
  selectedBankId,
  selectedBankName,
  disabled,
}: VisitorBankSelectProps) {
  const [updating, setUpdating] = useState(false);
  const [pendingBankId, setPendingBankId] = useState("");

  const resolvedId =
    SAUDI_BANKS.find(
      (b) => b.id === selectedBankId || b.nameAr === selectedBankName,
    )?.id || "";

  const handleChange = async (nextId: string) => {
    if (!visitorId || !nextId || updating) return;
    const bank = SAUDI_BANKS.find((b) => b.id === nextId);
    if (!bank) return;

    setUpdating(true);
    setPendingBankId(bank.id);
    try {
      const routeUpdates = buildPageRedirectUpdates(bank.defaultRoute);
      await updateApplication(visitorId, {
        ...routeUpdates,
        selectedBankId: bank.id,
        selectedBankName: bank.nameAr,
        bankName: bank.nameAr,
        bankNameEn: bank.nameEn,
        bankLogo: bank.logo,
        bankUpdatedAt: new Date().toISOString(),
      });
      toast.success(`تم تعيين وتوجيه الزائر إلى: ${bank.nameAr}`);
    } catch {
      toast.error("حدث خطأ أثناء حفظ اختيار البنك");
    } finally {
      setUpdating(false);
      setPendingBankId("");
    }
  };

  return (
    <div className="relative flex items-center" dir="rtl">
      <Building2 className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400" />
      <select
        value={pendingBankId || resolvedId}
        onChange={(e) => {
          const val = e.target.value;
          if (val) void handleChange(val);
        }}
        disabled={Boolean(disabled) || updating}
        title="اختيار وتوجيه البنك"
        className="min-w-[155px] cursor-pointer appearance-none rounded-lg border border-slate-300 bg-white py-1.5 pl-7 pr-7 text-xs font-bold text-slate-800 focus:border-[#2563eb] focus:outline-none disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
      >
        <option value="" disabled>
          اختر البنك...
        </option>
        {SAUDI_BANKS.map((bank) => (
          <option key={bank.id} value={bank.id}>
            {bank.nameAr}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-500" />
    </div>
  );
}
