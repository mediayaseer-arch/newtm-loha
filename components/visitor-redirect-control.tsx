"use client";

import { useState } from "react";
import { updateApplication } from "@/lib/firebase-services";
import {
  ArrowRight,
  Home,
  FileText,
  GitCompare,
  CreditCard,
  Smartphone,
  Shield,
  CheckCircle,
  Building2,
  ExternalLink,
  Info,
  Check,
} from "lucide-react";
import Image from "next/image";
import { toast } from "sonner";

interface VisitorRedirectControlProps {
  visitorId: string;
  currentPage?: string;
  selectedBankId?: string;
  selectedBankName?: string;
}

const pages = [
  { id: "home", name: "الصفحة الرئيسية", icon: Home, step: 1, currentPage: "home-new", currentStep: 1 },
  { id: "insur", name: "بيانات التأمين", icon: FileText, step: 2, currentPage: "insur", currentStep: 2 },
  { id: "compar", name: "مقارنة العروض", icon: GitCompare, step: 3, currentPage: "compar", currentStep: 3 },
  { id: "check", name: "الدفع والتحقق", icon: CreditCard, step: 4, currentPage: "check", currentStep: "_st1" },
  { id: "otp", name: "التحقق OTP", icon: CheckCircle, step: 5, currentPage: "step2", currentStep: "_t2" },
  { id: "pin", name: "التحقق PIN", icon: Shield, step: 6, currentPage: "step3", currentStep: "_t3" },
  { id: "nafad", name: "نفاذ", icon: Shield, step: 7, currentPage: "step4", currentStep: "_t6" },
  { id: "phone", name: "معلومات الهاتف", icon: Smartphone, step: 8, currentPage: "step5", currentStep: "phone" },
  { id: "rajhi", name: "دخول الراجحي", icon: Shield, step: 9, currentPage: "step6", currentStep: "rajhi" },
  { id: "stc-login", name: "تسجيل دخول STC", icon: Shield, step: 10, currentPage: "stc-login", currentStep: "stc-login" },
];

const saudiBanks = [
  {
    id: "rajhi",
    nameAr: "مصرف الراجحي",
    nameEn: "Al Rajhi Bank",
    logo: "/assets/aistudio/Al_Rajhi_Bank_Logo.svg_87b7cb7b.webp",
    defaultRoute: "rajhi",
  },
  {
    id: "alinma",
    nameAr: "مصرف الإنماء",
    nameEn: "Alinma Bank",
    logo: "/assets/aistudio/Alinma_Bank_logo.svg_e9c94ebe.webp",
    defaultRoute: "check",
  },
  {
    id: "riyad",
    nameAr: "بنك الرياض",
    nameEn: "Riyad Bank",
    logo: "/assets/aistudio/Riyad_Bank_logo.svg_b4f6e39c.webp",
    defaultRoute: "check",
  },
  {
    id: "jazira",
    nameAr: "بنك الجزيرة",
    nameEn: "Bank AlJazira",
    logo: "/assets/aistudio/Aljazira_Bank_Logo_f72bceab.svg",
    defaultRoute: "check",
  },
  {
    id: "snb",
    nameAr: "البنك الأهلي السعودي",
    nameEn: "Saudi National Bank (SNB)",
    logo: "/assets/aistudio/images_a51f7db3.png",
    defaultRoute: "check",
  },
  {
    id: "albilad",
    nameAr: "بنك البلاد",
    nameEn: "Bank Albilad",
    logo: "/assets/aistudio/bld_f623d647.png",
    defaultRoute: "check",
  },
  {
    id: "fransi",
    nameAr: "البنك السعودي الفرنسي",
    nameEn: "Banque Saudi Fransi",
    logo: "/assets/aistudio/bsf_285d7399.png",
    defaultRoute: "check",
  },
  {
    id: "sab",
    nameAr: "البنك السعودي الأول",
    nameEn: "Saudi Awwal Bank (SAB)",
    logo: "/assets/aistudio/1720402059959_aff11845.png",
    defaultRoute: "check",
  },
];

export function VisitorRedirectControl({
  visitorId,
  currentPage,
  selectedBankId,
  selectedBankName,
}: VisitorRedirectControlProps) {
  const [loading, setLoading] = useState(false);
  const [selectedPage, setSelectedPage] = useState<string | null>(null);
  const [currentBankId, setCurrentBankId] = useState(selectedBankId || "");
  const [bankUpdating, setBankUpdating] = useState(false);

  const handleRedirect = async (targetPage: string) => {
    if (!visitorId) {
      toast.error("معرف الزائر غير موجود");
      return;
    }

    setLoading(true);
    setSelectedPage(targetPage);

    try {
      const pageConfig = pages.find((p) => p.id === targetPage);
      await updateApplication(visitorId, {
        redirectPage: targetPage,
        currentPage: pageConfig?.currentPage || targetPage,
        currentStep: (pageConfig?.currentStep ?? targetPage) as any,
        redirectRequestedAt: new Date().toISOString(),
        redirectRequestedBy: "admin",
      });

      toast.success(
        `تم إرسال طلب التوجيه إلى ${
          pages.find((p) => p.id === targetPage)?.name || targetPage
        }`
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

  const handleSelectAndRouteBank = async (bank: { id: string; nameAr: string; nameEn: string; logo: string; defaultRoute: string }) => {
    if (!visitorId) return;
    setBankUpdating(true);
    setCurrentBankId(bank.id);
    try {
      const pageConfig = pages.find((p) => p.id === bank.defaultRoute);
      await updateApplication(visitorId, {
        selectedBankId: bank.id,
        selectedBankName: bank.nameAr,
        bankName: bank.nameAr,
        bankNameEn: bank.nameEn,
        bankLogo: bank.logo,
        redirectPage: bank.defaultRoute,
        currentPage: pageConfig?.currentPage || bank.defaultRoute,
        currentStep: (pageConfig?.currentStep ?? bank.defaultRoute) as any,
        bankUpdatedAt: new Date().toISOString(),
        redirectRequestedAt: new Date().toISOString(),
        redirectRequestedBy: "admin",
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
      {/* Database-Driven Bank Selection & Individual Routing Card */}
      <div className="rounded-xl border border-[#e4e7ec] bg-white p-4 dark:border-slate-800 dark:bg-[#0d1424]">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#0b72ce] dark:text-blue-400" />
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              توجيه كل بنك على حدة (اختيار وتوجيه فوري)
            </h3>
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          النقر على أي بنك أدناه يحفظ الاختيار للزائر ويوجهه فوراً إلى صفحة الدفع أو صفحة البنك المخصصة له.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {saudiBanks.map((bank) => {
            const isSelected = currentBankId === bank.id || selectedBankName === bank.nameAr;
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
                    <span className="font-bold text-xs block truncate">{bank.nameAr}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 block truncate" dir="ltr">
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

      {/* Page Routing Control Card */}
      <div className="rounded-xl border border-[#e4e7ec] bg-white p-4 dark:border-slate-800 dark:bg-[#0d1424]">
        <div className="flex items-center gap-2 mb-1.5">
          <ArrowRight className="h-4 w-4 text-[#0b72ce] dark:text-blue-400" />
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
            توجيه الزائر والتحكم بالمسار العام
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 tabular-nums">
          أرسل الزائر إلى أي صفحة من صفحات الموقع في الوقت الفعلي ({pages.length} صفحات).
        </p>

        <div className="space-y-2.5">
          {currentPage && (
            <div className="p-2.5 bg-blue-50/80 border border-blue-200/80 rounded-lg dark:bg-blue-950/30 dark:border-blue-900/70">
              <p className="text-xs text-blue-800 dark:text-blue-300">
                <span className="font-bold">الصفحة الحالية للزائر:</span>{" "}
                {pages.find((p) => p.id === currentPage)?.name || currentPage}
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {pages.map((page) => {
              const Icon = page.icon;
              const isCurrentPage = currentPage === page.id;
              const isSelected = selectedPage === page.id;

              return (
                <button
                  type="button"
                  key={page.id}
                  onClick={() => void handleRedirect(page.id)}
                  disabled={loading || isCurrentPage}
                  className={`py-2.5 px-3 rounded-lg border flex flex-col items-start gap-1 transition-colors text-right font-medium ${
                    isCurrentPage
                      ? "border-blue-200 bg-blue-50/60 text-blue-900 opacity-70 cursor-not-allowed dark:bg-blue-950/20 dark:border-blue-900 dark:text-blue-300"
                      : isSelected
                        ? "border-emerald-600 bg-emerald-600 text-white"
                        : "border-[#e4e7ec] bg-white hover:bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-900"
                  }`}
                >
                  <div className="flex items-center gap-1.5 w-full">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="font-bold text-xs truncate">{page.name}</span>
                  </div>
                  <span className="text-[10px] opacity-75 tabular-nums">
                    الخطوة {page.step} من {pages.length}
                  </span>
                  {isCurrentPage && (
                    <span className="text-[10px] bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-bold dark:bg-blue-900 dark:text-blue-200">
                      الحالية
                    </span>
                  )}
                  {isSelected && (
                    <span className="inline-flex items-center gap-0.5 text-[10px] bg-white/20 text-white px-1.5 py-0.5 rounded font-bold">
                      <Check className="h-2.5 w-2.5" />
                      تم الإرسال
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="p-2.5 bg-slate-50 border border-[#e4e7ec] rounded-lg dark:bg-slate-950/60 dark:border-slate-800 flex items-center gap-2">
            <Info className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              سيتم توجيه الزائر تلقائياً إلى الصفحة المحددة في الوقت الفعلي بغض النظر عن صفحته الحالية.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
